// Pliny's social posts: picks the next story to post, takes in its rendered video, and files it with
// Buffer, one post for Instagram and one for YouTube. Scheduled runs are booked into the next free posting
// time on each channel and publish then; runs started by hand are filed as drafts for review. The rendering itself happens
// elsewhere (a GitHub Action), because it needs a browser and ffmpeg. That job holds one password,
// SOCIAL_TOKEN, and nothing else: the Buffer key and the database key stay here.
//
// POST { action: "channels" }                         the Buffer channels on this account.
// POST { action: "next" }                             the next story to render, with links to upload its files to.
// POST { action: "rendered", post_id, thumb_ms, publish }  the files are up: write the words and file the posts. publish: true books them to go out.
// The same run can also bring the whole story as a wide video ("full"), which goes to YouTube as a regular video.
// POST { action: "pair" }                             file a draft on any channel a rendered story is missing from.
// POST { action: "sync" }                             ask Buffer where each post stands: waiting, scheduled or out.
// POST { action: "state" }                            what is waiting, drafted and posted.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { COPY } from "./copy.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const BUFFER = Deno.env.get("BUFFER_API_KEY") ?? "";
const AUDIO = "lesson-audio";
const FILES = "social";
const CHANNELS = ["instagram", "youtube"] as const;
type Channel = (typeof CHANNELS)[number];
// The whole story as a regular YouTube video. It has its own row, but goes to the same YouTube channel.
type Kind = Channel | "youtube_full";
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

// The background color of each of the thirty card artworks, in order. Two posts in a row should not share one.
const CARD_BG = ["#FF5438", "#EFFF00", "#2447FF", "#F7F7F4", "#17191B", "#FF8068", "#8D82FF", "#FF5438", "#EFFF00", "#2447FF", "#F7F7F4", "#FF8068", "#17191B", "#FF5438", "#EFFF00", "#8D82FF", "#2447FF", "#F7F7F4", "#FF5438", "#FF8068", "#EFFF00", "#17191B", "#8D82FF", "#2447FF", "#F7F7F4", "#FF5438", "#EFFF00", "#FF8068", "#17191B", "#8D82FF"];
const colorOf = (topicId: string): string => CARD_BG[artOf(topicId)];

// Hashtags for each interest. Instagram gets all of them, YouTube the first two and #shorts.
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
const tagsOf = (topic: any): string => TAGS[String(topic.tag ?? "").toLowerCase()] ?? "#history #weirdhistory #didyouknow #truestory";
/** No long dashes in anything we post. */
const plain = (text: unknown): string => String(text ?? "").replace(/\s*[—–]\s*/g, ", ").trim();

