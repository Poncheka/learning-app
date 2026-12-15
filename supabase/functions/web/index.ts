// The web app's server (itspliny.com as a place to listen). Open to anyone, so it checks what it is sent and
// only reads what a visitor may hear: stories that are fully recorded and not hidden. It makes nothing: no
// story is written and no voice is recorded here, ever.
//
// GET  ?catalog=1                              every story on the web, with its chapters, words and sources.
// POST { event: "like"|"dislike"|"done", slug }   a listener's verdict or a tap on Done, counted without a name.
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

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "content-type" };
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
        slug: t.slug,
        title: t.title,
        hook: t.hook,
        topic: topicOf(t.tag),
        art: artOf(t.id),
        cover: t.cover && Array.isArray(t.cover.shapes) ? { bg: t.cover.bg, shapes: t.cover.shapes } : null,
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const url = new URL(req.url);
    if (req.method === "GET" && url.searchParams.get("catalog")) return await catalog();
    if (req.method === "POST") return await note(await req.json().catch(() => ({})));
    return json({ error: "Not understood." }, 400);
  } catch (err) {
    console.log("web failed:", String(err));
    return json({ error: "Something went wrong." }, 500);
  }
});
