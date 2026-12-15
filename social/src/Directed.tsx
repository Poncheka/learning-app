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

export type Move = { verb: string; trigger: string; text?: string; object?: string };
export type Beat = { type: string; start_word: string; background: string; camera?: 'push' | 'follow' | 'reveal'; moves: Move[] };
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
const Stamp: React.FC<{ text: string; x: number; y: number; t: number; at: number; size?: number; color: string; tilt?: number }> = ({ text, x, y, t, at, size = 150, color, tilt = -8 }) => {
  const lt = t - (at - LEAD);
  if (lt <= 0) return null;
  const p = eo(cl(lt / LEAD)), sc = 1.4 - 0.4 * p + kick(t, at, 0.05), w = advance(text, size) + size * 0.6, h = size * 1.3;
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt + 6 * (1 - p)}) scale(${sc})`} opacity={cl(lt * 10)}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="none" stroke={color} strokeWidth={14} />
      <text x={0} y={size * 0.35} textAnchor="middle" fontFamily={GROTESK} fontWeight={700} fontSize={size} letterSpacing={-size * 0.02} fill={color}>{text}</text>
    </g>
  );
};

/** A toll gate: a road, a post, and a striped arm that drops across the road on a spring. */
const Gate: React.FC<{ t: number; at: number; color: string; liftAt?: number }> = ({ t, at, color, liftAt }) => {
  const lt = t - (at - LEAD), p = lt > 0 ? spring(lt / 0.45) : 0;
  const lift = liftAt != null ? Math.min(spring((t - (liftAt - LEAD)) / 0.35), 1.1) : 0;
  return (
    <g>
      <line x1={-200} y1={1100} x2={1280} y2={1100} stroke={color} strokeWidth={10} />
      {lt > 0 ? (
        <>
          <rect x={836} y={1100 - 280 * Math.min(p, 1)} width={44} height={280 * Math.min(p, 1)} fill={color} />
          <g transform={`translate(858 ${930 - (1 - Math.min(p, 1.2)) * 520}) rotate(${-70 * lift})`}>
            <rect x={-700} y={-24} width={700} height={48} fill={RED} />
            {[0, 1, 2, 3].map((i) => <rect key={i} x={-640 + i * 170} y={-24} width={70} height={48} fill={OFF} />)}
          </g>
        </>
      ) : null}
    </g>
  );
};

/** A coin falling into a box, with the hit it makes on landing. */
const CoinBox: React.FC<{ t: number; at: number; x: number; color: string; ground: string }> = ({ t, at, x, color, ground }) => {
  const lt = t - (at - LEAD);
  const fall = lt > 0 ? cl(lt / LEAD) : 0, y = 940 - (1 - eo(fall)) * 560 + (lt > LEAD ? Math.min((lt - LEAD) * 700, 130) : 0);
  return (
    <g>
      {lt > 0 && y < 1060 ? <g transform={`translate(${x} ${y})`}><circle r={50} fill={YEL} stroke={INK} strokeWidth={12} /><circle r={12} fill={RED} /></g> : null}
      <rect x={x - 110} y={980 - kick(t, at, 14, 0.2)} width={220} height={120} fill={color} />
      <rect x={x - 62} y={980 - kick(t, at, 14, 0.2)} width={124} height={14} fill={ground} />
    </g>
  );
};

// ---------- beat types ----------
type BeatProps = { b: Timed; t: number; id: string };
const movesOf = (b: Timed, verb: string) => b.moves.map((m, i) => ({ ...m, at: b.at[i], len: b.len[i] })).filter((m) => m.verb === verb);
const span = (b: Timed) => Math.min(b.t1, b.t0 + 12) - b.t0;

/** Sets typed words on lines no wider than the frame's margins allow, at the largest hero size that fits. */
function setLines(words: { text: string }[], max: number, from: number, floor: number, gap = 36): { size: number; rows: number[][] } {
  for (let size = from; ; size -= 6) {
    const rows: number[][] = [[]];
    let used = 0;
    words.forEach((w, i) => {
      const wide = advance(w.text, size) - size * 0.015 * w.text.length;
      if (rows[rows.length - 1].length && used + gap + wide > max) { rows.push([]); used = 0; }
      used += (rows[rows.length - 1].length ? gap : 0) + wide;
      rows[rows.length - 1].push(i);
    });
    const fits = words.every((w) => advance(w.text, size) <= max);
    if ((fits && rows.length <= 2) || size <= floor) return { size, rows };
  }
}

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
  const cam: Cam = { sc: 1 + 0.085 * eio(a) + typed.reduce((s, m) => s + kick(t, m.at), 0), x: Math.sin(t * 0.9) * 10, y: -30 * eio(a) };
  const sp = eo(prog(t, b.t0, 0.6)) * (1 + 0.04 * Math.sin(t * 5));
  const set = setLines(typed.map((m) => ({ text: m.text ?? '' })), 940, 172, 120);
  const lineH = set.size * 0.99, y0 = 1270;
  const lastType = typed.length ? typed[typed.length - 1].at : b.t0;
  const rule = eo(prog(t, lastType + 0.35, 0.4)), ruleY = y0 + lineH * (set.rows.length - 1) + 40;
  const supY = ruleY + 130;
  const ny = support ? prog(t, support.at - LEAD, 0.3) : 0, sweep = hl ? eo(prog(t, hl.at - LEAD, 0.3)) : 0;
  const supText = support?.text ?? '', hlX = 70 + (supText ? advance(supText + ' ', 64) : 0), hlW = advance(hl?.text ?? '', 64);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, background: ground }}>
      <g transform={layer(cam, 0.3)}>
        <circle cx={880 + Math.sin(t * 0.5) * 30} cy={340 + Math.sin(t * 0.35) * 20} r={360} fill={ground === OFF ? LIL : OFF} />
        <circle cx={880 + Math.sin(t * 0.5) * 30} cy={340 + Math.sin(t * 0.35) * 20} r={260} fill="none" stroke={INK} strokeWidth={5} />
      </g>
      <g transform={layer(cam, 0.55)}><Dots id={`${id}-dots`} t={t} color={INK} alpha={0.1} drift={14} /></g>
      <g transform={layer(cam, 0.85)}>
        <circle cx={540} cy={690} r={340 * sp} fill={ground === OFF ? YEL : OFF} stroke={INK} strokeWidth={6} />
        {chip ? <Chip text={chip.text ?? ''} x={540} y={290} p={prog(t, chip.at - LEAD, 0.3)} size={40} fill={INK} color={YEL} pill /> : null}
        {hero ? <HeroIcon name={hero.object ?? ''} cx={540} cy={700} size={640} t={t} start={hero.at} /> : null}
      </g>
      <g transform={layer(cam, 1)}>
        {set.rows.map((row, r) => { let x = 70; return row.map((i) => { const m = typed[i], w = typeWord(`${r}-${i}`, m.text ?? '', x, y0 + r * lineH, t, m.at, m.len, set.size, fg); x = w.next + 36; return w.el; }); })}
        {rule > 0 ? <rect x={70} y={ruleY} width={900 * rule} height={18} fill={RED} /> : null}
        {ny > 0 ? <text x={70} y={supY + (1 - eo(ny)) * 40} fontFamily={GROTESK} fontWeight={700} fontSize={64} fill={fg} fillOpacity={ny}>{supText}</text> : null}
        {sweep > 0 ? (
          <>
            <rect x={hlX - 12} y={supY - 54} width={(hlW + 24) * sweep} height={78} fill={INK} />
            <clipPath id={`${id}-hl`}><rect x={hlX - 12} y={supY - 70} width={(hlW + 24) * sweep} height={110} /></clipPath>
            <text x={hlX} y={supY} clipPath={`url(#${id}-hl)`} fontFamily={GROTESK} fontWeight={700} fontSize={64} fill={YEL}>{hl?.text}</text>
          </>
        ) : null}
      </g>
    </svg>
  );
};

