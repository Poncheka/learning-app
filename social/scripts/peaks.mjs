// Renders the peak frame of every beat: the moment everything has landed. Each should work as a poster on its own:
// one clear hero, big, one type block, nothing colliding. They are checked as a contact sheet before a full render.
// Usage: node scripts/peaks.mjs data/<slug>.json      (writes out/peaks/<slug>-<n>.jpg; scripts/sheet.py joins them)
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { validate } from './validate.mjs';
const story = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const only = process.argv.slice(3).map(Number);
const { problems, timed } = validate(story.beats, story.words, story.duration_ms / 1000);
if (problems.length) { console.log('The beat sheet fails its checks:'); problems.forEach((p) => console.log('  ' + p)); process.exit(1); }
const LEAD = 2.4, FPS = 30;
const opts = { browserExecutable: process.env.CHROME_PATH || undefined, chromiumOptions: { gl: 'swangle' } };
mkdirSync('out/peaks', { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public') });
const reel = await selectComposition({ serveUrl, id: 'Reel', inputProps: { story }, ...opts });
for (let n = 0; n < timed.length; n++) {
  if (only.length && !only.includes(n + 1)) continue;
  const end = n + 1 < timed.length ? timed[n + 1].t0 : story.duration_ms / 1000;
  const peak = Math.min(end - 0.3, Math.max(...timed[n].at) + 0.8);
  await renderStill({ composition: reel, serveUrl, frame: Math.round((LEAD + peak) * FPS), output: `out/peaks/${story.slug}-${String(n + 1).padStart(2, '0')}.jpg`, imageFormat: 'jpeg', jpegQuality: 90, inputProps: { story }, ...opts });
  console.log(`beat ${n + 1} peak at ${peak.toFixed(2)}s`);
}
