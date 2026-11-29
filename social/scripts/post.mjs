// Makes one post from start to finish: asks which story is next, times its words, renders the Reel and
// its cover, uploads both, and tells the server, which files a draft with Buffer. Nothing is published here.
// Needs SOCIAL_TOKEN in the environment. OPEN (classic or cold) and SPEED (1, 1.1) are settings.
// Usage: node scripts/post.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { openingPhrase } from './opening.mjs';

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

const { story, upload, left } = await ask({ action: 'next' });
if (!story) { console.log('Nothing left to post.'); process.exit(0); }
console.log('next:', story.title, `(${left} more after it)`);

mkdirSync('work', { recursive: true });
mkdirSync('public/audio', { recursive: true });
mkdirSync('data', { recursive: true });
const audio = `public/audio/${story.slug}.mp3`;
writeFileSync(audio, Buffer.from(await (await fetch(story.audio_url)).arrayBuffer()));
writeFileSync(`work/${story.slug}.txt`, story.script);
console.log(execFileSync('python3', ['scripts/align.py', audio, `work/${story.slug}.txt`, `work/${story.slug}.words.json`]).toString().trim());
const timed = JSON.parse(readFileSync(`work/${story.slug}.words.json`, 'utf8'));
const data = { slug: story.slug, title: story.title, tag: story.tag, art: story.art, sources: story.sources ?? undefined, audio: `audio/${story.slug}.mp3`, duration_ms: timed.duration_ms, words: timed.words };
writeFileSync(`data/${story.slug}.json`, JSON.stringify(data));

const open = process.env.OPEN === 'classic' ? 'classic' : 'cold';
const speed = Number(process.env.SPEED) > 0 ? Number(process.env.SPEED) : 1;
execFileSync('node', ['scripts/render.mjs', `data/${story.slug}.json`], { stdio: 'inherit', env: { ...process.env, OPEN: open, SPEED: String(speed) } });
const name = `${story.slug}${open === 'cold' ? '-cold' : ''}${speed !== 1 ? `-${speed}x` : ''}`;

await put(upload.video, `out/${name}.mp4`, 'video/mp4');
await put(upload.cover, `out/${story.slug}-cover.jpg`, 'image/jpeg');
// The frame Instagram shows as the post's thumbnail: the moment the opening phrase is complete, title above it.
const words = timed.words;
const thumb = open === 'cold' ? Math.round((words[openingPhrase(words) - 1].end + 150) / speed) : 1000;
const done = await ask({ action: 'rendered', post_id: story.post_id, thumb_ms: thumb, turn_ms: timed.duration_ms });
console.log(JSON.stringify(done, null, 1));