/** Where the facts came from, by name. Links are left out: YouTube does not make them clickable. */
function sourcesLine(topic: any): string {
  const names = new Set<string>();
  for (const s of Array.isArray(topic.sources) ? topic.sources : []) {
    const host = String(s?.url ?? "").replace(/^https?:\/\//, "").split("/")[0].replace(/^www\./, "");
    if (!host) continue;
    names.add(/wikipedia\.org$/.test(host) ? "Wikipedia" : host);
  }
  return names.size ? `Sources: ${[...names].slice(0, 4).join(", ")}.` : "";
}

// One line on what Pliny is, for people meeting it through a post. The setting social_about changes it without a deploy.
const ABOUT = "Pliny is a new app that tells short true stories, picked for what you're curious about. Coming soon.";

/**
 * The Instagram caption, each part on its own with a blank line between: the hook, where to hear the rest,
 * what Pliny is and how to join, and the hashtags. Never the ending. The post is marked as AI-generated
 * through Instagram's own label, so the caption does not say it again.
 */
function instagramWords(topic: any, about: string): string {
  const words = COPY[String(topic.slug ?? "")];
  const hook = plain(words?.ig_hook ?? topic.hook ?? topic.title);
  return [hook, "Full story, free: link in bio.", `${about} Join the waitlist: link in bio.`, tagsOf(topic)].filter(Boolean).join("\n\n");
}

/** The YouTube title and description. No links, because Shorts descriptions cannot carry clickable ones. */
function youtubeWords(topic: any, about: string): { title: string; text: string } {
  const words = COPY[String(topic.slug ?? "")];
  const title = plain(words?.yt_title ?? topic.title).slice(0, 100);
  const tags = `${tagsOf(topic).split(" ").slice(0, 2).join(" ")} #shorts`;
  const text = [plain(words?.yt_setup ?? topic.hook ?? topic.title), "Hear how it ends: link on our channel page.", `${about} Join the waitlist: link on our channel page.`, sourcesLine(topic), tags].filter(Boolean).join("\n\n");
  return { title, text };
}

const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

/** The whole story on YouTube: the same title, a description with a link that works (regular videos allow them), chapters and sources. */
function fullWords(topic: any, chapters: { title: string; start: number }[], about: string): { title: string; text: string } {
  const words = COPY[String(topic.slug ?? "")];
  const title = plain(words?.yt_title ?? topic.title).slice(0, 100);
  const marks = chapters.length >= 2 ? chapters.map((c) => `${clock(c.start)} ${plain(c.title)}`).join("\n") : "";
  const sources = (Array.isArray(topic.sources) ? topic.sources : []).slice(0, 8).map((s: any) => `${plain(s?.title ?? "")} ${String(s?.url ?? "")}`.trim()).filter(Boolean);
  // The waitlist line and the site come first, where YouTube shows them without opening the description.
  // The sources and the voice note live here and on the end card, and nowhere else in the video.
  const text = [
    "Want stories like this, made for whatever you're into? Join the waitlist at https://itspliny.com/?src=yt_full",
    plain(words?.yt_setup ?? topic.hook ?? topic.title),
    marks,
    sources.length ? `Sources:\n${sources.join("\n")}` : "",
    "Narrated with AI voice.",
    tagsOf(topic).split(" ").slice(0, 3).join(" "),
  ].filter(Boolean).join("\n\n");
  return { title, text };
}

async function channels() {
  const orgs = (await buffer("query { account { organizations { id name } } }")).account.organizations as any[];
  const found: unknown[] = [];
  for (const org of orgs) {
    const list = (await buffer("query($o: OrganizationId!) { channels(input: { organizationId: $o }) { id name service } }", { o: org.id })).channels as any[];
    for (const c of list) found.push({ organization: org.name, ...c });
  }
  return json({ channels: found });
}

/** Asks Buffer where each filed post stands and writes it down: still a draft, scheduled, or out with its link. */
async function sync(): Promise<{ checked: number; changed: number; cleared: number }> {
  const { data: open } = await db.from("posts").select("id, status, buffer_post_id").not("buffer_post_id", "is", null).in("status", ["draft", "scheduled"]).limit(200);
  let changed = 0;
  for (const post of open ?? []) {
    try {
      const got = (await buffer("query($i: PostInput!) { post(input: $i) { status dueAt sentAt externalLink error { message rawError } } }", { i: { id: post.buffer_post_id } })).post;
      const status = got.status === "sent" ? "posted" : got.status === "scheduled" || got.status === "sending" ? "scheduled" : got.status === "error" ? "error" : "draft";
      if (status === post.status && status === "draft") continue;
      await db.from("posts").update({ status, scheduled_for: got.dueAt ?? null, posted_at: got.sentAt ?? null, link: got.externalLink ?? null, ...(status === "error" ? { error: `Buffer: ${String(got.error?.rawError ?? got.error?.message ?? "the post failed").slice(0, 400)}` } : {}) }).eq("id", post.id);
      if (status !== post.status) changed++;
    } catch (_err) {
      // A post deleted in Buffer, or Buffer having a bad minute: leave the row as it is and try again next time.
    }
  }
  return { checked: (open ?? []).length, changed, cleared: await clearOld() };
}

/**
 * Deletes a video file three days after every post that uses it has gone out, to stay inside the storage
 * allowance. The networks have their own copy by then. Covers are kept: the watch page shows them.
 */
async function clearOld(): Promise<number> {
  const { data: rows } = await db.from("posts").select("id, status, posted_at, video_path").not("video_path", "is", null).limit(2000);
  const cutoff = Date.now() - 3 * 86400_000;
  const byPath = new Map<string, any[]>();
  for (const r of rows ?? []) byPath.set(r.video_path, [...(byPath.get(r.video_path) ?? []), r]);
  let cleared = 0;
  for (const [path, users] of byPath) {
    if (!users.every((u) => u.status === "posted" && u.posted_at && new Date(u.posted_at).getTime() < cutoff)) continue;
    const { error } = await db.storage.from(FILES).remove([path]);
    if (error) continue;
    await db.from("posts").update({ video_path: null }).eq("video_path", path);
    cleared++;
  }
  return cleared;
}

/** The next story to post: recorded whole in the current voice, never posted before, and not the same interest as the last post. */
async function next() {
  await sync();
  const cap = Number(await setting("social_draft_cap", "6")) || 6;
  const [{ data: ready }, { data: done }] = await Promise.all([
    db.from("topics").select("id, slug, title, hook, tag, sources, cover, public_lesson_id, prepared_at").eq("status", "ready").not("public_lesson_id", "is", null).not("slug", "is", null).order("prepared_at", { ascending: false }).limit(500),
    db.from("posts").select("id, topic_id, channel, status, created_at, topics(tag)").order("created_at", { ascending: false }).limit(2000),
  ]);
  // Drafts nobody has looked at yet: past the cap, make nothing new, so they do not pile up.
  const waiting = new Set((done ?? []).filter((p: any) => p.status === "draft").map((p: any) => p.topic_id)).size;
  if (waiting >= cap) return json({ story: null, waiting, note: `${waiting} stories are waiting for review, so nothing new was made.` });

  // A render that died partway leaves its row behind. After an hour, pick that story up again.
  const hourAgo = Date.now() - 3600_000;
  const stale = (done ?? []).find((p: any) => p.status === "rendering" && p.channel === "instagram" && new Date(p.created_at).getTime() < hourAgo);
  const taken = new Set((done ?? []).map((p: any) => p.topic_id));
  const lastTag = String((done?.[0] as any)?.topics?.tag ?? "").toLowerCase();
  const lastColor = done?.[0] ? colorOf((done[0] as any).topic_id) : "";
  const open = (ready ?? []).filter((t: any) => !taken.has(t.id));
  // The queue is reordered, never the artwork: the next story is the first whose card is a different color from
  // the last post's, and a different interest too when there is one. A story keeps the art it was given.
  const fresh = (t: any) => colorOf(t.id) !== lastColor;
  const other = (t: any) => String(t.tag ?? "").toLowerCase() !== lastTag;
  const pick = (stale && (ready ?? []).find((t: any) => t.id === stale.topic_id)) || open.find((t: any) => fresh(t) && other(t)) || open.find(fresh) || open.find(other) || open[0];
  if (!pick) return json({ story: null, left: 0 });

  const { data: hook } = await db.from("segments").select("script, audio_path, duration_sec, voice").eq("lesson_id", pick.public_lesson_id).eq("position", 1).maybeSingle();
  if (!hook?.audio_path || !hook.script) return json({ error: "That story's opening has no recording.", topic: pick.id }, 500);
  let postId = stale && stale.topic_id === pick.id ? (stale.id as string) : "";
  if (!postId) {
    const { data: post, error } = await db.from("posts").insert({ topic_id: pick.id, channel: "instagram", variant: "main", status: "rendering" }).select("id").single();
    if (error) return json({ error: "The post could not be started.", detail: error.message }, 500);
    postId = post.id;
  }

  const [{ data: audio }, video, cover, wide] = await Promise.all([
    db.storage.from(AUDIO).createSignedUrl(hook.audio_path, 3600),
    db.storage.from(FILES).createSignedUploadUrl(`${postId}/reel.mp4`, { upsert: true }),
    db.storage.from(FILES).createSignedUploadUrl(`${postId}/cover.jpg`, { upsert: true }),
    db.storage.from(FILES).createSignedUploadUrl(`${postId}/full.mp4`, { upsert: true }),
  ]);
  // Every part of the story, in order, for the whole-story video. Only when each one has a recording.
  const { data: segs } = await db.from("segments").select("position, title, script, audio_path").eq("lesson_id", pick.public_lesson_id).order("position");
  let parts: { title: string; script: string; audio_url: string }[] = [];
  if ((segs ?? []).length && (segs ?? []).every((s: any) => s.audio_path && s.script)) {
    const signed = await Promise.all((segs ?? []).map((s: any) => db.storage.from(AUDIO).createSignedUrl(s.audio_path, 3600)));
    parts = (segs ?? []).map((s: any, i: number) => ({ title: String(s.title ?? ""), script: s.script, audio_url: signed[i].data?.signedUrl ?? "" }));
    if (parts.some((p) => !p.audio_url)) parts = [];
  }
  const wiki = (Array.isArray(pick.sources) ? pick.sources : []).every((s: any) => /wikipedia\.org/.test(String(s?.url ?? "")));
  return json({
    left: Math.max(0, open.length - (stale ? 0 : 1)),
    story: { post_id: postId, slug: pick.slug, title: pick.title, tag: pick.tag && pick.tag !== "Off the map" ? pick.tag : null, art: artOf(pick.id), cover: pick.cover ?? null, sources: wiki ? "Sources: Wikipedia" : null, skip: COPY[String(pick.slug)]?.skip_open ?? 0, hook: plain(COPY[String(pick.slug)]?.ig_hook ?? pick.hook ?? ""), script: hook.script, audio_url: audio?.signedUrl ?? null },
    parts,
    upload: { video: video.data?.signedUrl ?? null, cover: cover.data?.signedUrl ?? null, full: wide.data?.signedUrl ?? null },
  });
}

// When posts go out, in Pacific time, every day. Each slot is picked to land well on both coasts:
// Instagram at East Coast lunch and East Coast evening, YouTube a few hours after Instagram.
// The settings social_instagram_times and social_youtube_times ("09:30,17:30") change them without a deploy.
// Buffer allows a YouTube channel two posts a day, and a story is two there (its Short and its whole video),
// so YouTube takes one story a day. The rest queue up on the days that follow; none is skipped.
const TIMES: Record<Channel, string> = { instagram: "09:30,17:30", youtube: "13:00" };
const ZONE = "America/Los_Angeles";
const zoneParts = (at: Date): Record<string, number> =>
  Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: ZONE, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(at).map((p) => [p.type, Number(p.value)]));

