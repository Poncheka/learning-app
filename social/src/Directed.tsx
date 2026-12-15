// The directed cut. A director turns the narration into a beat sheet: beats made of moves, every move tied to a
// trigger word. This file plays one. The picture reacts to the voice: a name is typed as it is said, a bridge is
// built, a pin drops on a city, a highlighter strikes a word. Motion means something or it is not there.
//
// The rules, taken from the reference beat (pliny-reference-render.py):
//  - A move peaks on the frame its trigger word starts and begins entering LEAD (8 frames) earlier.
//  - Each beat sits in a camera that always moves for a reason: push in, follow, or reveal, with a small damped
//    kick on the words that matter. Layers take the camera by depth: far shapes 0.3, texture 0.55, the scene
//    0.85, type and pins 1.0. The wordmark and the progress bar sit outside the camera and never move.
//  - Things that land use a spring. Chips pop with a back-out. Sweeps and draw-ons ease out. Cameras and whips
//    ease in and out. Shadows are flat offset shapes, never blurs.
//  - Beats change by whip pan: eight frames, the old beat out to the left, the new one in from the right, with
//    horizontal motion blur that peaks mid-whip. This replaces the kit's older "hard cuts only, no blur" rule.
import React from 'react';
import kit from './kit.json';
import { GROTESK, type Word } from './parts';

export const INK = '#17191B', YEL = '#EFFF00', RED = '#FF5438', BLUE = '#2447FF', LIL = '#8D82FF', OFF = '#F7F7F4';
export const GROUNDS: Record<string, string> = { yellow: YEL, blue: BLUE, vermilion: RED, ink: INK, lilac: LIL, paper: OFF };
const W = 1080, H = 1920, FPS = 30;
const LEAD = 8 / FPS;
const ICONS = kit as Record<string, { bg: string; inner: string }>;

export type Move = { verb: string; trigger: string; text?: string; object?: string; /** Typed words with the same number make one headline. A higher number replaces the one before. */ set?: number };
export type Beat = { type: string; start_word: string; background: string; camera?: 'push' | 'follow' | 'reveal'; layout?: 'pic_top' | 'type_top'; moves: Move[] };
/** A beat with its words found in the narration: when it starts, when the next one takes over, when each move lands. Seconds of voice. */
export type Timed = Beat & { t0: number; t1: number; at: number[]; len: number[] };

// ---------- the motion grammar ----------
const cl = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const prog = (t: number, start: number, dur: number) => cl((t - start) / dur);
const eo = (x: number) => 1 - (1 - x) ** 3;
const eio = (x: number) => 3 * x * x - 2 * x * x * x;
const back = (x: number, s = 1.9) => { const y = x - 1; return y * y * ((s + 1) * y + s) + 1; };
/** A landing with overshoot, 0 to 1. */
const spring = (x: number) => (x > 0 ? 1 - Math.exp(-6 * x) * Math.cos(11 * x) : 0);
/** The camera's answer to a word that matters: a small damped jolt of scale. */
const kick = (t: number, at: number, amt = 0.018, d = 0.22) => { const x = (t - at) / d; return x >= 0 && x < 3 ? amt * Math.exp(-4 * x) * Math.cos(9 * x) : 0; };
const onto = (ground: string) => (ground === INK || ground === BLUE ? OFF : INK);

let pen: CanvasRenderingContext2D | null = null;
/** How far a piece of text advances in Space Grotesk at a size. Only right once the fonts are in. */
function advance(text: string, size: number, weight = 700): number {
  if (!pen) pen = document.createElement('canvas').getContext('2d');
  if (!pen) return text.length * size * 0.6;
  pen.font = `${weight} ${size}px 'Space Grotesk'`;
  return pen.measureText(text).width;
}

// ---------- finding the words ----------
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
/**
 * Ties a beat sheet to the narration. Each beat's start word and each move's trigger is found in order, from where
 * the last one was found, so "The" means the next "The", not the first. Returns null when a word cannot be found.
 */
export function timeBeats(beats: Beat[], words: Word[]): Timed[] | null {
  let cursor = 0;
  const find = (w: string, from: number) => { for (let i = from; i < words.length; i++) if (plain(words[i].text) === plain(w)) return i; return -1; };
  const out: Timed[] = [];
  for (const b of beats) {
    const s = find(b.start_word, cursor);
    if (s < 0) return null;
    cursor = s;
    const at: number[] = [], len: number[] = [];
    for (const m of b.moves) {
      const i = find(m.trigger, cursor);
      if (i < 0) return null;
      cursor = i;
      at.push(words[i].start / 1000);
      len.push(Math.max(0.05, (words[i].end - words[i].start) / 1000));
    }
    out.push({ ...b, t0: words[s].start / 1000, t1: Infinity, at, len });
  }
  out.forEach((b, i) => { if (i + 1 < out.length) b.t1 = out[i + 1].t0; });
  return out;
}

// ---------- pieces every beat shares ----------
type Cam = { sc: number; x: number; y: number };
/** A layer's share of the camera. Far layers move less, which is where the depth comes from. */
const layer = (cam: Cam, depth: number) => { const sc = 1 + (cam.sc - 1) * depth; return `translate(${W / 2} ${H / 2}) scale(${sc}) translate(${-W / 2 + cam.x * depth} ${-H / 2 + cam.y * depth})`; };

/** The faint drifting dot grid: texture, at ten percent. */
const Dots: React.FC<{ id: string; t: number; color: string; alpha: number; drift: number }> = ({ id, t, color, alpha, drift }) => {
  const off = (t * drift) % 90;
  return (
    <>
      <defs><pattern id={id} width={90} height={90} patternUnits="userSpaceOnUse" patternTransform={`translate(${off} ${off * 0.4})`}><circle cx={5} cy={5} r={5} fill={color} fillOpacity={alpha} /></pattern></defs>
      <rect x={-300} y={-300} width={W + 600} height={H + 600} fill={`url(#${id})`} />
    </>
  );
};

/** A word typed to the voice: a letter a frame, each landing on a spring. A long word is spread across the time it takes to say. Returns where the next word starts. */
function typeWord(key: string, word: string, x: number, y: number, t: number, start: number, spoken: number, size: number, color: string): { el: React.ReactNode; next: number } {
  const step = word.length > 8 ? Math.max(1 / FPS, spoken / word.length) : 1 / FPS;
  let adv = x;
  const letters = word.split('').map((ch, i) => {
    const lt = t - (start - LEAD + i * step), here = adv;
    adv += advance(ch, size) - size * 0.015;
    if (lt <= 0) return null;
    const p = spring(lt / 0.35), sc = 0.6 + 0.4 * Math.min(p, 1.15);
    return <text key={i} transform={`translate(${here} ${y + (1 - p) * 90}) scale(${sc})`} fontFamily={GROTESK} fontWeight={700} fontSize={size} fill={color} fillOpacity={cl(lt * 8)}>{ch}</text>;
  });
  return { el: <g key={key}>{letters}</g>, next: adv };
}

