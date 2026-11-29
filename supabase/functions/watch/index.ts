// The list behind itspliny.com/watch: every story that has gone out as a video, newest first, so someone
// arriving from Instagram or YouTube can find the one they just watched. Public and read only.
// A story shows up once its first post is out: marked posted, or booked for a time that has passed.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const HEADERS = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=120" };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: { ...HEADERS, "Access-Control-Allow-Methods": "GET" } });
  if (req.method !== "GET") return new Response(JSON.stringify({ error: "Not supported." }), { status: 405, headers: HEADERS });
  const { data, error } = await db
    .from("posts")
    .select("status, scheduled_for, posted_at, cover_path, topics(slug, title, tag)")
    .in("status", ["scheduled", "posted"])
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) return new Response(JSON.stringify({ error: "The stories could not be read." }), { status: 500, headers: HEADERS });
  const now = Date.now();
  const base = `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/social/`;
  const bySlug = new Map<string, { slug: string; title: string; tag: string | null; cover: string | null; at: string }>();
  for (const p of (data ?? []) as any[]) {
    const out = p.posted_at ?? p.scheduled_for;
    if (!p.topics?.slug || !out || new Date(out).getTime() > now) continue;
    const have = bySlug.get(p.topics.slug);
    // One row per story, dated by the first channel it went out on.
    if (have && new Date(have.at).getTime() <= new Date(out).getTime()) continue;
    const tag = p.topics.tag && p.topics.tag !== "Off the map" ? String(p.topics.tag) : null;
    bySlug.set(p.topics.slug, { slug: p.topics.slug, title: p.topics.title, tag, cover: p.cover_path ? base + p.cover_path : have?.cover ?? null, at: out });
  }
  const stories = [...bySlug.values()].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  return new Response(JSON.stringify({ stories }), { headers: HEADERS });
});