/**
 * Place and route: a location is described. The scene is built on its word, the water under it wakes when it is named,
 * a pin drops on each place name, and a dashed route draws from one to the next and keeps marching. The camera starts
 * tight and pulls back to reveal the scene as it builds.
 */
const PlaceRoute: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? BLUE;
  const chip = movesOf(b, 'pop_chip')[0], typed = movesOf(b, 'type'), build = movesOf(b, 'build')[0];
  const label = movesOf(b, 'label')[0], pins = movesOf(b, 'drop_pin');
  const u = prog(t, b.t0, span(b));
  const cam: Cam = { sc: 1.22 - 0.22 * eo(u) + pins.reduce((s, m) => s + kick(t, m.at, 0.012), 0), x: 70 - 70 * eio(u), y: 40 - 40 * eo(u) };
  const headAt = typed.length ? typed[0].at : b.t0;
  const wake = label ? eo(prog(t, label.at - LEAD, 0.4)) : 1, ra = 0.35 + 0.65 * wake;
  const Built = build ? BUILDS[build.object ?? ''] : undefined;
  const xs = pins.length > 1 ? pins.map((_, i) => 210 + (660 * i) / (pins.length - 1)) : [540];
  const set = setLines(typed.map((m) => ({ text: m.text ?? '' })), 940, 150, 110);
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, background: ground }}>
      <g transform={layer(cam, 0.3)}><circle cx={170 + Math.sin(t * 0.4) * 30} cy={420} r={300} fill={ground === LIL ? YEL : LIL} /></g>
      <g transform={layer(cam, 0.5)}><Dots id={`${id}-dots`} t={t} color={OFF} alpha={0.08} drift={18} /></g>
      <g transform={layer(cam, 0.9)}>
        {[1240, 1310, 1380].map((yy, k) => {
          const pts: string[] = [];
          for (let x = -200; x <= 1300; x += 12) pts.push(`${x === -200 ? 'M' : 'L'}${x} ${yy + Math.sin(x / 70 + t * (2.2 + k * 0.4)) * 12}`);
          return <path key={k} d={pts.join('')} fill="none" stroke={OFF} strokeOpacity={ra} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />;
        })}
        {label && wake > 0 ? <text x={540} y={1470 + (1 - wake) * 30} textAnchor="middle" fontFamily={GROTESK} fontWeight={500} fontSize={40} fill={OFF} fillOpacity={wake}>{label.text}</text> : null}
        {Built && build ? <Built p={prog(t, build.at - LEAD, 1.1)} ground={ground} /> : build ? <HeroIcon name={build.object ?? ''} cx={540} cy={900} size={520} t={t} start={build.at} /> : null}
      </g>
      <g transform={layer(cam, 1)}>
        {chip && t < headAt + 0.1 ? <Chip text={chip.text ?? ''} x={540} y={470} p={prog(t, chip.at - LEAD, 0.3) * (1 - prog(t, headAt - 0.15, 0.2))} size={44} fill={OFF} color={INK} /> : null}
        {(() => { let x = 70; return typed.map((m, i) => { const w = typeWord(`h${i}`, m.text ?? '', x, 520, t, m.at - (typed.length - 1 - i) * 0.12, m.len, set.size, YEL); x = w.next + 36; return w.el; }); })()}
        {pins.slice(1).map((m, i) => {
          const from = pins[i], rp = eo(prog(t, from.at + 0.1, Math.max(0.2, m.at - from.at)));
          if (rp <= 0) return null;
          const x0 = xs[i], x1 = xs[i + 1], n = 50, pts = [`M${x0} 1110`];
          for (let k = 1; k <= Math.floor(n * rp); k++) { const v = k / n; pts.push(`L${x0 + (x1 - x0) * v} ${1110 - 300 * 4 * v * (1 - v)}`); }
          return <path key={i} d={pts.join('')} fill="none" stroke={YEL} strokeWidth={8} strokeDasharray="26 18" strokeDashoffset={t * 60} />;
        })}
        {pins.map((m, i) => <Pin key={i} t={t} x={xs[i]} y={1130} start={m.at} label={m.text ?? ''} />)}
      </g>
    </svg>
  );
};

