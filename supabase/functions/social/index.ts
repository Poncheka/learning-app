// Pliny's social posts: picks the next story to post, takes in its rendered video, and files it with
// Buffer as a draft for review. The rendering itself happens elsewhere (a GitHub Action), because it
// needs a browser and ffmpeg. That job holds one password, SOCIAL_TOKEN, and nothing else: the Buffer
// key and the database key stay here.
//
// POST { action: "channels" }                         the Buffer channels on this account, to find Instagram's.
// POST { action: "next" }                             the next story to render, with links to upload its files to.
// POST { action: "rendered", post_id, thumb_ms }      the files are up: write the caption and file a Buffer draft.
// POST { action: "state" }                            what is waiting, drafted and posted.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const BUFFER = Deno.env.get("BUFFER_API_KEY") ?? "";
const AUDIO = "lesson-audio";
const FILES = "social";
// A second password, kept only as its fingerprint, for testing while this is being built.
const DEV_SHA = "04f5d0daeea01eb71bec1284cc5a50021ad0b9e8c043397a2e751953fe0d0229";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function allowed(req: Request): Promise<boolean> {
  const given = req.headers.get("x-social-token") ?? "";
  if (!given) return false;
  const real = Deno.env.get("SOCIAL_TOKEN") ?? "";
  if (real && given === real) return true;
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(given)))).map((b) => b.toString(16).padStart(2, "0")).join("");
  return digest === DEV_SHA;
}

async function setting(key: string, fallback: string): Promise<string> {
  const { data } = await db.from("settings").select("value").eq("key", key).maybeSingle();
  const value = typeof data?.value === "string" ? data.value.trim() : "";
  return value || fallback;
}

