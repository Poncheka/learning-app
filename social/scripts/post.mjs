// Makes one post from start to finish: asks which story is next, times its words, renders the Reel and
// its cover, uploads both, and tells the server, which files drafts with Buffer for Instagram and YouTube. Every run is booked to publish; PUBLISH=0 makes drafts instead.
// Needs SOCIAL_TOKEN in the environment. OPEN (classic or cold) and SPEED (1, 1.1) are settings.
// Usage: node scripts/post.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const API = process.env.SOCIAL_API || 'https://ctssexvgotcdbuvlkrou.supabase.co/functions/v1/social';
const TOKEN = process.env.SOCIAL_TOKEN;
if (!TOKEN) throw new Error('SOCIAL_TOKEN is not set.');
const ask = async (body) => {
  const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-social-token': TOKEN }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${body.action}: ${res.status} ${JSON.stringify(data).slice(0, 300)}`);
  return data;
};
const put = async (url, path, type) => {
  const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': type, 'x-upsert': 'true' }, body: readFileSync(path) });
  if (!res.ok) throw new Error(`upload ${path}: ${res.status} ${(await res.text()).slice(0, 200)}`);
};

const { story, upload, left, note, parts } = await ask({ action: 'next' });
if (!story) { console.log(note || 'Nothing left to post.'); process.exit(0); }
console.log('next:', story.title, `(${left} more after it)`);

mkdirSync('work', { recursive: true });
mkdirSync('public/audio', { recursive: true });
mkdirSync('data', { recursive: true });
const audio = `public/audio/${story.slug}.mp3`;
writeFileSync(audio, Buffer.from(await (await fetch(story.audio_url)).arrayBuffer()));
writeFileSync(`work/${story.slug}.txt`, story.script);
console.log(execFileSync('python3', ['scripts/align.py', audio, `work/${story.slug}.txt`, `work/${story.slug}.words.json`]).toString().trim());
const timed = JSON.parse(readFileSync(`work/${story.slug}.words.json`, 'utf8'));
// An opening attribution ("According to one account,") can be dropped from the sound and the words, where the
// server says the rest of the sentence stands on its own. The recording is trimmed to start at the next word.
if (story.skip > 0 && timed.words[story.skip]) {
  const from = Math.max(0, timed.words[story.skip].start - 60);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', String(from / 1000), '-i', audio, '-c:a', 'libmp3lame', '-b:a', '128k', `${audio}.cut.mp3`]);
  execFileSync('mv', [`${audio}.cut.mp3`, audio]);
  timed.words = timed.words.slice(story.skip).map((w) => ({ ...w, start: Math.max(0, w.start - from), end: Math.max(0, w.end - from) }));
  timed.words[0].text = timed.words[0].text.charAt(0).toUpperCase() + timed.words[0].text.slice(1);
  timed.duration_ms -= from;
}
const data = { slug: story.slug, title: story.title, tag: story.tag, art: story.art, sources: story.sources ?? undefined, hook: story.hook || undefined, audio: `audio/${story.slug}.mp3`, duration_ms: timed.duration_ms, words: timed.words };
writeFileSync(`data/${story.slug}.json`, JSON.stringify(data));

const open = process.env.OPEN === 'classic' ? 'classic' : 'cold';
const speed = Number(process.env.SPEED) > 0 ? Number(process.env.SPEED) : 1;
execFileSync('node', ['scripts/render.mjs', `data/${story.slug}.json`], { stdio: 'inherit', env: { ...process.env, OPEN: open, SPEED: String(speed) } });
const name = `${story.slug}${open === 'cold' ? '-cold' : ''}${speed !== 1 ? `-${speed}x` : ''}`;

await put(upload.video, `out/${name}.mp4`, 'video/mp4');
await put(upload.cover, `out/${story.slug}-cover.jpg`, 'image/jpeg');
// The thumbnail is taken from the cover the video closes on: the hook, set big. These lengths match CLIFF, SWIPE,
// HOLD and OUTRO in src/Reel.tsx: keep them in step.
const thumb = Math.round(timed.duration_ms + (2.3 + 0.45 + 4 + 0.3) * 1000);
// Every run is booked to publish at the next free posting times, whether the schedule or a person started it.
// PUBLISH=0 files drafts instead, for trying something without posting it.
const publish = process.env.PUBLISH !== '0';
// The template version, kept in step with TEMPLATE in src/Reel.tsx.
const sent = { action: 'rendered', post_id: story.post_id, thumb_ms: thumb, turn_ms: timed.duration_ms, publish, template: 'v4' };
// The Reel and the Short are filed first, so they go out even if the longer video runs out of time.
// If one channel refuses the post, the other still has it, and the whole-story video is still made. The run fails at the end.
let trouble = null;
let filed = null;
try { filed = await ask(sent); console.log(JSON.stringify(filed, null, 1)); } catch (err) { trouble = err; console.log(String(err)); }
// When YouTube has no room for this story, its whole-story video is not made either.
const youtube = filed?.results?.find((r) => r.channel === 'youtube');
const wantFull = !!youtube && !youtube.skipped && !!youtube.buffer_post_id;

// The whole story as a wide video for YouTube, when every part has a recording. If it fails, the Short and Reel still go out.
let full;
if (process.env.FULL !== '0' && wantFull && parts?.length && upload.full) {
  try {
    const { makeFull } = await import('./full.mjs');
    const files = [];
    for (let i = 0; i < parts.length; i++) {
      const file = `public/audio/${story.slug}.part${i + 1}.mp3`;
      writeFileSync(file, Buffer.from(await (await fetch(parts[i].audio_url)).arrayBuffer()));
      files.push({ title: parts[i].title, script: parts[i].script, file });
    }
    const made = await makeFull({ slug: story.slug, title: story.title, tag: story.tag, art: story.art, sources: story.sources }, files);
    await put(upload.full, made.output, 'video/mp4');
    full = { chapters: made.chapters, duration_ms: made.duration_ms };
  } catch (err) {
    console.log('The whole-story video was not made:', String(err).slice(0, 300));
  }
}
if (full) console.log(JSON.stringify(await ask({ ...sent, full }), null, 1));
if (trouble) throw trouble;