/** What every beat shares: its ground, its camera, a far shape and the dot texture, then the scene and the foreground. */
const Stage: React.FC<{ id: string; ground: string; cam: Cam; t: number; far?: [number, number, number]; scene?: React.ReactNode; front?: React.ReactNode; under?: React.ReactNode }> = ({ id, ground, cam, t, far = [880, 340, 360], scene, front, under }) => {
  const fg = onto(ground), disc = ground === LIL ? BLUE : ground === OFF ? YEL : ground === INK ? '#25282B' : ground === YEL ? OFF : LIL;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, background: ground }}>
      {under}
      <g transform={layer(cam, 0.3)}><circle cx={far[0] + Math.sin(t * 0.5) * 30} cy={far[1] + Math.sin(t * 0.35) * 20} r={far[2]} fill={disc} /></g>
      <g transform={layer(cam, 0.55)}><Dots id={`${id}-dots`} t={t} color={fg} alpha={0.1} drift={14} /></g>
      <g transform={layer(cam, 0.85)}>{scene}</g>
      <g transform={layer(cam, 1)}>{front}</g>
    </svg>
  );
};
type M = Move & { at: number; len: number };
const all = (b: Timed): M[] => b.moves.map((m, i) => ({ ...m, at: b.at[i], len: b.len[i] }));
/** The camera for a beat: a push in, a pull back to reveal, or a pan that follows. Kicks land on the given moments. */
function camOf(b: Timed, t: number, kicks: number[], amt = 0.018): Cam {
  const u = prog(t, b.t0, span(b)), k = kicks.reduce((s, at) => s + kick(t, at, amt), 0);
  if (b.camera === 'reveal') return { sc: 1.2 - 0.2 * eo(u) + k, x: 60 - 60 * eio(u), y: 40 - 40 * eo(u) };
  if (b.camera === 'follow') return { sc: 1.04 + k, x: 50 - 100 * eio(u), y: Math.sin(t * 0.9) * 8 };
  return { sc: 1 + 0.085 * eio(u) + k, x: Math.sin(t * 0.9) * 10, y: -30 * eio(u) };
}
/** Hero type in the lower third: the typed words of a beat, set on up to two lines, each typed to the voice. */
function heroType(typed: M[], t: number, color: string, y0 = 1380, from = 172): React.ReactNode {
  if (!typed.length) return null;
  const set = setLines(typed.map((m) => ({ text: m.text ?? '' })), 880, from, 110), lineH = set.size * 0.99;
  return set.rows.map((row, r) => { let x = 70; return row.map((i) => { const m = typed[i], w = typeWord(`${r}-${i}`, m.text ?? '', x, y0 + r * lineH, t, m.at, m.len, set.size, color); x = w.next + 36; return w.el; }); });
}

