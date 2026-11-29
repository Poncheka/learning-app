// Makes the whole story as one wide video for YouTube. The sound is the story's saved recordings joined
// in order, with the sting after the opening and again at the end, the way the app plays it. No new voice
// is made. Each part's words are timed on their own and then shifted to where the part starts.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import path from 'node:path';

const STING = 'public/audio/sting.mp3', STING_SKIP = 0.33;
const seconds = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());

/** story: slug, title, tag, art, sources. parts: [{ title, script, file }] with each file already on disk. Returns the video's path and its chapters. */
export async function makeFull(story, parts) {
  mkdirSync('work', { recursive: true });
  mkdirSync('out', { recursive: true });
  const sting = seconds(STING) - STING_SKIP;
  const words = [], chapters = [], inputs = [], filters = [];
  let at = 0, n = 0;
  const add = (file, trim) => {
    inputs.push('-i', file);
    filters.push(`[${n}:a]${trim ? `atrim=start=${trim},asetpts=PTS-STARTPTS,` : ''}aresample=44100,aformat=channel_layouts=mono[a${n}]`);
    n++;
  };
  parts.forEach((part, i) => {
    const base = `work/${story.slug}.part${i + 1}`;
    writeFileSync(`${base}.txt`, part.script);
    console.log(`part ${i + 1}:`, execFileSync('python3', ['scripts/align.py', part.file, `${base}.txt`, `${base}.json`]).toString().trim());
    const timed = JSON.parse(readFileSync(`${base}.json`, 'utf8'));
    chapters.push({ title: part.title || `Part ${i + 1}`, start: Math.round(at) });
    for (const w of timed.words) words.push({ ...w, start: Math.round(w.start + at), end: Math.round(w.end + at) });
    add(part.file);
    at += timed.duration_ms;
    // The sting follows the opening, and closes the story.
    if (i === 0 || i === parts.length - 1) { add(STING, STING_SKIP); at += sting * 1000; }
  });
  const audio = `public/audio/${story.slug}-full.mp3`;
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', `${filters.join(';')};${filters.map((_, i) => `[a${i}]`).join('')}concat=n=${n}:v=0:a=1[out]`, '-map', '[out]', '-c:a', 'libmp3lame', '-b:a', '128k', audio]);
  const full = { slug: story.slug, title: story.title, tag: story.tag, art: story.art, sources: story.sources ?? undefined, audio: `audio/${story.slug}-full.mp3`, duration_ms: Math.round(seconds(audio) * 1000), words, chapters };

  const browserExecutable = process.env.CHROME_PATH || undefined;
  const chromiumOptions = { gl: 'swangle' };
  const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public') });
  const inputProps = { story: full };
  const composition = await selectComposition({ serveUrl, id: 'Full', inputProps, browserExecutable, chromiumOptions });
  const output = `out/${story.slug}-full.mp4`;
  await renderMedia({ composition, serveUrl, codec: 'h264', audioCodec: 'aac', pixelFormat: 'yuv420p', crf: 24, outputLocation: output, inputProps, browserExecutable, chromiumOptions, concurrency: process.env.RENDER_THREADS ? Number(process.env.RENDER_THREADS) : null });
  console.log('full video done', (composition.durationInFrames / composition.fps).toFixed(0) + 's');
  return { output, chapters, duration_ms: full.duration_ms };
}
