// Makes the whole story as one wide video for YouTube. The sound is the story's saved recordings joined in
// order, with a pause for each card the video shows: a title card at the start, a chapter card before each
// later part, the waitlist line (over the sting) before the last part, and the sting again at the end.
// No new voice is made. Each part's words are timed on their own and then shifted to where the part starts.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import path from 'node:path';

const STING = 'public/audio/sting.mp3', STING_SKIP = 0.33, HIT = 'public/audio/hit.wav';
const INTRO = 2.6, CARD = 2.6, WAITLIST = 4.4; // seconds: the title card, a chapter card, the waitlist line
const seconds = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());

/** story: slug, title, tag, art, sources. parts: [{ title, script, file }] with each file already on disk. Returns the video's path, its chapters and its length. */
export async function makeFull(story, parts) {
  mkdirSync('work', { recursive: true });
  mkdirSync('out', { recursive: true });
  const words = [], chapters = [], inputs = [], filters = [];
  let at = 0, n = 0, waitlist;
  // One more piece of sound on the end of the track: a file, optionally trimmed at the head, held to an exact length when one is given.
  const add = (file, { skip = 0, hold = 0 } = {}) => {
    inputs.push('-i', file);
    const steps = [skip ? `atrim=start=${skip},asetpts=PTS-STARTPTS` : null, 'aresample=44100', 'aformat=channel_layouts=mono', hold ? `apad=whole_dur=${hold},atrim=end=${hold}` : null].filter(Boolean).join(',');
    filters.push(`[${n}:a]${steps}[a${n}]`);
    n++;
  };
  // The title card, with a soft hit under it.
  add(HIT, { hold: INTRO });
  at += INTRO * 1000;
  parts.forEach((part, i) => {
    const base = `work/${story.slug}.part${i + 1}`;
    writeFileSync(`${base}.txt`, part.script);
    console.log(`part ${i + 1}:`, execFileSync('python3', ['scripts/align.py', part.file, `${base}.txt`, `${base}.json`]).toString().trim());
    const timed = JSON.parse(readFileSync(`${base}.json`, 'utf8'));
    let card;
    if (i > 0) {
      // Before the last part, the waitlist line holds the screen while the sting plays.
      if (i === parts.length - 1) { add(STING, { skip: STING_SKIP, hold: WAITLIST }); waitlist = { start: Math.round(at), end: Math.round(at + WAITLIST * 1000) }; at += WAITLIST * 1000; }
      add(HIT, { hold: CARD });
      card = Math.round(at);
      at += CARD * 1000;
    }
    chapters.push({ title: part.title || `Part ${i + 1}`, start: Math.round(at), ...(card != null ? { card } : {}) });
    for (const w of timed.words) words.push({ ...w, start: Math.round(w.start + at), end: Math.round(w.end + at) });
    add(part.file, { hold: timed.duration_ms / 1000 });
    at += timed.duration_ms;
  });
  // The sting closes the story, under the end card.
  add(STING, { skip: STING_SKIP });
  const audio = `public/audio/${story.slug}-full.mp3`;
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', `${filters.join(';')};${filters.map((_, i) => `[a${i}]`).join('')}concat=n=${n}:v=0:a=1[out]`, '-map', '[out]', '-c:a', 'libmp3lame', '-b:a', '128k', audio]);
  // The story is over when the last word is: the end card comes up as the closing sting starts.
  const full = { slug: story.slug, title: story.title, tag: story.tag, art: story.art, sources: story.sources ?? undefined, audio: `audio/${story.slug}-full.mp3`, duration_ms: Math.round(at), words, chapters, intro: INTRO * 1000, waitlist };

  const browserExecutable = process.env.CHROME_PATH || undefined;
  const chromiumOptions = { gl: 'swangle' };
  const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public') });
  const inputProps = { story: full };
  const composition = await selectComposition({ serveUrl, id: 'Full', inputProps, browserExecutable, chromiumOptions });
  const output = `out/${story.slug}-full.mp4`;
  const frames = process.env.FULL_FRAMES ? process.env.FULL_FRAMES.split('-').map(Number) : null; // a stretch only, for a quick look
  await renderMedia({ composition, serveUrl, codec: 'h264', audioCodec: 'aac', pixelFormat: 'yuv420p', crf: 28, outputLocation: output, inputProps, browserExecutable, chromiumOptions, ...(frames ? { frameRange: frames } : {}), concurrency: process.env.RENDER_THREADS ? Number(process.env.RENDER_THREADS) : null });
  console.log('full video done', (composition.durationInFrames / composition.fps).toFixed(0) + 's');
  // The chapter marks for the description start where each part's card comes up, and the first at 0:00.
  return { output, data: full, chapters: chapters.map((c, i) => ({ title: c.title, start: i === 0 ? 0 : c.card ?? c.start })), duration_ms: Math.round(at) };
}