/** A label chip popping in with a back-out: a pill or a box, centred on a point. */
const Chip: React.FC<{ text: string; x: number; y: number; p: number; size: number; fill: string; color: string; pill?: boolean }> = ({ text, x, y, p, size, fill, color, pill }) => {
  if (p <= 0) return null;
  const s = Math.max(back(cl(p)), 0.001), w = advance(text, size) + (pill ? 68 : 60), h = pill ? 68 : 76;
  return (
    <g transform={`translate(${x} ${y + (1 - s) * 40}) scale(${s})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={pill ? h / 2 : 0} fill={fill} />
      <text x={0} y={size * 0.35} textAnchor="middle" fontFamily={GROTESK} fontWeight={700} fontSize={size} fill={color}>{text}</text>
    </g>
  );
};

/** A kit icon as the hero: it springs in on its word with a flat offset shadow, then stays alive underneath the moves. Only the hero may idle. */
const HeroIcon: React.FC<{ name: string; cx: number; cy: number; size: number; t: number; start: number; flipAt?: number; shadow?: string }> = ({ name, cx, cy, size, t, start, flipAt, shadow }) => {
  const enter = (t - (start - LEAD)) / 0.35, icon = ICONS[name];
  if (enter <= 0 || !icon) return null;
  const s = enter < 1 ? back(cl(enter)) : 1;
  const bob = Math.sin((t * 2 * Math.PI) / 2.4) * 14, breathe = 1 + Math.sin((t * 2 * Math.PI) / 2.0) * 0.02;
  const rot = -14 * (1 - eo(cl(enter))) + Math.sin((t * 2 * Math.PI) / 3.1) * 2.2;
  // A flip is a move: half a turn on a spring, landing on its word.
  const flip = flipAt != null ? 180 * Math.min(spring((t - (flipAt - LEAD)) / 0.45), 1.12) : 0;
  // Eyes shift from side to side and blink now and then, where the icon has eyes.
  const look = Math.sin((t * 2 * Math.PI) / 1.6), shifty = Math.sign(look) * Math.abs(look) ** 0.4 * 5, blink = t % 2.7 < 0.09 ? 0.08 : 1;
  const parts = icon.inner.match(/<g data-part="[^"]*">[\s\S]*?<\/g>/g) ?? [icon.inner];
  const k = size / 200;
  return (
    <g transform={`translate(${cx} ${cy + bob}) rotate(${rot + flip}) scale(${s * breathe * k}) translate(-100 -100)`}>
      <g transform="translate(5.5 6.5)" filter={`url(#flat-shadow${shadow === INK ? '-ink' : ''})`} dangerouslySetInnerHTML={{ __html: icon.inner }} />
      {parts.map((g, i) => /data-part="(eyes|pupils)"/.test(g)
        ? <g key={i} style={{ transformBox: 'fill-box', transformOrigin: 'center', transform: `translateX(${shifty}px) scaleY(${blink})` }} dangerouslySetInnerHTML={{ __html: g }} />
        : <g key={i} dangerouslySetInnerHTML={{ __html: g }} />)}
    </g>
  );
};

// ---------- the scene library: things that get built ----------
/** A suspension bridge that builds itself: the towers rise from their base, the deck runs out from the centre, the cables draw, then the suspenders. */
const Bridge: React.FC<{ p: number; ground: string; color?: string }> = ({ p, ground, color = OFF }) => {
  if (p <= 0) return null;
  const tw = eo(cl(p / 0.4)), deck = eo(cl((p - 0.2) / 0.4)), cab = eo(cl((p - 0.45) / 0.55));
  const base = 1180, top = 1180 - 420 * tw;
  const curve = (x0: number, y0: number, x1: number, y1: number, sag: number) => {
    const n = 40, pts = [`M${x0} ${y0}`];
    for (let i = 1; i <= Math.floor(n * cab); i++) { const u = i / n; pts.push(`L${x0 + (x1 - x0) * u} ${y0 + (y1 - y0) * u + sag * 4 * u * (1 - u)}`); }
    return <path d={pts.join('')} fill="none" stroke={color} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />;
  };
  return (
    <g>
      {[330, 750].map((x) => (
        <g key={x}>
          <rect x={x - 46} y={top} width={92} height={base - top} fill={color} />
          {tw > 0.6 ? [top + 70, top + 210].map((ay) => <path key={ay} d={`M${x - 18} ${ay + 90}L${x - 18} ${ay + 20}A18 18 0 0 1 ${x + 18} ${ay + 20}L${x + 18} ${ay + 90}Z`} fill={ground} />) : null}
        </g>
      ))}
      {deck > 0 ? <line x1={540 - 560 * deck} y1={1040} x2={540 + 560 * deck} y2={1040} stroke={color} strokeWidth={16} strokeLinecap="round" /> : null}
      {cab > 0 ? (
        <>
          {curve(330, 770, 750, 770, 240)}{curve(-40, 1040, 330, 770, 60)}{curve(750, 770, 1120, 1040, 60)}
          {Array.from({ length: 11 }, (_, i) => (i + 1) / 12).filter((u) => u < cab).map((u) => <line key={u} x1={330 + 420 * u} y1={770 + 240 * 4 * u * (1 - u)} x2={330 + 420 * u} y2={1040} stroke={color} strokeWidth={4} />)}
        </>
      ) : null}
    </g>
  );
};
const BUILDS: Record<string, React.FC<{ p: number; ground: string; color?: string }>> = { bridge: Bridge };

/** A pin dropping onto a place on a spring, from well above its mark. Once down it sends out rings for as long as the beat lasts. */
const Pin: React.FC<{ t: number; x: number; y: number; start: number; label: string }> = ({ t, x, y, start, label }) => {
  const lt = t - (start - LEAD);
  if (lt <= 0) return null;
  const p = spring(lt / 0.45), yy = y - (1 - Math.min(p, 1.2)) * 520, bob = lt > 0.5 ? Math.sin(t * 4 + x) * 6 : 0;
  const la = eo(cl((lt - 0.15) / 0.3)), w = advance(label, 46);
  return (
    <g>
      {lt > LEAD ? [0, 1].map((k) => { const ph = ((lt - LEAD) * 0.9 + k * 0.5) % 1; return <circle key={k} cx={x} cy={y + 6} r={30 + 110 * ph} fill="none" stroke={YEL} strokeOpacity={0.9 * (1 - ph)} strokeWidth={6} />; }) : null}
      <g transform={`translate(${x} ${yy + bob})`}>
        <path d="M0 0C-70 -90 -70 -190 0 -190C70 -190 70 -90 0 0Z" fill={RED} stroke={INK} strokeWidth={6} />
        <circle cx={0} cy={-125} r={24} fill={OFF} />
      </g>
      {la > 0 ? (
        <g opacity={la}>
          <rect x={x - w / 2 - 18} y={y + 26} width={w + 36} height={70} fill={OFF} />
          <text x={x} y={y + 78} textAnchor="middle" fontFamily={GROTESK} fontWeight={700} fontSize={46} fill={INK}>{label}</text>
        </g>
      ) : null}
    </g>
  );
};


/** A person, as the kit would draw one: a head and a body, flat. Feet at (x, y). A step makes it rise and fall as it walks. */
const Figure: React.FC<{ x: number; y: number; color: string; h?: number; step?: number }> = ({ x, y, color, h = 190, step = 0 }) => {
  const k = h / 190, up = Math.abs(Math.sin(step * Math.PI)) * 10 * k;
  return (
    <g transform={`translate(${x} ${y - up}) scale(${k})`}>
      <circle cx={0} cy={-156} r={34} fill={color} />
      <path d="M-44 0V-76A44 44 0 0 1 44 -76V0Z" fill={color} />
    </g>
  );
};

/** A sign or a tag: a paper board with a word on it, set at a slight angle, with a flat offset shadow. It springs on. */
const Sign: React.FC<{ text: string; x: number; y: number; t: number; start: number; size?: number; tilt?: number; shadow?: string; strikeAt?: number }> = ({ text, x, y, t, start, size = 120, tilt = -6, shadow = RED, strikeAt }) => {
  const lt = t - (start - LEAD);
  if (lt <= 0) return null;
  const p = spring(lt / 0.35), sc = 0.6 + 0.4 * Math.min(p, 1.15), w = advance(text, size) + size * 0.7, h = size * 1.35;
  const strike = strikeAt != null ? eo(prog(t, strikeAt - LEAD, 0.3)) : 0;
  return (
    <g transform={`translate(${x} ${y + (1 - Math.min(p, 1)) * 90}) rotate(${tilt}) scale(${sc})`}>
      <rect x={-w / 2 + 14} y={-h / 2 + 16} width={w} height={h} fill={shadow} />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={OFF} stroke={INK} strokeWidth={8} />
      <text x={0} y={size * 0.36} textAnchor="middle" fontFamily={GROTESK} fontWeight={700} fontSize={size} letterSpacing={-size * 0.02} fill={INK}>{text}</text>
      {strike > 0 ? <rect x={-w / 2 - 30} y={-13} width={(w + 60) * strike} height={26} fill={RED} transform="rotate(-4)" /> : null}
    </g>
  );
};

/** A stamp: it comes down from 140% to 100% with a small turn, outlined and hollow, and the camera takes the hit. */
const Stamp: React.FC<{ text: string; x: number; y: number; t: number; at: number; size?: number; color: string; tilt?: number; solid?: string }> = ({ text, x, y, t, at, size = 150, color, tilt = -8, solid }) => {
  const lt = t - (at - LEAD);
  if (lt <= 0) return null;
  const p = eo(cl(lt / LEAD)), sc = 1.4 - 0.4 * p + kick(t, at, 0.05), w = advance(text, size) + size * 0.6, h = size * 1.3;
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt + 6 * (1 - p)}) scale(${sc})`} opacity={cl(lt * 10)}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={solid ?? 'none'} stroke={color} strokeWidth={14} />
      <text x={0} y={size * 0.35} textAnchor="middle" fontFamily={GROTESK} fontWeight={700} fontSize={size} letterSpacing={-size * 0.02} fill={color}>{text}</text>
    </g>
  );
};

/** A toll gate, drawn big: a post at the right and a striped arm that drops across the whole frame on a spring. */
const Gate: React.FC<{ t: number; at: number; color: string }> = ({ t, at, color }) => {
  const lt = t - (at - LEAD), p = lt > 0 ? spring(lt / 0.45) : 0, up = Math.min(p, 1);
  return (
    <g>
      <line x1={-200} y1={1500} x2={1280} y2={1500} stroke={color} strokeWidth={14} />
      {lt > 0 ? (
        <>
          <rect x={880} y={1500 - 640 * up} width={70} height={640 * up} fill={color} />
          <g transform={`translate(915 ${880 - (1 - Math.min(p, 1.2)) * 700})`}>
            <rect x={-1100} y={-45} width={1100} height={90} fill={RED} stroke={INK} strokeWidth={8} />
            {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={-1010 + i * 190} y={-41} width={90} height={82} fill={OFF} />)}
          </g>
        </>
      ) : null}
    </g>
  );
};

/** A coin on its way somewhere: it travels on an arc and is gone when it lands. */
const Coin: React.FC<{ t: number; land: number; from: [number, number]; to: [number, number]; r?: number; rise?: number }> = ({ t, land, from, to, r = 75, rise = 260 }) => {
  const u = prog(t, land - 0.4, 0.4);
  if (u <= 0 || u >= 1) return null;
  const x = from[0] + (to[0] - from[0]) * u, y = from[1] + (to[1] - from[1]) * u * u - rise * 4 * u * (1 - u) * (1 - u);
  return <g transform={`translate(${x} ${y}) rotate(${u * 200})`}><circle r={r} fill={YEL} stroke={INK} strokeWidth={r * 0.2} /><circle r={r * 0.2} fill={RED} /></g>;
};
/** A coin at rest, popped into being. */
const CoinAt: React.FC<{ x: number; y: number; p: number; r?: number }> = ({ x, y, p, r = 75 }) => (p <= 0 ? null : <g transform={`translate(${x} ${y}) scale(${Math.max(back(cl(p)), 0.001)})`}><circle r={r} fill={YEL} stroke={INK} strokeWidth={r * 0.2} /><circle r={r * 0.2} fill={RED} /></g>);

/** A toll box, drawn big. It squashes and springs back each time a coin lands in it, and what it has taken stacks up on top. */
const Box: React.FC<{ t: number; x: number; top: number; w?: number; h?: number; color: string; ground: string; hits: number[]; stack?: boolean }> = ({ t, x, top, w = 400, h = 260, color, ground, hits, stack }) => {
  const squash = hits.reduce((s, at) => { const k = (t - at) / 0.22; return s + (k >= 0 && k < 3 ? 0.15 * Math.exp(-4 * k) * Math.cos(9 * k) : 0); }, 0);
  const taken = hits.filter((at) => t >= at).slice(0, 7);
  return (
    <g transform={`translate(${x} ${top + h}) scale(${1 + squash * 0.6} ${1 - squash}) translate(${-x} ${-(top + h)})`}>
      {stack ? taken.map((at, i) => { const p = Math.min(spring((t - at) / 0.3), 1.1); return <rect key={i} x={x + w / 2 - 150} y={top - 34 * (i + 1) * p} width={130} height={30} rx={15} fill={YEL} stroke={INK} strokeWidth={7} />; }) : null}
      <rect x={x - w / 2} y={top} width={w} height={h} fill={color} />
      <rect x={x - w * 0.26} y={top + 34} width={w * 0.52} height={20} rx={10} fill={ground} />
    </g>
  );
};

// ---------- beat types ----------
// Everything a viewer has to read sits inside Instagram's safe area: x 70 to 940, y 220 to 1480. Backdrops may run
// off the frame; nothing readable does. Two layouts, and nothing in between. Picture on top: the hero is centred near
// y = 620 and the type block starts at y = 1100. Type on top: the type block starts at y = 480 and the scene fills
// y = 600 to 1400. Hero type is 150 to 190 pixels. One caption line runs in a fixed band at the bottom of the safe
// area. The hero fills at least 70% of the width, and nothing a viewer has to read is under 90 pixels tall.
type BeatProps = { b: Timed; t: number; id: string };
type Layout = 'pic_top' | 'type_top';
const CX = 505, MAXW = 870, LEFT = 70;
const TYPE_Y: Record<Layout, number> = { pic_top: 1100, type_top: 505 };
const movesOf = (b: Timed, verb: string) => b.moves.map((m, i) => ({ ...m, at: b.at[i], len: b.len[i] })).filter((m) => m.verb === verb);
const span = (b: Timed) => Math.min(b.t1, b.t0 + 12) - b.t0;
const wideOf = (text: string, size: number) => advance(text, size) - size * 0.015 * text.length;

/** Breaks words into rows no wider than the safe area at a size. */
function rowsAt(words: { text: string }[], size: number, max: number, gap = 36): number[][] {
  const rows: number[][] = [[]];
  let used = 0;
  words.forEach((w, i) => {
    const ww = wideOf(w.text, size);
    if (rows[rows.length - 1].length && used + gap + ww > max) { rows.push([]); used = 0; }
    used += (rows[rows.length - 1].length ? gap : 0) + ww;
    rows[rows.length - 1].push(i);
  });
  return rows;
}
/** Sets typed words at the largest hero size that fits: on one line if that can be done at 150 or more, otherwise on as few as allowed. */
function setLines(words: { text: string }[], max = MAXW, from = 190, floor = 150, maxRows = 2): { size: number; rows: number[][] } {
  for (let size = from; size >= floor; size -= 4) if (rowsAt(words, size, max).length === 1) return { size, rows: [words.map((_, i) => i)] };
  for (let size = from; ; size -= 4) {
    const rows = rowsAt(words, size, max);
    if ((words.every((w) => advance(w.text, size) <= max) && rows.length <= maxRows) || size <= 96) return { size, rows };
  }
}

/** What every beat shares: its ground, its camera and the dot texture, then one optional back shape with a job, the scene, what is attached to it, and the headline. */
const Stage: React.FC<{ id: string; ground: string; cam: Cam; t: number; shift?: [number, number]; back?: React.ReactNode; scene?: React.ReactNode; front?: React.ReactNode; type?: React.ReactNode }> = ({ id, ground, cam, t, shift = [0, 0], back, scene, front, type }) => {
  const move = `translate(${shift[0]} ${shift[1]})`;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, background: ground }}>
      <g transform={layer(cam, 0.55)}><Dots id={`${id}-dots`} t={t} color={onto(ground)} alpha={0.1} drift={14} /></g>
      <g transform={layer(cam, 0.7)}><g transform={move}>{back}</g></g>
      <g transform={layer(cam, 0.85)}><g transform={move}>{scene}</g></g>
      {/* What is attached to the scene moves with it. The headline takes only a little of the camera, so it never crosses the margin. */}
      <g transform={layer(cam, 0.85)}><g transform={move}>{front}</g></g>
      <g transform={layer(cam, 0.25)}>{type}</g>
    </svg>
  );
};
type M = Move & { at: number; len: number };
const all = (b: Timed): M[] => b.moves.map((m, i) => ({ ...m, at: b.at[i], len: b.len[i] }));
/** The camera for a beat: a push in, a pull back to reveal, or a pan that follows. Kicks land on the given moments. */
function camOf(b: Timed, t: number, kicks: number[], amt = 0.018): Cam {
  const u = prog(t, b.t0, span(b)), k = kicks.reduce((s, at) => s + kick(t, at, amt), 0);
  if (b.camera === 'reveal') return { sc: 1.16 - 0.16 * eo(u) + k, x: 50 - 50 * eio(u), y: 30 - 30 * eo(u) };
  if (b.camera === 'follow') return { sc: 1.04 + k, x: 40 - 80 * eio(u), y: Math.sin(t * 0.9) * 8 };
  return { sc: 1 + 0.085 * eio(u) + k, x: Math.sin(t * 0.9) * 10, y: -24 * eio(u) };
}
/**
 * The type block. A beat's typed words are set in the layout's place, each typed to the voice. Words can come in sets:
 * when the next set's first word is due, the set before it leaves upward, so there is only ever one headline.
 */
function heroType(typed: M[], t: number, color: string, layout: Layout = 'pic_top', opts: { y0?: number; maxRows?: number; from?: number } = {}): React.ReactNode {
  if (!typed.length) return null;
  const sets: M[][] = [];
  typed.forEach((m) => { const k = m.set ?? 0; (sets[k] = sets[k] ?? []).push(m); });
  const live = sets.filter(Boolean);
  return live.map((group, g) => {
    const leaves = g + 1 < live.length ? live[g + 1][0].at - LEAD - 0.12 : Infinity, out = prog(t, leaves, 0.2);
    if (out >= 1 || t < group[0].at - LEAD - 0.6) return null;
    const set = setLines(group.map((m) => ({ text: m.text ?? '' })), MAXW, opts.from ?? 190, 150, opts.maxRows ?? 2), lineH = set.size * 0.99, y0 = opts.y0 ?? TYPE_Y[layout];
    return (
      <g key={g} transform={`translate(0 ${-140 * eo(out)})`} opacity={1 - out}>
        {set.rows.map((row, r) => { let x = LEFT; return row.map((i) => { const m = group[i], w = typeWord(`${g}-${r}-${i}`, m.text ?? '', x, y0 + r * lineH, t, m.at, m.len, set.size, color); x = w.next + 36; return w.el; }); })}
      </g>
    );
  });
}
/** Lines of water: the horizon a scene sits on. */
const Water: React.FC<{ t: number; ys: number[]; color: string; alpha: number }> = ({ t, ys, color, alpha }) => (
  <>{ys.map((yy, k) => {
    const pts: string[] = [];
    for (let x = -200; x <= 1300; x += 12) pts.push(`${x === -200 ? 'M' : 'L'}${x} ${yy + Math.sin(x / 70 + t * (2.2 + k * 0.4)) * 12}`);
    return <path key={k} d={pts.join('')} fill="none" stroke={color} strokeOpacity={alpha} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />;
  })}</>
);
/** The spotlight a single hero stands on. The one background shape with a job. */
const Spot: React.FC<{ t: number; from: number; r?: number; y?: number; ground: string }> = ({ t, from, r = 300, y = 620, ground }) => (
  <circle cx={CX} cy={y} r={r * eo(prog(t, from - 0.12, 0.45)) * (1 + 0.012 * Math.sin(t * 4))} fill={ground === OFF ? YEL : OFF} stroke={INK} strokeWidth={6} />
);

/**
 * An hourglass, built from its parts: two caps, the glass, the sand above, the stream and the pile below. At rest it
 * stands upright with sand running. A flip turns it over on a spring and the sand starts again from full.
 */
const Hourglass: React.FC<{ cx: number; cy: number; h?: number; t: number; start: number; flipAt?: number }> = ({ cx, cy, h = 440, t, start, flipAt }) => {
  const lt = t - (start - LEAD);
  if (lt <= 0) return null;
  const s = lt < 0.35 ? back(cl(lt / 0.35)) : 1, hw = h * 0.3, hh = h / 2 - 34;
  const flipping = flipAt != null && t >= flipAt - LEAD && t < flipAt + 0.3, flipped = flipAt != null && t >= flipAt + 0.3;
  // Before a flip the sand has nearly run out. After it, the glass is full again and pouring.
  const run = flipped ? cl(0.1 + (t - flipAt!) / 9, 0, 0.9) : flipAt != null ? 0.86 : cl(0.1 + lt / 9, 0, 0.9);
  const rot = flipping ? 180 * Math.min(spring((t - (flipAt! - LEAD)) / 0.4), 1.08) : Math.sin(t * 1.6) * 1.5;
  const wAt = (y: number) => 14 + (hw - 14) * (Math.abs(y) / hh);
  const top = -hh + 16 + (hh - 40) * run, pile = 24 + (hh - 70) * run;
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rot}) scale(${s})`}>
      <path d={`M${-hw} ${-hh}L${hw} ${-hh}L14 0L${hw} ${hh}L${-hw} ${hh}L-14 0Z`} fill={OFF} stroke={INK} strokeWidth={12} strokeLinejoin="round" />
      <path d={`M${-wAt(top) + 10} ${top}L${wAt(top) - 10} ${top}L8 -8L-8 -8Z`} fill={YEL} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      {!flipping ? <line x1={0} y1={-6} x2={0} y2={hh - 10} stroke={RED} strokeWidth={9} strokeDasharray="16 12" strokeDashoffset={-t * 90} /> : null}
      <path d={`M${-hw * 0.72} ${hh - 8}L${hw * 0.72} ${hh - 8}L0 ${hh - 8 - pile}Z`} fill={YEL} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <rect x={-hw - 28} y={-hh - 34} width={hw * 2 + 56} height={34} fill={INK} />
      <rect x={-hw - 28} y={hh} width={hw * 2 + 56} height={34} fill={INK} />
      <rect x={-hw - 28} y={-hh - 34} width={hw * 2 + 56} height={10} fill={RED} />
    </g>
  );
};