/**
 * Object: a thing is the hero and something is done to it on a word. It is built or springs in, then it is tagged,
 * a gate drops in front of it, a coin drops into a box, someone walks up, or it flips over and its sand runs.
 */
const ObjectBeat: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? INK, fg = onto(ground), ms = all(b);
  const by = (verb: string, object?: string) => ms.find((m) => m.verb === verb && (object == null || m.object === object));
  const build = by('build'), hero = by('spring_in'), tag = by('tag'), gate = by('drop', 'gate'), coin = by('drop', 'coin'), walk = by('walk'), flip = by('flip'), chip = by('pop_chip');
  const typed = ms.filter((m) => m.verb === 'type');
  const cam = camOf(b, t, [tag, gate, coin, flip, ...typed].filter(Boolean).map((m) => m!.at));
  const Built = build ? BUILDS[build.object ?? ''] : undefined;
  const walked = walk ? eo(prog(t, walk.at - LEAD, 1.3)) : 0;
  return (
    <Stage id={id} ground={ground} cam={cam} t={t} far={gate ? [200, 420, 300] : [880, 340, 360]}
      scene={<>
        {Built && build ? <g transform="translate(540 900) scale(0.72) translate(-540 -1040)"><Built p={prog(t, build.at - LEAD, 1.0)} ground={ground} color={fg} /></g> : null}
        {hero ? <HeroIcon name={hero.object ?? ''} cx={540} cy={700} size={620} t={t} start={hero.at} flipAt={flip?.at} shadow={ground === RED ? INK : RED} /> : null}
        {flip && t > flip.at ? [0, 1, 2, 3].map((i) => { const ph = ((t - flip.at) * 1.6 + i * 0.25) % 1; return <circle key={i} cx={540} cy={690 + ph * 150} r={9} fill={YEL} fillOpacity={1 - ph} />; }) : null}
        {gate ? <Gate t={t} at={gate.at} color={fg} /> : null}
        {coin ? <CoinBox t={t} at={coin.at} x={240} color={fg} ground={ground} /> : null}
        {walk && t > walk.at - LEAD ? <Figure x={-90 + 640 * walked} y={1100} color={fg} step={walked * 6} /> : null}
      </>}
      front={<>
        {chip ? <Chip text={chip.text ?? ''} x={540} y={290} p={prog(t, chip.at - LEAD, 0.3)} size={40} fill={fg} color={ground} pill /> : null}
        {tag ? <Sign text={tag.text ?? ''} x={540} y={520} t={t} start={tag.at} shadow={ground === RED ? INK : RED} /> : null}
        {heroType(typed, t, ground === BLUE || ground === INK ? YEL : fg)}
      </>} />
  );
};

