// The pieces every frame of a post shares: the story's data, its artwork, the fonts and the title slab.
// Sizes and positions are the design canvas's ("Social video" page), in pixels on a 1080 by 1920 frame.
import React from 'react';
import { continueRender, delayRender, staticFile } from 'remotion';
import stock from './stock.json';
import { coverArt, type Cover } from './cover';
import type { Beat } from './Directed';

export type Word = { text: string; start: number; end: number; para_end?: boolean };
export type Story = { slug: string; title: string; tag: string | null; art: number; /** The story's own artwork, when it has one. Without it the stock background numbered `art` is shown. */ cover?: Cover | null; /** The director's beat sheet. With one, the Reel plays the directed cut: one short line and one picture a beat. */ beats?: Beat[]; sources?: string; audio: string; duration_ms: number; words: Word[]; /** How the Reel opens: 'classic' holds the title over the sting, 'cold' starts on the voice at frame 0. */ open?: 'classic' | 'cold'; hook?: string };

export const INK = '#17191B', PAPER = '#F7F7F4', YELLOW = '#EFFF00';
export const SERIF = "'Instrument Serif', serif", GROTESK = "'Space Grotesk', sans-serif", INTER = 'Inter, system-ui, sans-serif';

const FACES: [string, string, number, string][] = [
  ['Instrument Serif', 'instrument-serif-latin-400-normal.woff2', 400, 'normal'], ['Instrument Serif', 'instrument-serif-latin-400-italic.woff2', 400, 'italic'],
  ['Inter', 'inter-latin-400-normal.woff2', 400, 'normal'], ['Inter', 'inter-latin-700-normal.woff2', 700, 'normal'], ['Inter', 'inter-latin-800-normal.woff2', 800, 'normal'],
  ['Space Grotesk', 'space-grotesk-latin-700-normal.woff2', 700, 'normal'],
];

/** Loads the fonts before any frame is drawn, so text is measured and set in the real faces. True once they are in. */
export function useFonts(): boolean {
  const [ready, setReady] = React.useState(false);
  const [handle] = React.useState(() => delayRender('fonts'));
  React.useEffect(() => {
    Promise.all(FACES.map(([family, file, weight, style]) => new FontFace(family, `url(${staticFile('fonts/' + file)}) format('woff2')`, { weight: String(weight), style }).load()))
      .then((faces) => { faces.forEach((f) => (document as any).fonts.add(f)); setReady(true); continueRender(handle); })
      .catch((err) => { console.error(err); setReady(true); continueRender(handle); });
  }, [handle]);
  return ready;
}
export const Fonts: React.FC = () => null;

/** Breaks a title into lines no wider than `max` at a given size, and says how wide the widest line is. */
export function wrapTitle(title: string, size: number, max: number, spacing = -1): { lines: string[]; width: number } {
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.font = `400 ${size}px 'Instrument Serif'`;
  const wide = (t: string) => ctx.measureText(t).width + spacing * t.length;
  const lines: string[] = [];
  let line = '';
  for (const word of title.trim().split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (line && wide(next) > max) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return { lines, width: Math.max(...lines.map(wide)) };
}

/** The story's artwork: the same stock background the app and the story page show, cut to its square. */
// The text color each of the thirty card backgrounds carries in the app, in the same order as the artwork.
const CARD_TEXT: string[] = ["#17191B","#17191B","#F7F7F4","#17191B","#F7F7F4","#17191B","#17191B","#F7F7F4","#17191B","#F7F7F4","#17191B","#17191B","#F7F7F4","#17191B","#17191B","#17191B","#F7F7F4","#17191B","#F7F7F4","#17191B","#17191B","#F7F7F4","#17191B","#F7F7F4","#17191B","#17191B","#17191B","#17191B","#F7F7F4","#17191B"];
/** The color text takes on a story's card: ink on most, paper on the blue, black and two of the vermilion cards. */
export const textOf = (story: Story) => coverArt(story.cover)?.text ?? CARD_TEXT[story.art % 30];
/** The artwork a story shows: its own cover when it has one that can be drawn, otherwise its stock background. */
export const artOf = (story: Story): { bg: string; inner: string } => coverArt(story.cover) ?? (stock as { bg: string; inner: string }[])[story.art % 30];
/** Text that sits straight on the artwork's background color: paper on ink and blue, ink on the rest. */
export const onBackground = (bg: string) => (['#17191B', '#2447FF'].includes(bg.toUpperCase()) ? PAPER : INK);

export const Art: React.FC<{ story: Story; size: number }> = ({ story, size }) => (
  <svg width={size} height={size} viewBox="384 0 300 300" style={{ display: 'block' }} dangerouslySetInnerHTML={{ __html: artOf(story).inner }} />
);

/** Title sizes from the spec: up to 5 words 150, 6 to 9 words 120, 10 to 12 words 94, and one step smaller for a very long title. */
export function titleSize(title: string): number {
  const n = title.trim().split(/\s+/).length;
  const size = n <= 5 ? 150 : n <= 9 ? 120 : 94;
  return title.length > 62 ? 80 : size;
}

export const Slab: React.FC<{ story: Story; bottom: number; scale?: number; style?: React.CSSProperties }> = ({ story, bottom, scale = 1, style }) => (
  <div style={{ position: 'absolute', left: 60, bottom, width: 870, boxSizing: 'border-box', background: PAPER, border: `4px solid ${INK}`, boxShadow: `16px 16px 0 ${INK}`, padding: '40px 44px 46px', display: 'flex', flexDirection: 'column', gap: 22, ...style }}>
    {story.tag ? <span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 28, letterSpacing: 4, textTransform: 'uppercase', color: INK }}>{story.tag}</span> : null}
    <span style={{ fontFamily: SERIF, fontWeight: 400, fontSize: Math.round(titleSize(story.title) * scale), lineHeight: 0.95, letterSpacing: -2, color: INK }}>{story.title}</span>
  </div>
);