/** The instant a Pacific clock time falls on, on a given Pacific day. Summer and winter time are both handled. */
function pacific(year: number, month: number, day: number, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  const wanted = Date.UTC(year, month - 1, day, h, m);
  let at = wanted;
  for (let i = 0; i < 2; i++) {
    const p = zoneParts(new Date(at));
    at -= Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - wanted;
  }
  return new Date(at);
}

/** The next posting time on a channel that is after a given moment and has no post booked in it yet. */
async function nextSlot(channel: Channel, after: Date): Promise<Date | null> {
  const times = (await setting(`social_${channel}_times`, TIMES[channel])).split(",").map((t) => t.trim()).filter((t) => /^\d{1,2}:\d{2}$/.test(t)).sort();
  const { data: booked } = await db.from("posts").select("scheduled_for").eq("channel", channel).in("status", ["scheduled", "posted"]).gte("scheduled_for", after.toISOString()).limit(500);
  const taken = new Set((booked ?? []).map((b: any) => new Date(b.scheduled_for).getTime()));
  for (let i = 0; i < 90; i++) {
    const p = zoneParts(new Date(after.getTime() + i * 86400_000));
    for (const hhmm of times) {
      const slot = pacific(p.year, p.month, p.day, hhmm);
      if (slot.getTime() > after.getTime() && !taken.has(slot.getTime())) return slot;
    }
  }
  return null;
}

