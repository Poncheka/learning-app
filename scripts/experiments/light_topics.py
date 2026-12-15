# Makes the story list cheap to read. unplayedTopics used to pull every column of every ready story, including
# the four big planning columns (about 4 MB a call, many times a minute). Now it reads the light columns, and
# the planning columns are fetched only for the stories that are actually shown.
import sys
p=sys.argv[1]+'/supabase/functions/lesson/index.ts'; s=open(p).read()
def rep(a,b):
    global s
    assert s.count(a)==1,(a[:80],s.count(a))
    s=s.replace(a,b)
rep('''async function unplayedTopics(): Promise<any[]> {''','''// Every column of a story except its four big planning ones (story, outline, source_notes, review). A list of
// stories is read many times a minute, and those four are most of a story's size. A new column on topics that a
// list needs must be added here.
const TOPIC_LIGHT = "id, asked, title, hook, interest_id, status, sources, opening_script, opening_summary, error, proposed_at, prepared_at, angle, tag, stage, proposed_for, queued_at, starter, opening_audio_path, opening_voice, opening_voice_model, opening_shape, opening_seconds, slug, origin, candidate_page_id, card, prompt_version, batch_id, cover, public_lesson_id";

/** Fills in planning columns for the few stories about to be shown. The rows are changed in place. */
async function withPlans(rows: any[], columns: string): Promise<any[]> {
  if (rows.length === 0) return rows;
  const { data } = await service.from("topics").select(`id, ${columns}`).in("id", rows.map((r: any) => r.id));
  const byId = new Map((data ?? []).map((d: any) => [d.id, d]));
  for (const r of rows) Object.assign(r, byId.get(r.id) ?? {});
  return rows;
}

async function unplayedTopics(): Promise<any[]> {''')
rep('''const { data } = await mine().from("topics").select("*, lessons(id, user_id, heard_position), dismissals(topic_id, user_id)").eq("status", "ready")''','''const { data } = await mine().from("topics").select(`${TOPIC_LIGHT}, lessons(id, user_id, heard_position), dismissals(topic_id, user_id)`).eq("status", "ready")''')
rep('''  const all = await unplayedTopics();
  const topics = all.slice(0, 6).map(describeTopic);
  if (!me()) return { topics };''','''  const all = await unplayedTopics();
  // The six on the page get their whole plan. The list read them without it.
  const topics = (await withPlans(all.slice(0, 6), "story, outline, source_notes, review")).map(describeTopic);
  if (!me()) return { topics };''')
rep('''  const rest = waiting.slice(0, 40).map((t: any) => {''','''  // These need their outline and notes for the chapter count and length, but not the story or its review.
  const rest = (await withPlans(waiting.slice(0, 40), "outline, source_notes")).map((t: any) => {''')
open(p,'w').write(s)
print('patched')
