// The web app's server (itspliny.com as a place to listen). Open to anyone, so it checks what it is sent and
// only reads what a visitor may hear: stories that are fully recorded and not hidden. It makes nothing: no
// story is written and no voice is recorded here, ever.
//
// GET  ?catalog=1                              every story on the web, with its chapters, words and sources.
// POST { event: "like"|"dislike"|"done", slug }   a listener's verdict or a tap on Done, counted without a name.
//
// For someone signed in (their pass in the Authorization header):
// POST { action: "me" }                                  who they are, whether stories are made for them, and their library.
// POST { action: "listen", slug, seconds, finished? }     where they got to in a story.
// POST { action: "verdict", slug, verdict: 1|0|-1 }       liked, cleared or not for me.
// POST { action: "set_profile", first_name?, avatar_path? } / { action: "avatar_upload" }   their name and picture.
// POST { action: "ideas" | "queue" | "dismiss_idea" | "stock" }   the app's Explore: ideas, and asking for one to be made.
// POST { action: "interests" | "add_interests" | "remove_interest" | "reset_interests" }  only for people with full
//      access. These are passed on to the lesson function as that person, which keeps its own rules.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

function secretKey(): string {
  try {
    const named = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const first = Object.values(named).find((v) => typeof v === "string");
    if (first) return first as string;
  } catch {
    // Fall through to the older name.
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}
const db = createClient(Deno.env.get("SUPABASE_URL")!, secretKey());
const AUDIO = `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/lesson-audio/`;
const ART_COUNT = 30;

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "content-type, authorization, apikey" };
const json = (body: unknown, status = 200, cache = "no-store") => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": cache } });

/** The same pick of background the app makes for a story, so the website shows the same artwork. */
function artOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % ART_COUNT;
}

/** A chapter's narration as plain paragraphs, with any stage or voice direction taken out. The same rule the story pages have always used. */
function readable(script: string): string[] {
  return String(script ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\[[^\]\n]{1,40}\]/g, " ")
    .replace(/\((?:pause|beat|sighs?|laughs?|whispers?|softly|slowly|music|sound[^)]*)\)/gi, " ")
    .replace(/^\s*(?:narrator|host|voice)\s*:\s*/gim, "")
    .replace(/\*+/g, "")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, " ").trim())
    .filter((p) => p.length > 0);
}

/** A topic's name as one tidy label and an address: "Marine Biology" and "marine biology" are the same topic. */
function topicOf(tag: unknown): { name: string; slug: string } | null {
  const raw = typeof tag === "string" ? tag.trim() : "";
  if (!raw) return null;
  const name = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  const slug = raw.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug ? { name, slug } : null;
}

