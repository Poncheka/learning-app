// Story covers in the style of Jeff's thirty stock backgrounds: one giant form cropped by an edge or
// corner, one small accent, thin rules as decoration, on the full stock palette. A cover is a short list
// of shapes on a 300 by 300 square (the right-hand square of a stock card). This file holds the palette,
// the shapes, the thirty stock images transcribed into that form, the rule check, and the two briefs:
// "pure" (design a cover in the stock grammar) and "remix" (start from a stock image, change two things).

export const PALETTE = { ink: '#17191B', vermilion: '#FF5438', yellow: '#EFFF00', blue: '#2447FF', lilac: '#8D82FF', paper: '#F7F7F4', coral: '#FF8068' };
export const SIZE = 300;

// The thirty stock images, transcribed. Numbers are theirs: x is measured from the left of the square.
export const STOCK = [
  { bg: 'vermilion', shapes: [{ t: 'circle', x: 216, y: 30, r: 150, c: 'ink' }] },
  { bg: 'yellow', shapes: [{ t: 'arcs', x: 206, y: 60, r: 140, n: 3, step: 45, w: 5, c: 'blue' }] },
  { bg: 'blue', shapes: [{ t: 'quarter', x: 300, y: 0, r: 184, q: 'bl', c: 'lilac' }, { t: 'circle', x: 136, y: 200, r: 22, c: 'yellow' }] },
  { bg: 'paper', shapes: [{ t: 'half', x: 300, y: 150, r: 110, dir: 'left', c: 'vermilion' }, { t: 'line', x1: 46, y1: 70, x2: 300, y2: 70, w: 2, c: 'ink' }, { t: 'line', x1: 46, y1: 100, x2: 256, y2: 100, w: 2, c: 'ink' }] },
  { bg: 'ink', shapes: [{ t: 'circle', x: 236, y: 90, r: 170, c: 'yellow' }, { t: 'circle', x: 46, y: 40, r: 16, c: 'vermilion' }] },
  { bg: 'coral', shapes: [{ t: 'poly', p: [[300, 0], [300, 230], [46, 0]], c: 'blue' }, { t: 'line', x1: -4, y1: 0, x2: 300, y2: 300, w: 2, c: 'ink' }] },
  { bg: 'lilac', shapes: [{ t: 'bar', x: 36, y: 30, w: 264, h: 36, c: 'yellow' }, { t: 'circle', x: 196, y: 150, r: 70, c: 'ink' }] },
  { bg: 'vermilion', shapes: [{ t: 'star', x: 196, y: 90, r: 100, r2: 40, n: 8, c: 'yellow' }, { t: 'ring', x: 196, y: 90, r: 140, w: 3, c: 'paper' }] },
  { bg: 'yellow', shapes: [{ t: 'dots', x: 16, y: 30, cols: 10, rows: 6, gap: 26, r: 11, r2: 2.8, c: 'ink' }] },
  { bg: 'blue', shapes: [{ t: 'arcs', x: 300, y: 300, r: 280, n: 5, step: 50, w: 3, c: 'paper' }] },
  { bg: 'paper', shapes: [{ t: 'rules', x: 63, y: 0, len: 170, n: 8, gap: 28, w: 14, dir: 'v', c: 'blue' }, { t: 'circle', x: 216, y: 210, r: 38, c: 'vermilion' }] },
  { bg: 'coral', shapes: [{ t: 'circle', x: 206, y: 70, r: 150, c: 'paper' }, { t: 'ring', x: 206, y: 70, r: 95, w: 4, c: 'ink' }] },
  { bg: 'ink', shapes: [{ t: 'half', x: 166, y: 160, r: 130, dir: 'up', c: 'vermilion' }, { t: 'dots', x: 46, y: 190, cols: 8, rows: 3, gap: 26, r: 7, c: 'paper' }] },
  { bg: 'vermilion', shapes: [{ t: 'poly', p: [[-84, 0], [300, 0], [300, 150], [176, 150]], c: 'blue' }] },
  { bg: 'yellow', shapes: [{ t: 'quarter', x: 300, y: 170, r: 170, q: 'tl', c: 'vermilion' }, { t: 'quarter', x: 300, y: 170, r: 130, q: 'bl', c: 'ink' }] },
  { bg: 'lilac', shapes: [{ t: 'frames', x: 211, y: 168, s: 270, n: 2, step: 180, w: 5, rot: 12, c: 'blue' }, { t: 'frames', x: 211, y: 168, s: 180, n: 1, step: 0, w: 5, rot: 12, c: 'ink' }] },
  { bg: 'blue', shapes: [{ t: 'half', x: 146, y: 0, r: 110, dir: 'down', c: 'yellow' }, { t: 'rules', x: 16, y: 150, len: 284, n: 3, gap: 22, w: 2, dir: 'h', c: 'paper' }] },
  { bg: 'paper', shapes: [{ t: 'circle', x: 186, y: 100, r: 120, c: 'ink' }, { t: 'circle', x: 186, y: 100, r: 26, c: 'yellow' }, { t: 'line', x1: 0, y1: 296, x2: 300, y2: 296, w: 3, c: 'ink' }] },
  { bg: 'vermilion', shapes: [{ t: 'arcs', x: 216, y: 60, r: 160, n: 5, step: 30, w: 2, c: 'paper' }] },
  { bg: 'coral', shapes: [{ t: 'bow', x: 166, y: 140, r: 120, w: 50, dir: 'up', c: 'yellow' }] },
  { bg: 'yellow', shapes: [{ t: 'circle', x: 156, y: 100, r: 90, c: 'blue' }, { t: 'circle', x: 226, y: 100, r: 90, c: 'lilac' }] },
  { bg: 'ink', shapes: [{ t: 'door', x: 56, y: 45, w: 90, h: 125, c: 'blue' }, { t: 'door', x: 166, y: 5, w: 90, h: 165, c: 'lilac' }] },
  { bg: 'lilac', shapes: [{ t: 'poly', p: [[46, 170], [300, 170], [300, 0]], c: 'vermilion' }, { t: 'line', x1: 46, y1: 200, x2: 300, y2: 200, w: 3, c: 'paper' }] },
  { bg: 'blue', shapes: [{ t: 'circle', x: 246, y: 40, r: 130, c: 'vermilion' }, { t: 'star', x: 116, y: 150, r: 28, r2: 7, n: 4, c: 'yellow' }] },
  { bg: 'paper', shapes: [{ t: 'half', x: 156, y: 170, r: 100, dir: 'up', c: 'yellow' }, { t: 'rules', x: 36, y: 170, len: 264, n: 3, gap: 20, w: 3, dir: 'h', c: 'ink' }] },
  { bg: 'vermilion', shapes: [{ t: 'rules', x: 36, y: 14, len: 264, n: 6, gap: 26, w: 12, dir: 'h', c: 'ink' }] },
  { bg: 'yellow', shapes: [{ t: 'ring', x: 196, y: 90, r: 90, w: 26, c: 'ink' }, { t: 'circle', x: 196, y: 90, r: 20, c: 'vermilion' }] },
  { bg: 'coral', shapes: [{ t: 'dots', x: 46, y: 30, cols: 6, rows: 5, gap: 34, r: 12, c: 'blue' }, { t: 'star', x: 252, y: 228, r: 36, r2: 8, n: 4, c: 'ink' }] },
  { bg: 'ink', shapes: [{ t: 'arcs', x: 300, y: 0, r: 240, n: 4, step: 50, w: 6, c: 'yellow' }] },
  { bg: 'lilac', shapes: [{ t: 'ring', x: 256, y: 110, r: 150, w: 34, c: 'paper' }, { t: 'circle', x: 256, y: 110, r: 50, c: 'yellow' }] },
];

