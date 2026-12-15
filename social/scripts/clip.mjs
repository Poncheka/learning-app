// Renders a stretch of a Reel, for judging one or two beats without rendering the whole video.
// Usage: node scripts/clip.mjs data/<slug>.json <from seconds of voice> <to seconds of voice> [stills at seconds of voice...]
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const [file, from, to, ...stills] = process.argv.slice(2);
const story = JSON.parse(readFileSync(file, 'utf8'));
const LEAD = 2.4, FPS = 30, f = (s) => Math.round((LEAD + Number(s)) * FPS);
const opts = { browserExecutable: process.env.CHROME_PATH || undefined, chromiumOptions: { gl: 'swangle' } };
mkdirSync('out/stills', { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public') });
const reel = await selectComposition({ serveUrl, id: 'Reel', inputProps: { story }, ...opts });
if (stills.length) {
  for (const s of stills) await renderStill({ composition: reel, serveUrl, frame: f(s), output: `out/stills/${story.slug}-${String(s).replace('.', '_')}.jpg`, imageFormat: 'jpeg', jpegQuality: 88, inputProps: { story }, ...opts });
} else {
  await renderMedia({ composition: reel, serveUrl, codec: 'h264', audioCodec: 'aac', pixelFormat: 'yuv420p', crf: 20, frameRange: [f(from), f(to)], outputLocation: `out/${story.slug}-clip.mp4`, inputProps: { story }, ...opts });
}
console.log('done');