/**
 * Hook: the opening frame. It states the story's hook as one big sentence, typed to the voice, over a scene that
 * builds under it. Only words the narrator says, or the title. It never opens on black.
 */
const Hook: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? LIL, fg = onto(ground), ms = all(b);
  const typed = ms.filter((m) => m.verb === 'type'), build = ms.find((m) => m.verb === 'build');
  const cam = camOf(b, t, typed.map((m) => m.at), 0.01);
  const words = typed.map((m) => ({ text: m.text ?? '' }));
  let size = 150, rows = rowsAt(words, size, MAXW, 30);
  while ((rows.length > 4 || !words.every((w) => advance(w.text, size) <= MAXW)) && size > 90) { size -= 4; rows = rowsAt(words, size, MAXW, 30); }
  const Built = build ? BUILDS[build.object ?? ''] : undefined;
  return (
    <Stage id={id} ground={ground} cam={cam} t={t}
      back={Built ? <Water t={t} ys={[1392]} color={OFF} alpha={0.6} /> : null}
      scene={Built && build ? <g transform="translate(-35 160)"><Built p={prog(t, build.at - 0.2, 1.0)} ground={ground} color={fg} /></g> : null}
      type={rows.map((row, r) => { let x = LEFT; return row.map((i) => { const m = typed[i], w = typeWord(`${r}-${i}`, m.text ?? '', x, 480 + r * size, t, m.at, m.len, size, fg); x = w.next + 30; return w.el; }); })} />
  );
};