/** Verdict: type is the hero. A word or two is typed huge, then judged: a stamp comes down, or a sign goes up and is struck out. */
const Verdict: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? RED, fg = onto(ground), ms = all(b);
  const chip = ms.find((m) => m.verb === 'pop_chip'), typed = ms.filter((m) => m.verb === 'type');
  const stamp = ms.find((m) => m.verb === 'stamp'), sign = ms.find((m) => m.verb === 'sign'), strike = ms.find((m) => m.verb === 'strike');
  const cam = camOf(b, t, [...typed, stamp, strike].filter(Boolean).map((m) => m!.at));
  const accent = ground === RED || ground === YEL ? INK : RED;
  const y0 = 720;
  return (
    <Stage id={id} ground={ground} cam={cam} t={t} far={[900, 1500, 420]}
      front={<>
        {chip ? <Chip text={chip.text ?? ''} x={70 + (advance(chip.text ?? '', 44) + 60) / 2} y={520} p={prog(t, chip.at - LEAD, 0.3)} size={44} fill={fg} color={ground} /> : null}
        {heroType(typed, t, fg, y0, 190)}
        {typed.length ? <rect x={70} y={y0 + 40} width={900 * eo(prog(t, typed[typed.length - 1].at + 0.3, 0.35))} height={18} fill={accent} /> : null}
        {stamp ? <Stamp text={stamp.text ?? ''} x={540} y={sign ? 1040 : 1120} t={t} at={stamp.at} color={accent} size={140} /> : null}
        {sign ? <Sign text={sign.text ?? ''} x={540} y={1400} t={t} start={sign.at} size={170} tilt={5} shadow={accent} strikeAt={strike?.at} /> : null}
      </>} />
  );
};