/** Files one story's video with Buffer on one channel: as a draft, or booked to publish at a set time. */
async function file(channel: Kind, topic: any, videoPath: string, coverPath: string | null, thumb: number, turn: number | null, due: Date | null = null, chapters: { title: string; start: number }[] = []) {
  const { data: have } = await db.from("posts").select("id, buffer_post_id").eq("topic_id", topic.id).eq("channel", channel).maybeSingle();
  if (have?.buffer_post_id) return { channel, ok: true, already: true, buffer_post_id: have.buffer_post_id };
  const channelId = await setting(`social_${channel === "youtube_full" ? "youtube" : channel}_channel`, "");
  if (!channelId) return { channel, ok: true, drafted: false, note: "No Buffer channel is set for this one." };

  const url = `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/${FILES}/${videoPath}`;
  const about = plain(await setting("social_about", ABOUT));
  const yt = channel === "youtube" ? youtubeWords(topic, about) : channel === "youtube_full" ? fullWords(topic, chapters, about) : null;
  const text = yt ? yt.text : instagramWords(topic, about);
  const metadata = yt
    ? { youtube: { title: yt.title, type: channel === "youtube_full" ? "regularVideo" : "short", privacy: "public", madeForKids: false, isAiGenerated: true, categoryId: "27" } }
    : { instagram: { type: "reel", shouldShareToFeed: true, isAiGenerated: true } };
  const row = { topic_id: topic.id, channel, variant: "main", video_path: videoPath, cover_path: coverPath, caption: yt ? `${yt.title}\n\n${text}` : text, turn_ms: turn };
  let id = have?.id as string | undefined;
  if (id) await db.from("posts").update({ ...row, status: "rendered" }).eq("id", id);
  else {
    const { data: made, error } = await db.from("posts").insert({ ...row, status: "rendered" }).select("id").single();
    if (error) return { channel, ok: false, error: error.message };
    id = made.id;
  }
  try {
    const data = await buffer(
      `mutation($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id status } } ... on MutationError { message } } }`,
      { input: { channelId, text, schedulingType: "automatic", ...(due ? { mode: "customScheduled", dueAt: due.toISOString() } : { mode: "addToQueue", saveToDraft: true }), source: "pliny", assets: [{ video: { url, metadata: { thumbnailOffset: thumb } } }], metadata } },
    );
    const made = data.createPost;
    if (!made?.post?.id) throw new Error(`Buffer: ${made?.message ?? "no post came back"}`);
    await db.from("posts").update({ status: due ? "scheduled" : "draft", scheduled_for: due ? due.toISOString() : null, buffer_post_id: made.post.id, error: null }).eq("id", id);
    return { channel, ok: true, drafted: !due, goes_out: due ? due.toISOString() : null, buffer_post_id: made.post.id };
  } catch (err) {
    await db.from("posts").update({ error: String(err).slice(0, 500) }).eq("id", id);
    return { channel, ok: false, error: String(err).slice(0, 500) };
  }
}