/**
 * Name reveal: a person is introduced. A spotlight opens, a chip names the role on its word, the hero icon springs in
 * on the name, and the name is typed huge to the voice with a kick a word. A red rule sweeps under it, then the
 * descriptor arrives with a highlighter on its key words.
 */
const NameReveal: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? YEL, fg = onto(ground);
  const chip = movesOf(b, 'pop_chip')[0], hero = movesOf(b, 'spring_in')[0], typed = movesOf(b, 'type');
  const support = movesOf(b, 'support')[0], hl = movesOf(b, 'highlight')[0];
  const a = prog(t, b.t0, span(b));
  const cam: Cam = { sc: 1 + 0.085 * eio(a) + typed.reduce((s, m) => s + kick(t, m.at), 0), x: Math.sin(t * 0.9) * 10, y: -24 * eio(a) };
  const set = setLines(typed.map((m) => ({ text: m.text ?? '' })), MAXW, 172, 150);
  const lineH = set.size * 0.99, y0 = 1060;
  const lastType = typed.length ? typed[typed.length - 1].at : b.t0;
  const rule = eo(prog(t, lastType + 0.35, 0.4)), ruleY = y0 + lineH * (set.rows.length - 1) + 34;
  const supY = ruleY + 82, supSize = 56;
  const ny = support ? prog(t, support.at - LEAD, 0.3) : 0, sweep = hl ? eo(prog(t, hl.at - LEAD, 0.3)) : 0;
  const supText = support?.text ?? '', hlX = LEFT + (supText ? advance(supText + ' ', supSize) : 0), hlW = advance(hl?.text ?? '', supSize);
  // The chip names the role, then gets out of the way as the name starts.
  const chipP = chip ? prog(t, chip.at - LEAD, 0.3) * (1 - prog(t, (typed[0]?.at ?? Infinity) - 0.1, 0.2)) : 0;
  return (
    <Stage id={id} ground={ground} cam={cam} t={t}
      back={<Spot t={t} from={b.t0} y={600} r={290} ground={ground} />}
      scene={hero ? <HeroIcon name={hero.object ?? ''} cx={CX} cy={608} size={540} t={t} start={hero.at} /> : null}
      front={chip ? <Chip text={chip.text ?? ''} x={CX} y={300} p={chipP} size={46} fill={INK} color={YEL} pill /> : null}
      type={<>
        {set.rows.map((row, r) => { let x = LEFT; return row.map((i) => { const m = typed[i], w = typeWord(`${r}-${i}`, m.text ?? '', x, y0 + r * lineH, t, m.at, m.len, set.size, fg); x = w.next + 36; return w.el; }); })}
        {rule > 0 ? <rect x={LEFT} y={ruleY} width={MAXW * rule} height={16} fill={RED} /> : null}
        {ny > 0 ? <text x={LEFT} y={supY + (1 - eo(ny)) * 40} fontFamily={GROTESK} fontWeight={700} fontSize={supSize} fill={fg} fillOpacity={ny}>{supText}</text> : null}
        {sweep > 0 ? (
          <>
            <rect x={hlX - 10} y={supY - 48} width={(hlW + 20) * sweep} height={68} fill={INK} />
            <clipPath id={`${id}-hl`}><rect x={hlX - 10} y={supY - 60} width={(hlW + 20) * sweep} height={96} /></clipPath>
            <text x={hlX} y={supY} clipPath={`url(#${id}-hl)`} fontFamily={GROTESK} fontWeight={700} fontSize={supSize} fill={YEL}>{hl?.text}</text>
          </>
        ) : null}
      </>} />
  );
};