/** Versus: two sides. One is there, the other slams in on its word and then pushes the line between them across. A stamp can settle it. */
const Versus: React.FC<BeatProps> = ({ b, t, id }) => {
  const ms = all(b), sides = ms.filter((m) => m.verb === 'slam'), push = ms.find((m) => m.verb === 'push');
  const chips = ms.filter((m) => m.verb === 'pop_chip'), stamp = ms.find((m) => m.verb === 'stamp');
  const [L, R] = sides, gl = INK, gr = GROUNDS[b.background] ?? BLUE;
  const pushed = push ? Math.min(spring((t - (push.at - LEAD)) / 0.4), 1.15) : 0, seam = 540 - 110 * pushed;
  const cam = camOf(b, t, [R, push, stamp].filter(Boolean).map((m) => m!.at));
  const rIn = R ? Math.min(spring((t - (R.at - LEAD)) / 0.35), 1.12) : 0;
  return (
    <Stage id={id} ground={gr} cam={cam} t={t} far={[900, 1560, 380]}
      under={<rect x={-200} y={0} width={seam + 200} height={H} fill={gl} />}
      scene={<>
        {L ? <g transform={`translate(${-36 * pushed} 0) translate(250 700) scale(${1 - 0.16 * Math.min(pushed, 1)} 1) translate(-250 -700)`}><HeroIcon name={L.object ?? ''} cx={250} cy={700} size={330} t={t} start={b.t0 - 0.2} /></g> : null}
        {R ? <g transform={`translate(${(1 - rIn) * 700 - 80 * pushed} 0)`}><HeroIcon name={R.object ?? ''} cx={790} cy={700} size={440} t={t} start={R.at - 1} /></g> : null}
      </>}
      front={<>
        {L?.text ? <Chip text={L.text} x={Math.max(70 + (advance(L.text, 40) + 68) / 2, seam / 2 - 10)} y={1000} p={prog(t, b.t0, 0.3)} size={40} fill={OFF} color={INK} pill /> : null}
        {R?.text ? <Chip text={R.text} x={seam + (W - seam) / 2} y={1000} p={prog(t, R.at, 0.3)} size={40} fill={INK} color={YEL} pill /> : null}
        {/* One chip at a time: each new one replaces the last. */}
        {chips.filter((c, i) => t >= c.at - LEAD && (i + 1 >= chips.length || t < chips[i + 1].at - LEAD)).map((c) => <Chip key={c.text} text={c.text ?? ''} x={540} y={1260} p={prog(t, c.at - LEAD, 0.3)} size={(c.text ?? '').length > 14 ? 50 : 84} fill={OFF} color={INK} />)}
        {stamp ? <Stamp text={stamp.text ?? ''} x={540} y={1470} t={t} at={stamp.at} color={YEL} size={200} /> : null}
      </>} />
  );
};

/** Count: something adds up. People cross on a word, and from another word each one who crosses leaves a coin on a growing pile. No number is shown unless the script says one. */
const Count: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? LIL, fg = onto(ground), ms = all(b);
  const chip = ms.find((m) => m.verb === 'pop_chip'), walk = ms.find((m) => m.verb === 'walk'), add = ms.find((m) => m.verb === 'add');
  const typed = ms.filter((m) => m.verb === 'type');
  const every = 0.4, speed = 500;
  // Each walker's crossing of the middle is a moment: a coin pops there, and the pile has one more.
  const walkers = walk ? Array.from({ length: 14 }, (_, i) => walk.at - LEAD + i * every).filter((s) => t > s) : [];
  const crossings = walkers.map((s) => s + (540 + 90) / speed).filter((c) => add && c >= add.at - 0.25);
  const paid = crossings.filter((c) => t >= c);
  const cam = camOf(b, t, [...typed.map((m) => m.at), ...paid.slice(-1)], 0.012);
  return (
    <Stage id={id} ground={ground} cam={cam} t={t} far={[180, 430, 300]}
      scene={<>
        <line x1={-200} y1={900} x2={1280} y2={900} stroke={fg} strokeWidth={12} />
        {walkers.map((s, i) => { const x = -90 + (t - s) * speed; return x < 1250 ? <Figure key={i} x={x} y={894} color={fg} h={170} step={(t - s) * 3.2} /> : null; })}
        {crossings.map((c, i) => {
          const lt = t - c;
          if (lt < 0) return null;
          // The coin pops above the walker, hangs a moment, then flies to its place on the pile.
          const fly = eo(prog(lt, 0.3, 0.35)), col = i % 4, row = Math.floor(i / 4), px = 700 + col * 84, py = 1180 - row * 60;
          const x = 540 + (px - 540) * fly, y = 640 - Math.min(spring(lt / 0.3), 1.1) * 40 + (py - 600) * fly;
          return <g key={`c${i}`} transform={`translate(${x} ${y})`}><circle r={40} fill={YEL} stroke={INK} strokeWidth={10} /><circle r={10} fill={RED} /></g>;
        })}
      </>}
      front={<>
        {chip ? <Chip text={chip.text ?? ''} x={540} y={290} p={prog(t, chip.at - LEAD, 0.3)} size={40} fill={fg} color={ground} pill /> : null}
        {heroType(typed, t, fg, 1440)}
      </>} />
  );
};