/** One request to Buffer's API. Answers with the data, or throws what Buffer said. */
async function buffer(query: string, variables: Record<string, unknown> = {}): Promise<any> {
  if (!BUFFER) throw new Error("The Buffer key is not set.");
  const res = await fetch("https://api.buffer.com", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${BUFFER}` }, body: JSON.stringify({ query, variables }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.errors) throw new Error(`Buffer: ${JSON.stringify(body.errors ?? body).slice(0, 400)}`);
  return body.data;
}

function artOf(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 30;
}

// Three to five hashtags for each interest. Anything not listed gets the general set.
const TAGS: Record<string, string> = {
  "money and scams": "#scams #conartist #history #truestory",
  fraud: "#fraud #scams #history #truestory",
  cults: "#cults #truecrime #history #truestory",
  "weird history": "#weirdhistory #history #historytok #truestory",
  history: "#history #weirdhistory #historyfacts #truestory",
  "weird science": "#weirdscience #science #sciencefacts #truestory",
  "marine biology": "#marinebiology #ocean #sciencefacts #truestory",
  "particle physics": "#physics #science #space #truestory",
  "urban legends": "#urbanlegends #folklore #history #truestory",
  "cultural anthropology": "#anthropology #culture #history #truestory",
  "medical oddities": "#medicalhistory #weirdhistory #history #truestory",
  "occult history": "#occult #weirdhistory #history #truestory",
  "how to": "#howitworks #didyouknow #truestory",
};

/** The post's words: the story's hook, where to hear the rest, hashtags, and the voice disclosure. Never the ending. */
function caption(topic: any): string {
  const hook = String(topic.hook ?? topic.title ?? "").replace(/\s*[\u2014\u2013]\s*/g, ", ").trim();
  const tags = TAGS[String(topic.tag ?? "").toLowerCase()] ?? "#history #weirdhistory #didyouknow #truestory";
  return `${hook}\nFull story, free: link in bio\n${tags}\nNarrated with AI voice.`;
}

async function channels() {
  const orgs = (await buffer("query { account { organizations { id name } } }")).account.organizations as any[];
  const found: unknown[] = [];
  for (const org of orgs) {
    const list = (await buffer("query(: OrganizationId!) { channels(input: { organizationId:  }) { id name service } }", { o: org.id })).channels as any[];
    for (const c of list) found.push({ organization: org.name, ...c });
  }
  return json({ channels: found });
}

/** The next story to post: recorded whole in the current voice, never posted before, and not the same interest as the last post. */
async function next() {
  const [{ data: ready }, { data: done }] = await Promise.all([
    db.from("topics").select("id, slug, title, hook, tag, sources, public_lesson_id, prepared_at").eq("status", "ready").not("public_lesson_id", "is", null).not("slug", "is", null).order("prepared_at", { ascending: false }).limit(500),
    db.from("posts").select("topic_id, created_at, topics(tag)").eq("channel", "instagram").order("created_at", { ascending: false }).limit(1000),
  ]);
  const posted = new Set((done ?? []).map((p: any) => p.topic_id));
  const lastTag = String((done?.[0] as any)?.topics?.tag ?? "").toLowerCase();
  const open = (ready ?? []).filter((t: any) => !posted.has(t.id));
  const pick = open.find((t: any) => String(t.tag ?? "").toLowerCase() !== lastTag) ?? open[0];
  if (!pick) return json({ story: null, left: 0 });

  const { data: hook } = await db.from("segments").select("script, audio_path, duration_sec, voice").eq("lesson_id", pick.public_lesson_id).eq("position", 1).maybeSingle();
  if (!hook?.audio_path || !hook.script) return json({ error: "That story's opening has no recording.", topic: pick.id }, 500);
  const { data: post, error } = await db.from("posts").insert({ topic_id: pick.id, channel: "instagram", variant: "main", status: "rendering" }).select("id").single();
  if (error) return json({ error: "The post could not be started.", detail: error.message }, 500);

  const [{ data: audio }, video, cover] = await Promise.all([
    db.storage.from(AUDIO).createSignedUrl(hook.audio_path, 3600),
    db.storage.from(FILES).createSignedUploadUrl(`${post.id}/reel.mp4`),
    db.storage.from(FILES).createSignedUploadUrl(`${post.id}/cover.jpg`),
  ]);
  const wiki = (Array.isArray(pick.sources) ? pick.sources : []).every((s: any) => /wikipedia\.org/.test(String(s?.url ?? "")));
  return json({
    left: open.length - 1,
    story: { post_id: post.id, slug: pick.slug, title: pick.title, tag: pick.tag && pick.tag !== "Off the map" ? pick.tag : null, art: artOf(pick.id), sources: wiki ? "Sources: Wikipedia" : null, script: hook.script, audio_url: audio?.signedUrl ?? null },
    upload: { video: video.data?.signedUrl ?? null, cover: cover.data?.signedUrl ?? null },
  });
}

/** The video is up. Write the caption and file the post with Buffer as a draft: nothing is published from here. */
async function rendered(body: Record<string, unknown>) {
  const id = String(body.post_id ?? "");
  const { data: post } = await db.from("posts").select("id, status, topic_id, buffer_post_id, topics(id, slug, title, hook, tag)").eq("id", id).maybeSingle();
  if (!post) return json({ error: "No such post." }, 404);
  if (post.buffer_post_id) return json({ ok: true, already: true, buffer_post_id: post.buffer_post_id });
  const base = `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/${FILES}/${post.id}`;
  const head = await fetch(`${base}/reel.mp4`, { method: "HEAD" });
  if (!head.ok) return json({ error: "The video is not there yet." }, 400);
  const text = caption(post.topics);
  const channel = await setting("social_instagram_channel", "");
  const turn = Number.isInteger(body.turn_ms) ? (body.turn_ms as number) : null;
  const paths = { video_path: `${post.id}/reel.mp4`, cover_path: `${post.id}/cover.jpg`, caption: text, turn_ms: turn };
  if (!channel) {
    await db.from("posts").update({ ...paths, status: "rendered" }).eq("id", post.id);
    return json({ ok: true, drafted: false, note: "No Instagram channel is set yet, so the post waits as rendered.", video: `${base}/reel.mp4`, caption: text });
  }
  const thumb = Number.isInteger(body.thumb_ms) ? (body.thumb_ms as number) : 2500;
  try {
    const data = await buffer(
      `mutation(: CreatePostInput!) { createPost(input: ) { ... on PostActionSuccess { post { id status } } ... on MutationError { message } } }`,
      { input: { channelId: channel, text, schedulingType: "automatic", mode: "addToQueue", saveToDraft: true, source: "pliny", assets: [{ video: { url: `${base}/reel.mp4`, metadata: { thumbnailOffset: thumb } } }], metadata: { instagram: { type: "reel", shouldShareToFeed: true, isAiGenerated: true } } } },
    );
    const made = data.createPost;
    if (!made?.post?.id) throw new Error(`Buffer: ${made?.message ?? "no post came back"}`);
    await db.from("posts").update({ ...paths, status: "draft", buffer_post_id: made.post.id, error: null }).eq("id", post.id);
    return json({ ok: true, drafted: true, buffer_post_id: made.post.id, buffer_status: made.post.status, video: `${base}/reel.mp4`, caption: text });
  } catch (err) {
    await db.from("posts").update({ ...paths, status: "rendered", error: String(err).slice(0, 500) }).eq("id", post.id);
    return json({ ok: false, error: String(err).slice(0, 500), video: `${base}/reel.mp4`, caption: text }, 502);
  }
}

async function state() {
  const { data } = await db.from("posts").select("id, status, variant, buffer_post_id, created_at, error, topics(title, slug, tag)").order("created_at", { ascending: false }).limit(40);
  return json({ posts: data ?? [] });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Not supported." }, 405);
  if (!(await allowed(req))) return json({ error: "no" }, 403);
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    if (body.action === "channels") return await channels();
    if (body.action === "next") return await next();
    if (body.action === "rendered") return await rendered(body);
    if (body.action === "state") return await state();
    return json({ error: "Unknown action." }, 400);
  } catch (err) {
    return json({ error: String(err).slice(0, 500) }, 500);
  }
});