async function catalog() {
  const { data, error } = await db.rpc("web_catalog");
  if (error) return json({ error: "The stories could not be read." }, 500);
  const stories = ((data ?? []) as any[])
    .filter((t) => /^[a-z0-9-]{1,90}$/.test(String(t.slug)) && Array.isArray(t.chapters) && t.chapters.length > 0)
    .map((t) => {
      const chapters = t.chapters.map((c: any) => ({ title: String(c.title ?? ""), seconds: Number(c.seconds) || 0, url: AUDIO + String(c.path).split("/").map(encodeURIComponent).join("/"), paragraphs: readable(c.script) }));
      const seconds = chapters.reduce((sum: number, c: any) => sum + c.seconds, 0);
      return {
        id: t.id,
        slug: t.slug,
        title: t.title,
        hook: t.hook,
        topic: topicOf(t.tag),
        art: artOf(t.id),
        // A story's own cover: a finished square drawing, checked when it was made.
        cover: typeof t.cover?.svg === "string" && t.cover.svg ? { bg: t.cover.bg, svg: t.cover.svg } : null,
        voice: t.chapters[0]?.voice ?? null,
        made: t.made,
        likes: Number(t.likes) || 0,
        dislikes: Number(t.dislikes) || 0,
        listens: Number(t.listens) || 0,
        seconds,
        minutes: Math.max(1, Math.round(seconds / 60)),
        chapters,
        sources: (Array.isArray(t.sources) ? t.sources : []).filter((s: any) => s && typeof s.title === "string" && typeof s.url === "string" && /^https:\/\//.test(s.url)).slice(0, 8).map((s: any) => ({ title: s.title, url: s.url })),
      };
    });
  // The site is rebuilt from this every few minutes, so a short cache is plenty.
  return json({ stories }, 200, "public, max-age=120");
}

const KINDS = ["like", "dislike", "done"];
async function note(body: any) {
  const slug = typeof body.slug === "string" && /^[a-z0-9-]{1,90}$/.test(body.slug) ? body.slug : null;
  if (!slug || !KINDS.includes(body.event)) return json({ error: "Not understood." }, 400);
  const { data: topic } = await db.from("topics").select("id").eq("slug", slug).maybeSingle();
  if (!topic) return json({ ok: false }, 404);
  const src = typeof body.src === "string" && /^[a-z0-9_]{1,60}$/.test(body.src) ? body.src : null;
  const visit = typeof body.visit === "string" && /^[a-z0-9]{6,24}$/.test(body.visit) ? body.visit : null;
  await db.from("page_events").insert({ topic_id: topic.id, kind: body.event, src, visit });
  return json({ ok: true });
}

/** The signed-in person behind a request, or null. */
async function asker(req: Request): Promise<{ id: string; email: string } | null> {
  const pass = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (pass.split(".").length !== 3) return null;
  const { data } = await db.auth.getUser(pass).catch(() => ({ data: null as any }));
  return data?.user ? { id: data.user.id, email: data.user.email ?? "" } : null;
}

const SLUG = /^[a-z0-9-]{1,90}$/;
async function topicId(slug: unknown): Promise<string | null> {
  if (typeof slug !== "string" || !SLUG.test(slug)) return null;
  const { data } = await db.from("topics").select("id").eq("slug", slug).maybeSingle();
  return data?.id ?? null;
}

/** Everything a signed-in listener has heard: on the web, and in the app if they use it. */
async function library(userId: string) {
  const rows = new Map<string, { slug: string; seconds: number; finished: boolean; verdict: number; at: string }>();
  // The app's side first, so that anything newer from the web is laid over it.
  const { data: lessons } = await db.from("lessons").select("id, topic_id, started_at, finished_at, heard_position, hidden, topics(slug)").eq("user_id", userId).not("topic_id", "is", null).limit(1000);
  const byLesson = new Map<string, string>();
  for (const l of (lessons ?? []) as any[]) {
    const slug = l.topics?.slug;
    if (!slug || l.hidden || !(l.finished_at || Number(l.heard_position) > 0)) continue;
    byLesson.set(l.id, slug);
    const had = rows.get(slug);
    const at = l.finished_at ?? l.started_at ?? "";
    if (!had || at > had.at) rows.set(slug, { slug, seconds: 0, finished: Boolean(l.finished_at) || Boolean(had?.finished), verdict: had?.verdict ?? 0, at });
  }
  const { data: signals } = await db.from("signals").select("type, lesson_id, created_at").eq("user_id", userId).in("type", ["loved", "thumbs_up", "not_for_me", "thumbs_down", "cleared"]).order("created_at", { ascending: true }).limit(2000);
  for (const g of (signals ?? []) as any[]) {
    const row = rows.get(byLesson.get(g.lesson_id) ?? "");
    if (row) row.verdict = g.type === "cleared" ? 0 : g.type === "loved" || g.type === "thumbs_up" ? 1 : -1;
  }
  const { data: heard } = await db.from("listens").select("seconds, finished, verdict, updated_at, topics(slug)").eq("user_id", userId).limit(1000);
  for (const h of (heard ?? []) as any[]) {
    const slug = h.topics?.slug;
    if (!slug) continue;
    const had = rows.get(slug);
    rows.set(slug, { slug, seconds: h.seconds, finished: h.finished || Boolean(had?.finished), verdict: h.verdict !== 0 ? h.verdict : had?.verdict ?? 0, at: h.updated_at > (had?.at ?? "") ? h.updated_at : had!.at });
  }
  return [...rows.values()].sort((a, b) => (a.at < b.at ? 1 : -1));
}

async function profile(userId: string) {
  const { data } = await db.from("profiles").select("first_name, avatar_path").eq("user_id", userId).maybeSingle();
  let avatar_url: string | null = null;
  if (data?.avatar_path) avatar_url = (await db.storage.from("avatars").createSignedUrl(data.avatar_path, 7 * 86400)).data?.signedUrl ?? null;
  return { first_name: data?.first_name ?? null, avatar_url };
}

function publishableKey(): string {
  try {
    const first = Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}")).find((v) => typeof v === "string");
    if (first) return first as string;
  } catch {
    // Fall through to the older name.
  }
  return Deno.env.get("SUPABASE_ANON_KEY") ?? "";
}

/** Asks the app's own functions something as the signed-in person. They decide what that person may do. */
async function asThem(req: Request, body: Record<string, unknown>, fn = "lesson") {
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/${fn}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: publishableKey(), Authorization: req.headers.get("authorization") ?? "" },
    body: JSON.stringify(body),
  });
  return json(await res.json().catch(() => ({ error: "Something went wrong." })), res.status);
}