/** Unknown: something the account does not say. A row of people stands there, and on each word one of them turns into a question mark. */
const Unknown: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? INK, fg = onto(ground), ms = all(b);
  const show = ms.find((m) => m.verb === 'show'), turns = ms.filter((m) => m.verb === 'turn'), typed = ms.filter((m) => m.verb === 'type'), chip = ms.find((m) => m.verb === 'pop_chip');
  const n = Math.max(3, turns.length), xs = Array.from({ length: n }, (_, i) => 540 + (i - (n - 1) / 2) * (580 / (n - 1)));
  const cam = camOf(b, t, turns.map((m) => m.at));
  return (
    <Stage id={id} ground={ground} cam={cam} t={t} far={[860, 380, 340]}
      scene={<>
        {xs.map((x, i) => {
          const inAt = (show?.at ?? b.t0) - LEAD + i * 0.07, p = spring((t - inAt) / 0.35);
          if (t < inAt) return null;
          const turn = turns[i], f = turn ? prog(t, turn.at - LEAD, LEAD + 0.12) : 0, sx = Math.abs(Math.cos(f * Math.PI));
          return (
            <g key={i} transform={`translate(${x} ${860 + (1 - Math.min(p, 1.1)) * 120}) scale(${Math.max(sx, 0.02)} 1)`}>
              {f < 0.5 ? <Figure x={0} y={0} color={fg} h={280} /> : <text x={0} y={-30} textAnchor="middle" fontFamily={GROTESK} fontWeight={700} fontSize={300 * (1 + kick(t, turn!.at, 0.12))} fill={YEL}>?</text>}
            </g>
          );
        })}
        <line x1={120} y1={866} x2={960} y2={866} stroke={fg} strokeWidth={10} strokeOpacity={0.4} />
      </>}
      front={<>
        {chip ? <Chip text={chip.text ?? ''} x={540} y={290} p={prog(t, chip.at - LEAD, 0.3)} size={40} fill={fg} color={ground} pill /> : null}
        {heroType(typed, t, fg, 1380)}
      </>} />
  );
};