const TOPIC = "id, slug, title, hook, tag, sources";

/** The video is up. Write the words and file a post on each channel. */
async function rendered(body: Record<string, unknown>) {
  const id = String(body.post_id ?? "");
  const { data: post } = await db.from("posts").select(`id, topic_id, topics(${TOPIC})`).eq("id", id).maybeSingle();
  if (!post) return json({ error: "No such post." }, 404);
  const videoPath = `${post.id}/reel.mp4`;
  const head = await fetch(`${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/${FILES}/${videoPath}`, { method: "HEAD" });
  if (!head.ok) return json({ error: "The video is not there yet." }, 400);
  const thumb = Number.isInteger(body.thumb_ms) ? (body.thumb_ms as number) : 0;
  const turn = Number.isInteger(body.turn_ms) ? (body.turn_ms as number) : null;
  // The setting social_publish is the off switch: set it to "off" and everything is filed as a draft again.
  const publish = body.publish === true && (await setting("social_publish", "on")) !== "off";
  const results = [];
  // Instagram takes its next free time, at least twenty minutes out so Buffer has time to fetch the video.
  // YouTube takes its next free time after that, so the same story reaches YouTube a little later.
  let after = new Date(Date.now() + 20 * 60_000);
  for (const channel of CHANNELS) {
    const due = publish ? await nextSlot(channel, after) : null;
    // Buffer's free plan holds ten booked posts a channel, and YouTube takes one story a day against Instagram's
    // two, so its queue would only grow. A story whose YouTube time is more than a few days off skips YouTube
    // for now: Instagram still gets it, and YouTube's queue stays at four stories or fewer.
    const ahead = Number(await setting("social_youtube_days_ahead", "4")) || 4;
    if (channel === "youtube" && due && due.getTime() - Date.now() > ahead * 86400_000) {
      const { data: has } = await db.from("posts").select("id").eq("topic_id", post.topic_id).eq("channel", "youtube").maybeSingle();
      if (!has) { results.push({ channel, ok: true, skipped: true, note: "YouTube's queue is full for now, so this story goes to Instagram only." }); continue; }
    }
    if (due) after = due;
    results.push(await file(channel, post.topics, videoPath, `${post.id}/cover.jpg`, thumb, turn, due));
    // The whole story goes up a quarter of an hour before its Short, so it is there for anyone who goes looking.
    const full = body.full as { chapters?: { title: string; start: number }[]; duration_ms?: number } | undefined;
    if (channel === "youtube" && full) {
      const wide = `${post.id}/full.mp4`;
      const there = await fetch(`${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/${FILES}/${wide}`, { method: "HEAD" });
      // The Short may have been booked by an earlier call, so its time is read back rather than assumed.
      const { data: short } = await db.from("posts").select("scheduled_for").eq("topic_id", post.topic_id).eq("channel", "youtube").maybeSingle();
      const soonest = Date.now() + 20 * 60_000;
      const wideDue = publish && short?.scheduled_for ? new Date(Math.max(new Date(short.scheduled_for).getTime() - 15 * 60_000, soonest)) : null;
      // The whole video's length is kept with its row, to work out the share of it people watch.
      if (there.ok) results.push(await file("youtube_full", post.topics, wide, `${post.id}/cover.jpg`, 0, Number.isInteger(full.duration_ms) ? (full.duration_ms as number) : null, wideDue, Array.isArray(full.chapters) ? full.chapters : []));
    }
  }
  // Which template made the video, so skip rate and watch time can be compared by version.
  const template = typeof body.template === "string" ? body.template.slice(0, 20) : null;
  if (template) await db.from("posts").update({ template }).eq("topic_id", post.topic_id).in("channel", [...CHANNELS]).is("template", null);
  await db.from("posts").update({ template: "full-v2" }).eq("topic_id", post.topic_id).eq("channel", "youtube_full").is("template", null);
  const failed = results.filter((r) => !r.ok);
  return json({ ok: failed.length === 0, results }, failed.length ? 502 : 200);
}