/**
 * Place and route: a location is described. The scene is built on its word, edge to edge, the water under it wakes when
 * it is named, a pin drops on each place name, and a dashed route draws from one to the next and keeps marching.
 */
const PlaceRoute: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? BLUE, ms = all(b);
  const chip = movesOf(b, 'pop_chip')[0], typed = ms.filter((m) => m.verb === 'type'), build = movesOf(b, 'build')[0];
  const label = movesOf(b, 'label')[0], pins = movesOf(b, 'drop_pin');
  const cam = camOf(b, t, pins.map((m) => m.at), 0.012);
  const headAt = typed.length ? typed[0].at : b.t0;
  const wake = label ? eo(prog(t, label.at - LEAD, 0.4)) : 1;
  const Built = build ? BUILDS[build.object ?? ''] : undefined;
  const xs = pins.length > 1 ? pins.map((_, i) => 230 + (620 * i) / (pins.length - 1)) : [540];
  return (
    <Stage id={id} ground={ground} cam={cam} t={t} shift={[-35, -170]}
      scene={<>
        <Water t={t} ys={[1240, 1310, 1380]} color={OFF} alpha={0.35 + 0.65 * wake} />
        {label && wake > 0 ? <text x={540} y={1480 + (1 - wake) * 30} textAnchor="middle" fontFamily={GROTESK} fontWeight={700} fontSize={48} letterSpacing={4} fill={OFF} fillOpacity={wake}>{label.text}</text> : null}
        {Built && build ? <Built p={prog(t, build.at - LEAD, 1.1)} ground={ground} /> : null}
      </>}
      front={<>
        {chip && t < headAt + 0.1 ? <Chip text={chip.text ?? ''} x={540} y={600} p={prog(t, chip.at - LEAD, 0.3) * (1 - prog(t, headAt - LEAD - 0.15, 0.2))} size={46} fill={OFF} color={INK} /> : null}
        {pins.slice(1).map((m, i) => {
          const from = pins[i], rp = eo(prog(t, from.at + 0.1, Math.max(0.2, m.at - from.at)));
          if (rp <= 0) return null;
          const x0 = xs[i], x1 = xs[i + 1], n = 50, pts = [`M${x0} 1110`];
          for (let k = 1; k <= Math.floor(n * rp); k++) { const v = k / n; pts.push(`L${x0 + (x1 - x0) * v} ${1110 - 300 * 4 * v * (1 - v)}`); }
          return <path key={i} d={pts.join('')} fill="none" stroke={YEL} strokeWidth={8} strokeDasharray="26 18" strokeDashoffset={t * 60} />;
        })}
        {pins.map((m, i) => <Pin key={i} t={t} x={xs[i]} y={1130} start={m.at} label={m.text ?? ''} />)}
      </>}
      type={heroType(typed, t, YEL, 'type_top')} />
  );
};

/**
 * Object: a thing is the hero and something is done to it on a word. A toll gate drops across a road and a coin falls
 * into its box. A bridge is built edge to edge and people cross it. An hourglass stands on a spotlight and is flipped.
 */