/** Question: the cliffhanger. Things from earlier beats fly in one by one, then the question mark slams down where they met and they are gone into it. */
const Question: React.FC<BeatProps> = ({ b, t, id }) => {
  const ground = GROUNDS[b.background] ?? RED, fg = onto(ground), ms = all(b);
  const flies = ms.filter((m) => m.verb === 'fly'), slam = ms.find((m) => m.verb === 'slam'), typed = ms.filter((m) => m.verb === 'type'), chip = ms.find((m) => m.verb === 'pop_chip');
  const spots = [[540, 930], [430, 560], [660, 600], [540, 420]], from = [[0, 1400], [-900, -300], [900, -300], [0, -900]];
  const cam = camOf(b, t, [slam, ...typed].filter(Boolean).map((m) => m!.at));
  const down = slam ? eo(cl((t - (slam.at - LEAD)) / LEAD)) : 0, gone = slam ? prog(t, slam.at - LEAD, LEAD) : 0;
  return (
    <Stage id={id} ground={ground} cam={cam} t={t} far={[540, 700, 430]}
      scene={<>
        {flies.map((m, i) => {
          const lt = t - (m.at - LEAD), icon = ICONS[m.object ?? ''];
          if (lt <= 0 || !icon || gone >= 1) return null;
          const p = Math.min(spring(lt / 0.4), 1.12), [x, y] = spots[i % 4], [fx, fy] = from[i % 4], sz = 250 * (1 - gone);
          return <g key={i} transform={`translate(${x + fx * (1 - p)} ${y + fy * (1 - p)}) rotate(${(1 - p) * 60 + Math.sin(t * 2 + i) * 3}) scale(${sz / 200}) translate(-100 -100)`} dangerouslySetInnerHTML={{ __html: icon.inner }} />;
        })}
        {slam && t > slam.at - LEAD ? (
          <g transform={`translate(540 700) rotate(${-10 * (1 - down)}) scale(${(1.4 - 0.4 * down + kick(t, slam.at, 0.06)) * 3.9}) translate(-100 -100)`}>
            <g transform="translate(4 5)" filter="url(#flat-shadow-ink)" dangerouslySetInnerHTML={{ __html: ICONS.question?.inner ?? '' }} />
            <g dangerouslySetInnerHTML={{ __html: ICONS.question?.inner ?? '' }} />
          </g>
        ) : null}
      </>}
      front={<>
        {chip && (!slam || t < slam.at) ? <Chip text={chip.text ?? ''} x={540} y={1240} p={prog(t, chip.at - LEAD, 0.3)} size={46} fill={fg} color={ground} /> : null}
        {heroType(typed, t, fg, 1400, 150)}
      </>} />
  );
};

/** The beat types, each built by hand to the reference's standard. The director may only ask for these. */
export const BEAT_TYPES: Record<string, { el: React.FC<BeatProps>; verbs: string[] }> = {
  name_reveal: { el: NameReveal, verbs: ['pop_chip', 'spring_in', 'type', 'support', 'highlight'] },
  place_route: { el: PlaceRoute, verbs: ['pop_chip', 'type', 'build', 'label', 'drop_pin'] },
  object: { el: ObjectBeat, verbs: ['pop_chip', 'build', 'spring_in', 'tag', 'drop', 'walk', 'flip', 'type'] },
  verdict: { el: Verdict, verbs: ['pop_chip', 'type', 'stamp', 'sign', 'strike'] },
  versus: { el: Versus, verbs: ['slam', 'push', 'pop_chip', 'stamp'] },
  count: { el: Count, verbs: ['pop_chip', 'walk', 'add', 'type'] },
  unknown: { el: Unknown, verbs: ['pop_chip', 'show', 'turn', 'type'] },
  question: { el: Question, verbs: ['pop_chip', 'fly', 'slam', 'type'] },
};

/** The wordmark and the progress bar. They sit outside the camera and never move. */
const Hud: React.FC<{ color: string; progress: number }> = ({ color, progress }) => (
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
    <text x={70} y={150} fontFamily={GROTESK} fontWeight={700} fontSize={50} fill={color}>pliny.</text>
    <rect x={70} y={1790} width={940} height={8} fill={color} fillOpacity={0.25} />
    <rect x={70} y={1790} width={9.4 * progress} height={8} fill={color} />
  </svg>
);

/** The beats, cut together by whip pan. `t` is the voice's clock in seconds. */
export const Directed: React.FC<{ beats: Timed[]; t: number; progress: number; before?: React.ReactNode }> = ({ beats, t, progress, before }) => {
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
      {whipping && at === 0 ? null : <Hud color={onto(whipping && e < 0.5 ? GROUNDS[beats[at - 1].background] ?? INK : ground)} progress={progress} />}
    </div>
  );
};