/** Any story with a video that is missing from a channel gets its draft there now. For channels added later, and retries. */
async function pair() {
  const { data: posts } = await db.from("posts").select(`topic_id, channel, video_path, cover_path, turn_ms, buffer_post_id, topics(${TOPIC})`).not("video_path", "is", null).limit(2000);
  const byTopic = new Map<string, any[]>();
  for (const p of posts ?? []) byTopic.set(p.topic_id, [...(byTopic.get(p.topic_id) ?? []), p]);
  const results = [];
  for (const rows of byTopic.values()) {
    const first = rows[0];
    for (const channel of CHANNELS) {
      if (rows.some((r) => r.channel === channel && r.buffer_post_id)) continue;
      results.push({ story: first.topics?.title, ...(await file(channel, first.topics, first.video_path, first.cover_path, 0, first.turn_ms)) });
    }
  }
  return json({ results });
}

async function state() {
  const { data } = await db.from("posts").select("id, channel, status, variant, buffer_post_id, link, created_at, posted_at, error, topics(title, slug, tag)").order("created_at", { ascending: false }).limit(80);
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
    if (body.action === "pair") return await pair();
    if (body.action === "sync") return json(await sync());
    if (body.action === "state") return await state();
    if (body.action === "slots") return json({ instagram: await nextSlot("instagram", new Date()), youtube: await nextSlot("youtube", new Date()) });
    return json({ error: "Unknown action." }, 400);
  } catch (err) {
    return json({ error: String(err).slice(0, 500) }, 500);
  }
});