const ObjectBeat: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? BLUE, fg = onto(ground), ms = all(b);
  const by = (verb: string, object?: string) => ms.find((m) => m.verb === verb && (object == null || m.object === object));
  const build = by('build'), hero = by('spring_in'), tag = by('tag'), gate = by('drop', 'gate'), coin = by('drop', 'coin'), walk = by('walk'), flip = by('flip');
  const typed = ms.filter((m) => m.verb === 'type');
  const layout: Layout = b.layout ?? (gate ? 'type_top' : 'pic_top');
  const cam = camOf(b, t, [tag, gate, coin, flip, ...typed].filter(Boolean).map((m) => m!.at));
  const Built = build ? BUILDS[build.object ?? ''] : undefined;
  const typeColor = ground === BLUE || ground === INK ? YEL : fg;
  // The toll gate: a road, a booth box at the left, the arm across. The coin is the focal point: it arcs in and sits in the slot.
  const road = 1250, arm = gate ? spring((t - (gate.at - LEAD)) / 0.45) : 0, up = Math.min(arm, 1);
  const landed = coin ? t >= coin.at : false, hit = coin ? kick(t, coin.at, 0.15, 0.22) : 0;
  return (
    <Stage id={id} ground={ground} cam={cam} t={t}
      back={<>
        {hero ? <Spot t={t} from={b.t0} ground={ground} /> : null}
        {Built && build ? <Water t={t} ys={[900, 965]} color={ground === INK || ground === BLUE ? OFF : INK} alpha={0.6 * eo(prog(t, build.at, 0.5))} /> : null}
      </>}
      scene={<>
        {Built && build ? <g transform="translate(-35 -330)"><Built p={prog(t, build.at - 0.2, 0.9)} ground={ground} color={fg} /></g> : null}
        {Built && walk ? [0, 1, 2, 3].map((i) => {
          const since = t - (walk.at - LEAD) - i * 0.18;
          if (since <= 0) return null;
          const x = ((t - b.t0) * 210 + i * 330) % 1320 - 130;
          return <g key={i} opacity={cl(since * 6)} stroke={ground} strokeWidth={10} paintOrder="stroke"><Figure x={x} y={704} color={fg} h={200} step={(t * 2 + i * 0.5)} /></g>;
        }) : null}
        {hero?.object === 'hourglass' ? <Hourglass cx={CX} cy={620} t={t} start={hero.at} flipAt={flip?.at} /> : hero ? <HeroIcon name={hero.object ?? ''} cx={CX} cy={628} size={560} t={t} start={hero.at} flipAt={flip?.at} shadow={ground === RED ? INK : RED} /> : null}
        {gate ? (
          <>
            <rect x={-200} y={road} width={1480} height={150} fill={INK} />
            <line x1={-200} y1={road + 75} x2={1280} y2={road + 75} stroke={OFF} strokeWidth={10} strokeDasharray="70 50" strokeDashoffset={-t * 20} />
            {coin && t > coin.at - 0.4 ? (landed
              ? <g transform={`translate(250 ${916 + Math.sin(t * 3) * 6})`}><circle r={108} fill={YEL} stroke={INK} strokeWidth={20} /><circle r={24} fill={RED} /></g>
              : <Coin t={t} land={coin.at} from={[640, 520]} to={[250, 916]} r={108} rise={220} />) : null}
            <g transform={`translate(250 ${road}) scale(${1 + hit * 0.6} ${1 - hit}) translate(-250 ${-road})`}>
              <rect x={85} y={930} width={330} height={320} fill={OFF} stroke={INK} strokeWidth={10} />
              <rect x={150} y={930} width={200} height={26} fill={INK} />
            </g>
            <rect x={880} y={road - 150 * up} width={64} height={150 * up} fill={OFF} stroke={INK} strokeWidth={8} />
            <g transform={`translate(912 ${road - 110 - (1 - Math.min(arm, 1.2)) * 800})`}>
              <rect x={-1150} y={-38} width={1150} height={76} fill={RED} stroke={INK} strokeWidth={8} />
              {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={-1060 + i * 190} y={-34} width={90} height={68} fill={OFF} />)}
            </g>
          </>
        ) : null}
      </>}
      front={tag ? <Sign text={tag.text ?? ''} x={735} y={350} t={t} start={tag.at} size={100} tilt={7} shadow={RED} /> : null}
      type={heroType(typed, t, typeColor, layout)} />
  );
};

/**
 * People: a group is the hero. They walk in and stand, big. A sign can go up over them and be knocked down, a label
 * can pop above them and leave, and a verdict can be stamped right across them, which they take like a hit.
 */
const People: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? RED, fg = onto(ground), ms = all(b);
  const tag = ms.find((m) => m.verb === 'tag'), knock = ms.find((m) => m.verb === 'knock'), chip = ms.find((m) => m.verb === 'pop_chip'), stamp = ms.find((m) => m.verb === 'stamp');
  const typed = ms.filter((m) => m.verb === 'type');
  const big = typed.length === 0, G = big ? 1130 : 870, hs = big ? [540, 620, 540] : [350, 400, 350], gapX = big ? 285 : 250;
  const cam = camOf(b, t, [tag, knock, stamp, ...typed].filter(Boolean).map((m) => m!.at), 0.02);
  const came = eo(prog(t, b.t0 - 0.2, 0.55)), hitX = stamp ? kick(t, stamp.at, 16, 0.2) : 0, duck = stamp ? Math.max(0, kick(t, stamp.at, 0.08, 0.25)) : 0;
  const fall = knock ? eo(prog(t, knock.at - LEAD, 0.45)) : 0, signY = G - hs[1] - 84;
  const gone = stamp ? prog(t, stamp.at - LEAD - 0.2, 0.2) : 0;
  return (
    <Stage id={id} ground={ground} cam={cam} t={t}
      scene={<>
        <line x1={-200} y1={G + 8} x2={1280} y2={G + 8} stroke={fg} strokeWidth={14} />
        <g transform={`translate(${-900 * (1 - came) + hitX} 0) translate(0 ${G}) scale(1 ${1 - duck}) translate(0 ${-G})`}>
          {[0, 2, 1].map((i) => <Figure key={i} x={CX + (i - 1) * gapX} y={G} color={fg} h={hs[i]} step={(1 - came) * 5 + i * 0.4} />)}
        </g>
      </>}
      front={<>
        {tag && fall < 1 ? <g transform={`translate(0 ${700 * fall}) rotate(${75 * fall} ${CX} ${signY})`} opacity={1 - fall * fall}><Sign text={tag.text ?? ''} x={CX} y={signY} t={t} start={tag.at} size={big ? 120 : 92} tilt={-6} shadow={INK} /></g> : null}
        {chip ? <Chip text={chip.text ?? ''} x={CX} y={signY} p={prog(t, chip.at - LEAD, 0.3) * (1 - gone)} size={big ? 72 : 48} fill={OFF} color={INK} /> : null}
        {stamp ? <Stamp text={stamp.text ?? ''} x={CX} y={G - hs[1] * 0.42} t={t} at={stamp.at} color={ground === RED || ground === BLUE || ground === INK ? YEL : RED} size={big ? 210 : 170} tilt={-9} solid={ground} /> : null}
      </>}
      type={heroType(typed, t, fg, 'pic_top')} />
  );
};

/**
 * Versus: two sides on one line. One side is there from the first frame. The other slams in on its word and shoves
 * them back. Each side's label sits under it, and the headline says what happened.
 */
const Versus: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? BLUE, fg = onto(ground), ms = all(b);
  const sides = ms.filter((m) => m.verb === 'slam'), push = ms.find((m) => m.verb === 'push'), chip = ms.find((m) => m.verb === 'pop_chip'), typed = ms.filter((m) => m.verb === 'type');
  const [L, R] = sides, G = 815;
  const pushed = push ? Math.min(spring((t - (push.at - LEAD)) / 0.4), 1.15) : 0;
  const cam = camOf(b, t, [R, push].filter(Boolean).map((m) => m!.at), 0.026);
  const rIn = R ? Math.min(spring((t - (R.at - LEAD)) / 0.35), 1.12) : 0;
  return (
    <Stage id={id} ground={ground} cam={cam} t={t}
      scene={<>
        <line x1={-200} y1={G + 8} x2={1280} y2={G + 8} stroke={fg} strokeWidth={14} />
        {L ? (
          <g transform={`translate(${-10 * pushed} 0) rotate(${-6 * Math.min(pushed, 1)} 290 ${G})`}>
            <Figure x={200} y={G} color={fg} h={380} />
            <Figure x={390} y={G} color={fg} h={330} />
          </g>
        ) : null}
        {R ? <g transform={`translate(${(1 - rIn) * 800 - 40 * pushed} 0)`}><HeroIcon name={R.object ?? ''} cx={735} cy={560} size={460} t={t} start={R.at - 1} shadow={INK} /></g> : null}
      </>}
      front={<>
        {R?.text ? <Chip text={R.text} x={735} y={G + 62} p={prog(t, R.at, 0.3)} size={46} fill={INK} color={YEL} pill /> : null}
        {chip ? <Chip text={chip.text ?? ''} x={305} y={G + 62} p={prog(t, chip.at - LEAD, 0.3)} size={44} fill={OFF} color={INK} pill /> : null}
      </>}
      type={heroType(typed, t, ground === BLUE || ground === INK ? YEL : fg, 'pic_top')} />
  );
};

/** Verdict: a thing is judged. A sign goes up, huge, as the hero. A stamp slams down under it as the type block, and the sign can be struck out. */
const Verdict: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? RED, fg = onto(ground), ms = all(b);
  const typed = ms.filter((m) => m.verb === 'type');
  const stamp = ms.find((m) => m.verb === 'stamp'), sign = ms.find((m) => m.verb === 'sign'), strike = ms.find((m) => m.verb === 'strike');
  const cam = camOf(b, t, [...typed, stamp, strike].filter(Boolean).map((m) => m!.at));
  const accent = ground === RED || ground === YEL ? INK : RED;
  return (
    <Stage id={id} ground={ground} cam={cam} t={t}
      scene={sign ? <Sign text={sign.text ?? ''} x={CX} y={620} t={t} start={sign.at} size={250} tilt={-5} shadow={accent} strikeAt={strike?.at} /> : null}
      front={stamp ? <Stamp text={stamp.text ?? ''} x={CX} y={1190} t={t} at={stamp.at} color={accent} size={150} tilt={-5} /> : null}
      type={heroType(typed, t, fg, 'pic_top')} />
  );
};

