// Renders one post's files from its data: the Reel (MP4) and its cover (JPG).
// Usage: node scripts/render.mjs data/<slug>.json
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { readFileSync, mkdirSync, unlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const story = JSON.parse(readFileSync(process.argv[2], 'utf8'));
// Settings, not code: how the Reel opens (OPEN=classic or cold) and how fast it plays (SPEED=1 or 1.1).
story.open = process.env.OPEN === 'cold' ? 'cold' : 'classic';
const speed = Number(process.env.SPEED) > 0 ? Number(process.env.SPEED) : 1;
const name = `${story.slug}${story.open === 'cold' ? '-cold' : ''}${speed !== 1 ? `-${speed}x` : ''}`;
const browserExecutable = process.env.CHROME_PATH || undefined;
const chromiumOptions = { gl: 'swangle' };
mkdirSync('out', { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), publicDir: path.resolve('public') });
const inputProps = { story };
const reel = await selectComposition({ serveUrl, id: 'Reel', inputProps, browserExecutable, chromiumOptions });
await renderMedia({ composition: reel, serveUrl, codec: 'h264', audioCodec: 'aac', pixelFormat: 'yuv420p', crf: 20, outputLocation: `out/${name}${speed !== 1 ? '-full' : ''}.mp4`, inputProps, browserExecutable, chromiumOptions, concurrency: process.env.RENDER_THREADS ? Number(process.env.RENDER_THREADS) : null });
// A faster cut: the picture is sped up and the sound with it, keeping the voice's pitch (ffmpeg atempo).
if (speed !== 1) {
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', `out/${name}-full.mp4`, '-filter_complex', `[0:v]setpts=PTS/${speed}[v];[0:a]atempo=${speed}[a]`, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', `out/${name}.mp4`]);
  unlinkSync(`out/${name}-full.mp4`);
}
const cover = await selectComposition({ serveUrl, id: 'Cover', inputProps, browserExecutable, chromiumOptions });
await renderStill({ composition: cover, serveUrl, output: `out/${story.slug}-cover.jpg`, imageFormat: 'jpeg', jpegQuality: 92, inputProps, browserExecutable, chromiumOptions });
console.log('done', name, (reel.durationInFrames / reel.fps).toFixed(1) + 's');