const NEED = {
  circle: ['x', 'y', 'r'], ring: ['x', 'y', 'r', 'w'], half: ['x', 'y', 'r'], quarter: ['x', 'y', 'r'], bar: ['x', 'y', 'w', 'h'], star: ['x', 'y', 'r', 'r2', 'n'],
  dots: ['x', 'y', 'cols', 'rows', 'gap', 'r'], arcs: ['x', 'y', 'r', 'n', 'step', 'w'], rules: ['x', 'y', 'len', 'n', 'gap', 'w'], line: ['x1', 'y1', 'x2', 'y2', 'w'],
  bow: ['x', 'y', 'r', 'w'], orbit: ['x', 'y', 'rx', 'ry', 'w'], door: ['x', 'y', 'w', 'h'], frames: ['x', 'y', 's', 'n', 'step', 'w', 'rot'], poly: [],
};
export const SHAPES = Object.keys(NEED);
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const r1 = (v) => Math.round(v * 10) / 10;

/** The box a shape covers. */
export function bounds(s) {
  switch (s.t) {
    case 'circle': return [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
    case 'ring': case 'arcs': { const r = s.r + s.w / 2; return [s.x - r, s.y - r, s.x + r, s.y + r]; }
    case 'half': return s.dir === 'up' ? [s.x - s.r, s.y - s.r, s.x + s.r, s.y] : s.dir === 'down' ? [s.x - s.r, s.y, s.x + s.r, s.y + s.r] : s.dir === 'left' ? [s.x - s.r, s.y - s.r, s.x, s.y + s.r] : [s.x, s.y - s.r, s.x + s.r, s.y + s.r];
    case 'bow': { const r = s.r + s.w / 2; return s.dir === 'down' ? [s.x - r, s.y, s.x + r, s.y + r] : s.dir === 'left' ? [s.x - r, s.y - r, s.x, s.y + r] : s.dir === 'right' ? [s.x, s.y - r, s.x + r, s.y + r] : [s.x - r, s.y - r, s.x + r, s.y]; }
    case 'quarter': return [s.q.endsWith('l') ? s.x - s.r : s.x, s.q.startsWith('t') ? s.y - s.r : s.y, s.q.endsWith('l') ? s.x : s.x + s.r, s.q.startsWith('t') ? s.y : s.y + s.r];
    case 'orbit': { const r = Math.max(s.rx, s.ry) + s.w / 2; return [s.x - r, s.y - r, s.x + r, s.y + r]; }
    case 'bar': case 'door': return [s.x, s.y, s.x + s.w, s.y + s.h];
    case 'star': return [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
    case 'dots': return [s.x - s.r, s.y - s.r, s.x + (s.cols - 1) * s.gap + s.r, s.y + (s.rows - 1) * s.gap + s.r];
    case 'rules': return s.dir === 'v' ? [s.x - s.w / 2, s.y, s.x + (s.n - 1) * s.gap + s.w / 2, s.y + s.len] : [s.x, s.y - s.w / 2, s.x + s.len, s.y + (s.n - 1) * s.gap + s.w / 2];
    case 'line': return [Math.min(s.x1, s.x2) - s.w / 2, Math.min(s.y1, s.y2) - s.w / 2, Math.max(s.x1, s.x2) + s.w / 2, Math.max(s.y1, s.y2) + s.w / 2];
    case 'frames': { const h = (s.s / 2) * 1.3; return [s.x - h, s.y - h, s.x + h, s.y + h]; }
    case 'poly': return [Math.min(...s.p.map((q) => q[0])), Math.min(...s.p.map((q) => q[1])), Math.max(...s.p.map((q) => q[0])), Math.max(...s.p.map((q) => q[1]))];
  }
}

/** True for a shape with real mass: a filled form, or a stroke, dot or rule heavy enough to read at 76 px. */
const solid = (s) =>
  ['circle', 'half', 'quarter', 'bar', 'poly', 'star', 'door'].includes(s.t) || (['ring', 'bow'].includes(s.t) && s.w >= 24) || (s.t === 'dots' && s.r >= 10) || (s.t === 'rules' && s.w >= 12);

/** Every rule a cover must pass. Returns the problems, empty when it is good. `stock` skips the story fields. */
export function check(cover, o = {}) {
  const bad = [];
  if (!cover || typeof cover !== 'object') return ['not an object'];
  if (!PALETTE[cover.bg]) bad.push(`background "${cover.bg}" is not a palette color`);
  const shapes = Array.isArray(cover.shapes) ? cover.shapes : [];
  const max = o.figure ? 7 : 4;
  if (shapes.length < 1 || shapes.length > max) bad.push(`${shapes.length} shapes, need 1 to ${max}`);
  if (!o.stock) for (const k of ['anchor', 'twist']) if (typeof cover[k] !== 'string' || !cover[k].trim() || cover[k].length > 120) bad.push(`${k} must be named in a few words`);
  let anchor = false, cropped = false;
  shapes.forEach((s, i) => {
    const at = `shape ${i + 1} (${s?.t})`;
    if (!s || !NEED[s.t]) return bad.push(`${at}: unknown shape`);
    if (!PALETTE[s.c]) bad.push(`${at}: color "${s.c}" is not a palette color`);
    if (s.c === cover.bg) bad.push(`${at}: same color as the background`);
    if (NEED[s.t].some((k) => !num(s[k]))) return bad.push(`${at}: needs numbers for ${NEED[s.t].join(', ')}`);
    if (s.t === 'poly' && !(Array.isArray(s.p) && s.p.length >= 3 && s.p.length <= 4 && s.p.every((q) => Array.isArray(q) && num(q[0]) && num(q[1])))) return bad.push(`${at}: needs 3 or 4 points`);
    if (['half', 'bow'].includes(s.t) && !['up', 'down', 'left', 'right'].includes(s.dir)) return bad.push(`${at}: dir must be up, down, left or right`);
    if (s.t === 'quarter' && !['tl', 'tr', 'bl', 'br'].includes(s.q)) return bad.push(`${at}: q must be tl, tr, bl or br`);
    if (s.t === 'rules' && !['h', 'v'].includes(s.dir)) return bad.push(`${at}: dir must be h or v`);
    if ('w' in s && s.t !== 'bar' && s.t !== 'door' && s.w < 2) bad.push(`${at}: thinner than 2`);
    if (s.t === 'dots' && (s.cols * s.rows > 60 || s.cols < 1 || s.rows < 1)) bad.push(`${at}: at most 60 dots`);
    if (['arcs', 'rules', 'frames'].includes(s.t) && (s.n < 1 || s.n > 8)) bad.push(`${at}: 1 to 8 of them`);
    const [x0, y0, x1, y1] = bounds(s);
    const w = Math.max(0, Math.min(SIZE, x1) - Math.max(0, x0)), h = Math.max(0, Math.min(SIZE, y1) - Math.max(0, y0));
    if ((w * h) / Math.max(1, (x1 - x0) * (y1 - y0)) < 0.2) bad.push(`${at}: almost all outside the frame`);
    if (x0 <= 0 || y0 <= 0 || x1 >= SIZE || y1 >= SIZE) cropped = true;
    // The anchor: a form with real mass, at least 40% of the square across. Thin lines are decoration only.
    if (solid(s) && Math.max(w, h) >= SIZE * 0.4) anchor = true;
  });
  if (shapes.length && !anchor) bad.push('needs one big solid form as the anchor: thin lines alone do not read at 76 px');
  if (shapes.length && !cropped && !o.remix) bad.push('at least one shape must be cropped by an edge or corner');
  if (new Set(shapes.map((s) => s?.c)).size > (o.figure ? 4 : 3)) bad.push('too many shape colors');
  return bad;
}

/** A remix must name its stock image, keep its background and change at most two elements. */
export function checkRemix(cover) {
  const bad = check(cover, { remix: true });
  const base = STOCK[Math.round(Number(cover?.base)) - 1];
  if (!base) return [...bad, 'base must be a stock image number, 1 to 30'];
  if (cover.bg !== base.bg) bad.push('a remix keeps the background of its stock image');
  const key = (s) => JSON.stringify(Object.keys(s).sort().map((k) => [k, s[k]]));
  const was = base.shapes.map(key), now = (cover.shapes ?? []).map(key);
  const removed = was.filter((k) => !now.includes(k)).length, added = now.filter((k) => !was.includes(k)).length;
  if (Math.max(removed, added) > 2) bad.push(`changed ${Math.max(removed, added)} elements, at most 2 allowed`);
  if (removed === 0 && added === 0) bad.push('nothing was changed');
  return bad;
}

function draw(s) {
  const c = PALETTE[s.c];
  switch (s.t) {
    case 'circle': return `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${c}"/>`;
    case 'ring': return `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="none" stroke="${c}" stroke-width="${s.w}"${s.dash ? ` stroke-dasharray="${r1(s.w * 1.5)} ${r1(s.w * 1.4)}"` : ''}/>`;
    case 'arcs': { let o = ''; for (let k = 0; k < s.n; k++) { const r = s.r - k * s.step; if (r > 0) o += `<circle cx="${s.x}" cy="${s.y}" r="${r}" fill="none" stroke="${c}" stroke-width="${s.w}"/>`; } return o; }
    case 'half': {
      const [ax, ay, bx, by, sw] = { up: [s.x - s.r, s.y, s.x + s.r, s.y, 1], down: [s.x - s.r, s.y, s.x + s.r, s.y, 0], left: [s.x, s.y - s.r, s.x, s.y + s.r, 0], right: [s.x, s.y - s.r, s.x, s.y + s.r, 1] }[s.dir];
      return `<path d="M${ax} ${ay}A${s.r} ${s.r} 0 0 ${sw} ${bx} ${by}Z" fill="${c}"/>`;
    }
    case 'bow': {
      const [ax, ay, bx, by, sw] = { up: [s.x - s.r, s.y, s.x + s.r, s.y, 1], down: [s.x - s.r, s.y, s.x + s.r, s.y, 0], left: [s.x, s.y - s.r, s.x, s.y + s.r, 0], right: [s.x, s.y - s.r, s.x, s.y + s.r, 1] }[s.dir];
      return `<path d="M${ax} ${ay}A${s.r} ${s.r} 0 0 ${sw} ${bx} ${by}" fill="none" stroke="${c}" stroke-width="${s.w}"/>`;
    }
    case 'quarter': { const dx = s.q.endsWith('l') ? -1 : 1, dy = s.q.startsWith('t') ? -1 : 1; return `<path d="M${s.x} ${s.y}L${s.x + dx * s.r} ${s.y}A${s.r} ${s.r} 0 0 ${dx * dy > 0 ? 1 : 0} ${s.x} ${s.y + dy * s.r}Z" fill="${c}"/>`; }
    case 'orbit': return `<ellipse cx="${s.x}" cy="${s.y}" rx="${s.rx}" ry="${s.ry}" fill="none" stroke="${c}" stroke-width="${s.w}"${s.dotted ? ` stroke-linecap="round" stroke-dasharray="0.1 ${r1(s.w * 2.6)}"` : ''}${s.rot ? ` transform="rotate(${s.rot} ${s.x} ${s.y})"` : ''}/>`;
    case 'bar': return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="${c}"/>`;
    case 'door': { const r = s.w / 2; return `<path d="M${s.x} ${s.y + s.h}V${s.y + r}A${r} ${r} 0 0 1 ${s.x + s.w} ${s.y + r}V${s.y + s.h}Z" fill="${c}"/>`; }
    case 'poly': return `<polygon points="${s.p.map((q) => q.join(',')).join(' ')}" fill="${c}"/>`;
    case 'star': { const pts = []; for (let k = 0; k < s.n * 2; k++) { const a = (Math.PI * k) / s.n - Math.PI / 2, r = k % 2 ? s.r2 : s.r; pts.push(`${r1(s.x + r * Math.cos(a))},${r1(s.y + r * Math.sin(a))}`); } return `<polygon points="${pts.join(' ')}" fill="${c}"/>`; }
    case 'dots': {
      let o = '';
      for (let j = 0; j < s.rows; j++) for (let i = 0; i < s.cols; i++) {
        const n = j * s.cols + i, r = num(s.r2) && s.cols > 1 ? s.r + ((s.r2 - s.r) * i) / (s.cols - 1) : s.r, cx = s.x + i * s.gap, cy = s.y + j * s.gap;
        o += s.missing === n ? `<circle cx="${cx}" cy="${cy}" r="${r1(r - 1.5)}" fill="none" stroke="${c}" stroke-width="3"/>` : `<circle cx="${cx}" cy="${cy}" r="${r1(r)}" fill="${c}"/>`;
      }
      return o;
    }
    case 'rules': { let o = ''; for (let k = 0; k < s.n; k++) o += s.dir === 'v' ? `<rect x="${r1(s.x + k * s.gap - s.w / 2)}" y="${s.y}" width="${s.w}" height="${s.len}" fill="${c}"/>` : `<rect x="${s.x}" y="${r1(s.y + k * s.gap - s.w / 2)}" width="${s.len}" height="${s.w}" fill="${c}"/>`; return o; }
    case 'line': return `<line x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" stroke="${c}" stroke-width="${s.w}"/>`;
    case 'frames': { let o = ''; for (let k = 0; k < s.n; k++) { const z = s.s - k * s.step; if (z > 0) o += `<rect x="${r1(s.x - z / 2)}" y="${r1(s.y - z / 2)}" width="${z}" height="${z}" fill="none" stroke="${c}" stroke-width="${s.w}" transform="rotate(${s.rot} ${s.x} ${s.y})"/>`; } return o; }
  }
}
export const inner = (cover) => `<rect width="${SIZE}" height="${SIZE}" fill="${PALETTE[cover.bg]}"/>` + cover.shapes.map(draw).join('');
export const svg = (cover, size = SIZE) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${size}" height="${size}">${inner(cover)}</svg>`;

/** The background for a generated cover, from the story's id, spread over the whole stock palette. */
export const BACKGROUNDS = ['vermilion', 'yellow', 'blue', 'paper', 'ink', 'coral', 'lilac'];
export function backgroundFor(id) { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return BACKGROUNDS[h % BACKGROUNDS.length]; }
/** The fallback when a cover fails the checks: one of the thirty, by the story's id, as the app does today. */
export function fallbackFor(id) { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % STOCK.length; }

const FORMAT =
  'Shapes, on a 300 by 300 square (x right, y down); they may run past the edges, which crops them. c is a color name.\n' +
  '{"t":"circle","x","y","r","c"} · {"t":"ring","x","y","r","w","c"} outline of width w · {"t":"arcs","x","y","r","n","step","w","c"} n concentric outlines, the largest of radius r, each step smaller · ' +
  '{"t":"half","x","y","r","dir":"up|down|left|right","c"} half disc bulging dir, flat side through x,y · {"t":"bow","x","y","r","w","dir","c"} half ring, a thick arch · ' +
  '{"t":"quarter","x","y","r","q":"tl|tr|bl|br","c"} quarter disc with its corner at x,y, filling that quadrant · {"t":"bar","x","y","w","h","c"} · {"t":"orbit","x","y","rx","ry","w","rot":degrees,"dotted":true|false,"c"} ellipse outline, a path or ring around something · {"t":"door","x","y","w","h","c"} bar with a round top · ' +
  '{"t":"poly","p":[[x,y],[x,y],[x,y]],"c"} triangle or 4-point shape · {"t":"star","x","y","r","r2","n","c"} n points, outer r, inner r2 · ' +
  '{"t":"dots","x","y","cols","rows","gap","r","c","missing":index or null} grid of dots from its top-left dot · {"t":"rules","x","y","len","n","gap","w","dir":"h|v","c"} n parallel lines or bars · ' +
  '{"t":"line","x1","y1","x2","y2","w","c"} · {"t":"frames","x","y","s","n","step","w","rot","c"} n nested square outlines, centre x,y. Later shapes are drawn on top.\n';
const line = (n) => `${n}: ${JSON.stringify(STOCK[n - 1])}`;

/** Pure: design a cover in the stock grammar. The background is chosen by code. */
export const briefPure = (bg) =>
  'COVER. Design the story\'s cover in the house style: bold, abstract, almost empty. ONE giant flat form, cropped by an edge or corner of the square, and ONE small accent. ' +
  'Optionally a few thin rules or a thin outline as decoration. 1 to 3 shapes, 4 at most. Big forms are often a color, not black.\n' +
  'Tie it to the story: the giant form is the ANCHOR, the one physical object at the heart of the title reduced to a single primitive (a moon, a manhole, a coin, a hill, a doorway, a blade). ' +
  'The accent is the TWIST, the one strange thing about it. The anchor must be a solid form that reads at thumbnail size, never thin lines. No letters, faces or detail.\n' +
  `The background is ${bg}, already chosen. Other colors: ${Object.keys(PALETTE).filter((c) => c !== bg).join(', ')}. At most 3.\n` +
  FORMAT + 'Covers in the house style:\n' + [1, 5, 13, 24, 27, 30].map(line).join('\n') + '\n' +
  `Give {"anchor": "one noun", "twist": "one phrase", "bg": "${bg}", "shapes": [...]}.`;

/** Remix: pick one of the thirty and change at most two elements. */
export const briefRemix = () =>
  'COVER. The house has thirty stock covers, listed below as shape lists. Make this story\'s cover by remixing one of them. ' +
  'Pick the stock cover whose big form can stand for the ANCHOR, the one physical object at the heart of the title (a moon, a manhole, a coin, a hill, a doorway). ' +
  'Then change AT MOST TWO elements so it carries the anchor and the TWIST, the one strange thing about it: move, resize or recolor an element, replace one, or add one small accent. ' +
  'Keep the background and everything else exactly as it is, number for number. The anchor must be a solid form that reads at thumbnail size, never thin lines. No letters, faces or detail.\n' +
  `Colors: ${Object.keys(PALETTE).join(', ')}.\n` + FORMAT + 'The thirty stock covers:\n' + STOCK.map((_, i) => line(i + 1)).join('\n') + '\n' +
  'Give {"base": stock number, "changed": "what you changed, in a few words", "anchor": "one noun", "twist": "one phrase", "bg": the stock background, "shapes": [the full list after your changes]}.';

/** Figure: the subject itself, built as a pictogram from a few flat primitives, as on the Emu War and Needles in Space covers. */
export const FIGURES = [
  { title: "Australia's Great Emu War", anchor: 'emu', twist: 'three bullets that miss', bg: 'vermilion', shapes: [
    { t: 'half', x: 105, y: 262, r: 120, dir: 'up', c: 'ink' }, { t: 'bar', x: 176, y: 55, w: 18, h: 150, c: 'ink' }, { t: 'circle', x: 185, y: 45, r: 24, c: 'ink' },
    { t: 'poly', p: [[205, 33], [252, 45], [205, 57]], c: 'yellow' }, { t: 'dots', x: 224, y: 122, cols: 3, rows: 1, gap: 25, r: 7, c: 'paper' }] },
  { title: 'The needles America put in orbit', anchor: 'planet', twist: 'a ring of needles around it', bg: 'ink', shapes: [
    { t: 'orbit', x: 150, y: 140, rx: 150, ry: 72, w: 9, rot: -22, dotted: true, c: 'yellow' }, { t: 'circle', x: 150, y: 140, r: 78, c: 'blue' },
    { t: 'circle', x: 38, y: 30, r: 13, c: 'vermilion' }, { t: 'bar', x: 240, y: 262, w: 60, h: 16, c: 'lilac' }] },
];
export const briefFigure = (bg) =>
  'COVER. Draw the story\'s SUBJECT as a bold pictogram, the way a mid-century poster would: the one animal, object or place at the heart of the story, ' +
  'assembled from 2 to 5 big flat primitives so its silhouette is recognizable at a glance (an emu is a half disc body, a bar neck, a circle head and a triangle beak; a bridge is two towers, a deck and a hanging arc; a planet is a disc with a dotted orbit around it). ' +
  'NEVER draw a person or any part of a body: flat shapes cannot carry them. When the story is about a person, draw the place, object or symbol it turns on instead ' +
  '(an actress who ran a bank: the bank, a pediment on columns; a man who made music: a musical note; a doctor in a coffin: the coffin). Animals are welcome: give one a clear side-on silhouette with its one telling feature (a long neck, a snout full of teeth, curling arms). ' +
  'If the story has nothing physical worth drawing (an idea, a force, a question), give {"anchor": null} and nothing else: a stock cover is used instead. ' +
  'Then add ONE small accent for the TWIST, the strange thing in the story (three dots for bullets, a star for a glow). 3 to 7 shapes in all.\n' +
  'Make the figure huge: it spans at least half the square and is cropped by an edge or corner. Its parts touch or overlap so they read as one thing. ' +
  'The figure is solid forms that read at thumbnail size, never thin lines; thin lines and dotted paths are decoration only. Nothing smaller than 6 across. No letters, no faces, no fine detail.\n' +
  `The background is ${bg}, already chosen. Other colors: ${Object.keys(PALETTE).filter((c) => c !== bg).join(', ')}. At most 3, with the figure mostly one color.\n` +
  FORMAT + 'Two covers in the house style:\n' + FIGURES.map((f) => `${f.title}: ${JSON.stringify({ anchor: f.anchor, twist: f.twist, bg: f.bg, shapes: f.shapes })}`).join('\n') + '\n' +
  `Give {"anchor": "the subject, one noun", "twist": "one phrase", "bg": "${bg}", "shapes": [...]}.`;