/**
 * Count: something adds up. One person arrives with a coin over their head and it goes onto a pile in the middle.
 * Then people cross, well apart, each carrying a coin that joins the pile as they pass. The headline changes as the
 * voice moves on. No number is shown unless the script says one.
 */
const Count: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? LIL, fg = onto(ground), ms = all(b);
  const show = ms.find((m) => m.verb === 'show'), think = ms.find((m) => m.verb === 'think'), drop = ms.find((m) => m.verb === 'drop');
  const walk = ms.find((m) => m.verb === 'walk'), add = ms.find((m) => m.verb === 'add'), typed = ms.filter((m) => m.verb === 'type');
  const road = 1330, speed = 440, every = 0.75, toss = 200, hF = 400, over = road - hF - 92;
  const starts = walk ? Array.from({ length: 6 }, (_, i) => walk.at - LEAD + i * every) : [];
  const lands = starts.map((s) => s + (toss + 160) / speed + 0.4);
  const hits = [...(drop ? [drop.at] : []), ...lands.filter(() => Boolean(add))];
  const taken = hits.filter((h) => t >= h);
  const cam = camOf(b, t, [...typed.map((m) => m.at), ...taken.slice(-1)], 0.012);
  // The first person walks in and stops, then walks on when the crowd starts.
  const stopX = 230, came = show ? eo(prog(t, b.t0 - 0.1, show.at - b.t0 + 0.3)) : 0, onward = walk ? Math.max(0, t - (walk.at - LEAD)) * speed : 0;
  const firstX = -200 + (stopX + 200) * came + onward;
  return (
    <Stage id={id} ground={ground} cam={cam} t={t}
      scene={<>
        <line x1={-200} y1={road + 8} x2={1280} y2={road + 8} stroke={fg} strokeWidth={14} />
        {show && firstX < 1260 ? <Figure x={firstX} y={road} color={fg} h={hF} step={came * 4 + onward / 200} /> : null}
        {think && (!drop || t < drop.at - 0.4) ? <CoinAt x={stopX} y={over} p={prog(t, think.at - LEAD, 0.3)} r={70} /> : null}
        {drop ? <Coin t={t} land={drop.at} from={[stopX, over]} to={[CX, road - 40]} r={70} rise={150} /> : null}
        {starts.map((s, i) => {
          const x = -160 + (t - s) * speed;
          if (t < s || x > 1260) return null;
          return <g key={i}><Figure x={x} y={road} color={fg} h={hF - 10} step={(t - s) * 2} />{x < toss ? <g transform={`translate(${x} ${over + Math.abs(Math.sin((t - s) * 2 * Math.PI)) * -8})`}><circle r={70} fill={YEL} stroke={INK} strokeWidth={14} /><circle r={14} fill={RED} /></g> : null}</g>;
        })}
        {lands.map((c, i) => <Coin key={`c${i}`} t={t} land={c} from={[toss, over]} to={[CX, road - 40 - Math.floor(taken.length / 3) * 44]} r={70} rise={150} />)}
        {taken.map((at, i) => { const p = Math.min(spring((t - at) / 0.3), 1.1), col = i % 3, row = Math.floor(i / 3); return <rect key={`p${i}`} x={CX - 264 + col * 178} y={road - 2 - 46 * (row + 1) * p} width={172} height={42} rx={21} fill={YEL} stroke={INK} strokeWidth={9} />; })}
      </>}
      type={heroType(typed, t, fg, 'type_top')} />
  );
};

/** Unknown: something the account does not say. A row of people stands there, big, and on each word one of them turns into a question mark. */
const Unknown: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? INK, fg = onto(ground), ms = all(b);
  const turns = ms.filter((m) => m.verb === 'turn'), typed = ms.filter((m) => m.verb === 'type');
  const n = Math.max(3, turns.length), xs = Array.from({ length: n }, (_, i) => CX + (i - (n - 1) / 2) * (560 / (n - 1))), G = 870;
  const cam = camOf(b, t, turns.map((m) => m.at));
  return (
    <Stage id={id} ground={ground} cam={cam} t={t}
      scene={<>
        <line x1={-200} y1={G + 8} x2={1280} y2={G + 8} stroke={fg} strokeWidth={14} />
        {xs.map((x, i) => {
          const inAt = b.t0 - 0.2 + i * 0.07, p = spring((t - inAt) / 0.35);
          if (t < inAt) return null;
          const turn = turns[i], f = turn ? prog(t, turn.at - LEAD, LEAD + 0.12) : 0, sx = Math.abs(Math.cos(f * Math.PI));
          return (
            <g key={i} transform={`translate(${x} ${G + (1 - Math.min(p, 1.1)) * 160}) scale(${Math.max(sx, 0.02)} 1)`}>
              {f < 0.5 ? <Figure x={0} y={0} color={fg} h={410} /> : <text x={0} y={-36} textAnchor="middle" fontFamily={GROTESK} fontWeight={700} fontSize={440 * (1 + kick(t, turn!.at, 0.12))} fill={YEL}>?</text>}
            </g>
          );
        })}
      </>}
      type={heroType(typed, t, fg, 'pic_top')} />
  );
};

/** Question: the cliffhanger. Things from earlier beats fly in on arcs, then the question mark slams down where they met and they are gone into it. */
const Question: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? RED, fg = onto(ground), ms = all(b);
  const flies = ms.filter((m) => m.verb === 'fly'), slam = ms.find((m) => m.verb === 'slam'), typed = ms.filter((m) => m.verb === 'type');
  const cy = 560, spots = [[270, 430], [740, 420], [505, 770], [505, 330]], from = [[-700, 500], [800, -400], [0, 1300], [0, -900]];
  const cam = camOf(b, t, [slam, ...typed].filter(Boolean).map((m) => m!.at), 0.03);
  const down = slam ? eo(cl((t - (slam.at - LEAD)) / LEAD)) : 0, gone = slam ? prog(t, slam.at - LEAD, LEAD) : 0;
  return (
    <Stage id={id} ground={ground} cam={cam} t={t}
      back={<Spot t={t} from={b.t0} r={250} y={cy} ground={ground} />}
      scene={<>
        {flies.map((m, i) => {
          const lt = t - (m.at - LEAD), icon = ICONS[m.object ?? ''];
          if (lt <= 0 || !icon || gone >= 1) return null;
          const p = Math.min(spring(lt / 0.4), 1.12), [x, y] = spots[i % 4], [fx, fy] = from[i % 4], sz = 300 * (1 - gone), arc = Math.sin(Math.min(p, 1) * Math.PI) * 160;
          return <g key={i} transform={`translate(${x + fx * (1 - p)} ${y + fy * (1 - p) - arc}) rotate(${(1 - p) * 60 + Math.sin(t * 2 + i) * 3}) scale(${sz / 200}) translate(-100 -100)`} dangerouslySetInnerHTML={{ __html: icon.inner }} />;
        })}
        {/* The mark itself is the typeface's own, so it is always well formed. */}
        {slam && t > slam.at - LEAD ? (
          <g transform={`translate(${CX} ${cy}) rotate(${-10 * (1 - down) + Math.sin(t * 1.8) * 1.5}) scale(${1.4 - 0.4 * down + kick(t, slam.at, 0.06)})`}>
            <text x={8} y={176} textAnchor="middle" fontFamily={GROTESK} fontWeight={700} fontSize={480} fill={RED}>?</text>
            <text x={0} y={168} textAnchor="middle" fontFamily={GROTESK} fontWeight={700} fontSize={480} fill={INK}>?</text>
          </g>
        ) : null}
      </>}
      type={heroType(typed, t, fg, 'pic_top', { y0: 960, maxRows: 3 })} />
  );
};