async function account(req: Request, body: any) {
  const user = await asker(req);
  if (!user) return json({ error: "Sign in first." }, 401);
  if (body.action === "me") {
    // A first visit makes their row. Full access is only ever given by hand.
    await db.from("access").upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });
    const { data: let_in } = await db.from("access").select("full_access").eq("user_id", user.id).maybeSingle();
    // Their interests, by name, so Listen can put stories about them first.
    const { data: tags } = await db.from("interests").select("label").eq("user_id", user.id).eq("hidden", false);
    return json({ email: user.email, full_access: let_in?.full_access === true, library: await library(user.id), interests: (tags ?? []).map((t: any) => t.label), ...(await profile(user.id)) });
  }
  if (body.action === "avatar_upload") {
    // Each picture gets a new name, so the old one never shows from a cache after a change.
    const path = `${user.id}/${Date.now()}.jpg`;
    const { data, error } = await db.storage.from("avatars").createSignedUploadUrl(path);
    if (error || !data) return json({ error: "The picture could not be uploaded." }, 500);
    return json({ path, url: data.signedUrl });
  }
  if (body.action === "set_profile") {
    const change: Record<string, unknown> = { user_id: user.id, updated_at: new Date().toISOString() };
    if (body.first_name !== undefined) {
      const name = String(body.first_name ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
      if (!name) return json({ error: "Give a name." }, 400);
      change.first_name = name;
    }
    if (body.avatar_path !== undefined) {
      // Only a picture this person uploaded, in their own folder.
      const path = body.avatar_path === null ? null : String(body.avatar_path);
      if (path !== null && !path.startsWith(`${user.id}/`)) return json({ error: "That picture is not yours." }, 400);
      change.avatar_path = path;
    }
    const { error } = await db.from("profiles").upsert(change, { onConflict: "user_id" });
    if (error) return json({ error: "That could not be saved." }, 500);
    return json(await profile(user.id));
  }
  if (body.action === "interests") return await asThem(req, { action: "interests" });
  if (body.action === "add_interests") return await asThem(req, { action: "add_interests", labels: body.labels });
  if (body.action === "remove_interest") return await asThem(req, { action: "remove_interest", id: body.id });
  // Ideas, as the app's Explore has them: read them, ask for one to be made, or set one aside.
  if (body.action === "ideas") return await asThem(req, { action: "ideas" }, "shelf");
  if (body.action === "stock") return await asThem(req, { action: "stock" }, "shelf");
  if (body.action === "queue") return await asThem(req, { action: "queue", topic_id: body.topic_id }, "shelf");
  if (body.action === "dismiss_idea") return await asThem(req, { action: "dismiss_idea", topic_id: body.topic_id }, "shelf");
  if (body.action === "reset_interests") {
    const { data: let_in } = await db.from("access").select("full_access").eq("user_id", user.id).maybeSingle();
    if (let_in?.full_access !== true) return json({ error: "Not allowed." }, 403);
    // Hidden, not deleted, so anything learned about a tag is kept. The same as removing each one.
    await db.from("interests").update({ hidden: true }).eq("user_id", user.id);
    return await asThem(req, { action: "interests" });
  }
  const topic = await topicId(body.slug);
  if (!topic) return json({ ok: false }, 404);
  const { data: had } = await db.from("listens").select("seconds, finished, verdict").eq("user_id", user.id).eq("topic_id", topic).maybeSingle();
  const row = { user_id: user.id, topic_id: topic, seconds: had?.seconds ?? 0, finished: had?.finished ?? false, verdict: had?.verdict ?? 0, updated_at: new Date().toISOString() };
  if (body.action === "listen") {
    const seconds = Math.round(Number(body.seconds));
    if (Number.isFinite(seconds) && seconds >= 0 && seconds < 36000) row.seconds = seconds;
    if (body.finished === true) row.finished = true;
  } else if (body.action === "verdict") {
    if (![1, 0, -1].includes(body.verdict)) return json({ error: "Not understood." }, 400);
    row.verdict = body.verdict;
  } else return json({ error: "Not understood." }, 400);
  const { error } = await db.from("listens").upsert(row, { onConflict: "user_id,topic_id" });
  return json({ ok: !error }, error ? 500 : 200);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const url = new URL(req.url);
    if (req.method === "GET" && url.searchParams.get("catalog")) return await catalog();
    if (req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      return typeof body.action === "string" ? await account(req, body) : await note(body);
    }
    return json({ error: "Not understood." }, 400);
  } catch (err) {
    console.log("web failed:", String(err));
    return json({ error: "Something went wrong." }, 500);
  }
});