/** The beat types, each built by hand to the reference's standard. The director may only ask for these. */
export const BEAT_TYPES: Record<string, { el: React.FC<BeatProps>; verbs: string[] }> = {
  hook: { el: Hook, verbs: ['build', 'type'] },
  name_reveal: { el: NameReveal, verbs: ['pop_chip', 'spring_in', 'type', 'support', 'highlight'] },
  place_route: { el: PlaceRoute, verbs: ['pop_chip', 'type', 'build', 'label', 'drop_pin'] },
  object: { el: ObjectBeat, verbs: ['build', 'spring_in', 'tag', 'drop', 'walk', 'flip', 'type'] },
  people: { el: People, verbs: ['show', 'tag', 'knock', 'pop_chip', 'stamp', 'type'] },
  verdict: { el: Verdict, verbs: ['type', 'stamp', 'sign', 'strike'] },
  versus: { el: Versus, verbs: ['slam', 'push', 'pop_chip', 'type'] },
  count: { el: Count, verbs: ['show', 'think', 'drop', 'walk', 'add', 'type'] },
  unknown: { el: Unknown, verbs: ['show', 'turn', 'type'] },
  question: { el: Question, verbs: ['fly', 'slam', 'type'] },
};

/**
 * How the narration is cut into caption lines. A line never runs past the end of a sentence. Each sentence is split
 * into even lines of three to six words, and a break moves by a word to land on a pause when one is that close.
 */
function phrasesOf(words: Word[], size: number): Word[][] {
  const fits = (ws: Word[]) => advance(ws.map((w) => w.text).join(' '), size) <= MAXW - 40;
  const sentences: Word[][] = [[]];
  words.forEach((w, i) => { sentences[sentences.length - 1].push(w); if (/[.?!]["\u201d]?$/.test(w.text) && i + 1 < words.length) sentences.push([]); });
  const out: Word[][] = [];
  for (const sentence of sentences) {
    const n = sentence.length;
    for (let rows = Math.max(1, Math.ceil(n / 6)); ; rows++) {
      const base = Math.floor(n / rows), extra = n % rows, cuts: number[] = [];
      let at = 0;
      for (let r = 0; r < rows - 1; r++) { at += base + (r < extra ? 1 : 0); cuts.push(at); }
      // A break one word from a pause moves onto it, as long as no line drops under three words.
      const pauseAfter = (i: number) => i > 0 && i < n && (/[,;:]$/.test(sentence[i - 1].text) || sentence[i].start - sentence[i - 1].end > 280);
      for (let c = 0; c < cuts.length; c++) for (const d of [-1, 1]) {
        const moved = cuts[c] + d, lo = c ? cuts[c - 1] : 0, hi = c + 1 < cuts.length ? cuts[c + 1] : n;
        if (!pauseAfter(cuts[c]) && pauseAfter(moved) && moved - lo >= 3 && hi - moved >= 3 && hi - moved <= 6 && moved - lo <= 6) { cuts[c] = moved; break; }
      }
      const cut = [0, ...cuts, n].slice(0, -1).map((from, r) => sentence.slice(from, [...cuts, n][r]));
      if (cut.every(fits) || base <= 1) { out.push(...cut.filter((r) => r.length)); break; }
    }
  }
  return out;
}
let captionFor: Word[] | null = null, captionRows: Word[][] = [];

/**
 * What sits outside the camera and never moves: the progress bar at the top, just under Instagram's header, the
 * wordmark, and one caption line for people watching without sound. The caption shows only the phrase being spoken,
 * with the current word picked out, in a fixed band at the bottom of the safe area.
 */
const Hud: React.FC<{ color: string; ground: string; progress: number; t: number; words: Word[] }> = ({ color, ground, progress, t, words }) => {
  const size = 46;
  if (captionFor !== words) { captionFor = words; captionRows = phrasesOf(words, size); }
  const ms = t * 1000;
  let row: Word[] | null = null;
  for (let i = 0; i < captionRows.length; i++) { const next = captionRows[i + 1]; if (ms >= captionRows[i][0].start - 120 && (!next || ms < next[0].start - 120)) row = captionRows[i]; }
  const space = advance(' ', size);
  let x = row ? CX - advance(row.map((w) => w.text).join(' '), size) / 2 : 0;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
      <rect x={LEFT} y={228} width={MAXW} height={8} fill={color} fillOpacity={0.25} />
      <rect x={LEFT} y={228} width={(MAXW * progress) / 100} height={8} fill={color} />
      <text x={LEFT} y={298} fontFamily={GROTESK} fontWeight={700} fontSize={44} fill={color}>pliny<tspan fill={ground === RED ? OFF : RED}>.</tspan></text>
      {row ? row.map((w, i) => {
        const here = x, wide = advance(w.text, size), now = ms >= w.start && (i + 1 >= row!.length || ms < row![i + 1].start);
        x += wide + space;
        return (
          <g key={`${w.start}`}>
            {now ? <rect x={here - 10} y={1458 - 44} width={wide + 20} height={60} rx={8} fill={color} /> : null}
            <text x={here} y={1458} fontFamily={GROTESK} fontWeight={700} fontSize={size} fill={now ? ground : color} fillOpacity={now || ms >= w.start ? 1 : 0.55}>{w.text}</text>
          </g>
        );
      }) : null}
    </svg>
  );
};

/** The beats, cut together by whip pan. `t` is the voice's clock in seconds. */
export const Directed: React.FC<{ beats: Timed[]; words: Word[]; t: number; progress: number; before?: React.ReactNode }> = ({ beats, words, t, progress, before }) => {
  // A whip straddles the first word of the new beat's sentence: it starts a little before it and is over just after.
  const whipOf = (b: Timed) => [b.t0 - 0.16, b.t0 + 0.1] as const;
  let at = 0;
  beats.forEach((b, i) => { if (i > 0 && t >= whipOf(b)[0]) at = i; });
  const b = beats[at], [w0, w1] = whipOf(b);
  // Before the first beat there is the title card. It leaves the same way every beat does.
  if (at === 0 && t < w0) return <>{before}</>;
  const whipping = t < w1;
  const u = whipping ? (t - w0) / (w1 - w0) : 1, e = eio(cl(u));
  // Motion blur along the travel, widest mid-whip. A 260 pixel box is about a 75 pixel Gaussian.
  const blur = whipping ? 75 * Math.sin(Math.PI * cl(u)) : 0;
  const scene = (beat: Timed, i: number) => { const El = BEAT_TYPES[beat.type]?.el; return El ? <El b={beat} t={t} id={`b${i}`} /> : null; };
  const ground = GROUNDS[b.background] ?? INK;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: ground }}>
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <filter id="whip" x="-40%" width="180%"><feGaussianBlur stdDeviation={`${blur} 0`} /></filter>
        {/* A flat shadow: the shape itself, in one colour. Never a blur. */}
        <filter id="flat-shadow"><feFlood floodColor={RED} /><feComposite in2="SourceAlpha" operator="in" /></filter>
        <filter id="flat-shadow-ink"><feFlood floodColor={INK} /><feComposite in2="SourceAlpha" operator="in" /></filter>
      </svg>
      <div style={{ position: 'absolute', inset: 0, filter: blur > 1 ? 'url(#whip)' : undefined }}>
        {whipping ? <div style={{ position: 'absolute', inset: 0, transform: `translateX(${-W * e}px)` }}>{at > 0 ? scene(beats[at - 1], at - 1) : before}</div> : null}
        <div style={{ position: 'absolute', inset: 0, transform: whipping ? `translateX(${W * (1 - e)}px)` : undefined }}>{scene(b, at)}</div>
      </div>
      {whipping && at === 0 ? null : (() => { const under = whipping && e < 0.5 ? GROUNDS[beats[at - 1].background] ?? INK : ground; return <Hud color={onto(under)} ground={under} progress={progress} t={t} words={words} />; })()}
    </div>
  );
};
