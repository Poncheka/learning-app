// Story covers as a short list of flat shapes. A model (or a person) writes the list, this file checks
// it by rule and draws it as SVG. No image generation: a cover is a few lines of JSON, kept with the story.
// The canvas is 200 by 200. Colors are named, never hex, so a cover cannot leave the brand palette.
// Try it:   node scripts/covers/sheet.mjs

export const PALETTE = { ink: '#17191B', vermilion: '#FF5438', yellow: '#EFFF00', blue: '#2447FF', lilac: '#8D82FF', paper: '#F7F7F4' };
/** Which shape colors may sit on each background. From the design brief: faint and vibrating pairs are left out. */
export const ALLOWED = {
  paper: ['ink', 'vermilion', 'blue', 'lilac'],
  yellow: ['ink', 'vermilion', 'blue'],
  vermilion: ['ink', 'yellow', 'paper'],
  blue: ['ink', 'yellow', 'lilac', 'paper'],
  lilac: ['ink', 'yellow', 'paper'],
  ink: ['vermilion', 'yellow', 'blue', 'lilac', 'paper'],
};
export const SHAPES = ['circle', 'ring', 'half', 'quarter', 'bar', 'dots', 'arcs', 'wedge'];
const DIRS = ['up', 'down', 'left', 'right'];
const CORNERS = ['tl', 'tr', 'bl', 'br'];

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const r1 = (v) => Math.round(v * 10) / 10;

/**
 * The background is chosen by code, not by the model, from the story's id: models reach for off-white almost
 * every time, and a shelf of covers needs the colors spread evenly. Black comes up one time in six, so the library stays bright.
 */
export const BACKGROUNDS = ['vermilion', 'yellow', 'blue', 'lilac', 'paper', 'ink'];
export function backgroundFor(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return BACKGROUNDS[h % BACKGROUNDS.length];
}

/** The box a shape covers, for the in-frame and size checks. */
export function bounds(s) {
  switch (s.t) {
    case 'circle': case 'ring': return [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
    case 'half': return s.dir === 'up' ? [s.x - s.r, s.y - s.r, s.x + s.r, s.y] : s.dir === 'down' ? [s.x - s.r, s.y, s.x + s.r, s.y + s.r] : s.dir === 'left' ? [s.x - s.r, s.y - s.r, s.x, s.y + s.r] : [s.x, s.y - s.r, s.x + s.r, s.y + s.r];
    case 'quarter': return [s.corner.endsWith('l') ? s.x : s.x - s.r, s.corner.startsWith('t') ? s.y : s.y - s.r, s.corner.endsWith('l') ? s.x + s.r : s.x, s.corner.startsWith('t') ? s.y + s.r : s.y];
    case 'bar': case 'wedge': return [s.x, s.y, s.x + s.w, s.y + s.h];
    case 'dots': return [s.x - s.r, s.y - s.r, s.x + (s.cols - 1) * s.gap + s.r, s.y + (s.rows - 1) * s.gap + s.r];
    case 'arcs': return [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
  }
}

/** Every rule a cover must pass. Returns the list of problems, empty when it is good. */
export function check(cover) {
  const bad = [];
  if (!cover || typeof cover !== 'object') return ['not an object'];
  if (!PALETTE[cover.bg]) bad.push(`background "${cover.bg}" is not a palette color`);
  const shapes = Array.isArray(cover.shapes) ? cover.shapes : [];
  if (shapes.length < 2 || shapes.length > 5) bad.push(`${shapes.length} shapes, need 2 to 5`);
  for (const k of ['anchor', 'twist', 'idea']) if (typeof cover[k] !== 'string' || !cover[k].trim() || cover[k].length > 90) bad.push(`${k} must be named in a few words`);
  let covered = 0, widest = 0, edge = false, dashed = 0, longBars = 0;
  shapes.forEach((s, i) => {
    const at = `shape ${i + 1} (${s?.t})`;
    if (!s || !SHAPES.includes(s.t)) return bad.push(`${at}: unknown shape`);
    if (!PALETTE[s.c]) bad.push(`${at}: color "${s.c}" is not a palette color`);
    if (s.c === cover.bg) bad.push(`${at}: same color as the background`);
    else if (PALETTE[s.c] && ALLOWED[cover.bg] && !ALLOWED[cover.bg].includes(s.c)) bad.push(`${at}: ${s.c} is not allowed on ${cover.bg}`);
    const need = { circle: ['x', 'y', 'r'], ring: ['x', 'y', 'r', 'w'], half: ['x', 'y', 'r'], quarter: ['x', 'y', 'r'], bar: ['x', 'y', 'w', 'h'], dots: ['x', 'y', 'cols', 'rows', 'gap', 'r'], arcs: ['x', 'y', 'r', 'n', 'w'], wedge: ['x', 'y', 'w', 'h'] }[s.t];
    if (need.some((k) => !num(s[k]))) return bad.push(`${at}: needs numbers for ${need.join(', ')}`);
    if (['half', 'wedge'].includes(s.t) && !DIRS.includes(s.dir)) return bad.push(`${at}: dir must be one of ${DIRS.join(', ')}`);
    if (s.t === 'quarter' && !CORNERS.includes(s.corner)) return bad.push(`${at}: corner must be one of ${CORNERS.join(', ')}`);
    if ('r' in s && (s.r < 8 || s.r > 160)) bad.push(`${at}: radius out of range (8 to 160)`);
    // Nothing finer than 16 (8% of the square): it vanishes on a 76 px thumbnail.
    if (['bar', 'wedge'].includes(s.t) && (s.w < 16 || s.h < 16)) bad.push(`${at}: thinner than 16, too fine for a thumbnail`);
    if ((s.t === 'ring' && s.dash) || (s.t === 'dots' && num(s.missing))) dashed++;
    if (s.t === 'bar' && (s.w >= 170 || s.h >= 170)) longBars++;
    if (s.t === 'ring' && (s.w < 8 || s.w > s.r)) bad.push(`${at}: ring width out of range (8 or more)`);
    if (s.t === 'dots' && (s.cols < 1 || s.rows < 1 || s.cols * s.rows > 25 || s.gap < s.r * 2)) bad.push(`${at}: at most 25 dots, and they must not touch`);
    if (s.t === 'arcs' && (s.n < 2 || s.n > 4 || s.w < 8)) bad.push(`${at}: 2 to 4 arcs, each 8 or more wide`);
    const [x0, y0, x1, y1] = bounds(s);
    const seen = Math.max(0, Math.min(200, x1) - Math.max(0, x0)) * Math.max(0, Math.min(200, y1) - Math.max(0, y0));
    const area = Math.max(1, (x1 - x0) * (y1 - y0));
    if (seen / area < 0.35) bad.push(`${at}: mostly outside the frame`);
    covered += seen;
    // The anchor is big, and something reaches an edge, so a cover never floats in the middle.
    widest = Math.max(widest, Math.min(200, x1) - Math.max(0, x0), Math.min(200, y1) - Math.max(0, y0));
    if (x0 <= 0 || y0 <= 0 || x1 >= 200 || y1 >= 200) edge = true;
    if (seen >= 200 * 200 * 0.97 && ['bar', 'circle'].includes(s.t)) bad.push(`${at}: covers the whole frame`);
  });
  // Together the shapes must fill a fair part of the square, so a cover is never a few specks.
  if (shapes.length && covered < 200 * 200 * 0.22) bad.push('the shapes are too small to carry the cover');
  if (shapes.length && widest < 100) bad.push('the anchor must span at least half of the square');
  if (shapes.length && !edge) bad.push('at least one shape must touch or run off an edge');
  if (dashed > 1) bad.push('at most one dashed shape');
  if (longBars >= 3) bad.push('three or more full-length bars read as wallpaper, not an object');
  if (new Set(shapes.map((s) => s?.c)).size > 3) bad.push('more than three shape colors');
  return bad;
}

function draw(s) {
  const c = PALETTE[s.c];
  switch (s.t) {
    case 'circle': return `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${c}"/>`;
    case 'ring': return `<circle cx="${s.x}" cy="${s.y}" r="${r1(s.r - s.w / 2)}" fill="none" stroke="${c}" stroke-width="${s.w}"${s.dash ? ` stroke-dasharray="${r1(s.w * 1.4)} ${r1(s.w * 1.3)}"` : ''}/>`;
    case 'half': {
      const [ax, ay, bx, by, sweep] = { up: [s.x - s.r, s.y, s.x + s.r, s.y, 1], down: [s.x - s.r, s.y, s.x + s.r, s.y, 0], left: [s.x, s.y - s.r, s.x, s.y + s.r, 0], right: [s.x, s.y - s.r, s.x, s.y + s.r, 1] }[s.dir];
      return `<path d="M${ax} ${ay}A${s.r} ${s.r} 0 0 ${sweep} ${bx} ${by}Z" fill="${c}"/>`;
    }
    case 'quarter': {
      const dx = s.corner.endsWith('l') ? 1 : -1, dy = s.corner.startsWith('t') ? 1 : -1;
      return `<path d="M${s.x} ${s.y}L${s.x + dx * s.r} ${s.y}A${s.r} ${s.r} 0 0 ${dx * dy > 0 ? 1 : 0} ${s.x} ${s.y + dy * s.r}Z" fill="${c}"/>`;
    }
    case 'bar': return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="${c}"/>`;
    case 'wedge': {
      const p = { right: [[s.x, s.y], [s.x + s.w, s.y + s.h / 2], [s.x, s.y + s.h]], left: [[s.x + s.w, s.y], [s.x, s.y + s.h / 2], [s.x + s.w, s.y + s.h]], up: [[s.x, s.y + s.h], [s.x + s.w / 2, s.y], [s.x + s.w, s.y + s.h]], down: [[s.x, s.y], [s.x + s.w / 2, s.y + s.h], [s.x + s.w, s.y]] }[s.dir];
      return `<polygon points="${p.map((q) => q.join(',')).join(' ')}" fill="${c}"/>`;
    }
    case 'dots': {
      let out = '';
      for (let j = 0; j < s.rows; j++) for (let i = 0; i < s.cols; i++) {
        const n = j * s.cols + i, cx = s.x + i * s.gap, cy = s.y + j * s.gap;
        // One dot of the set may be missing: drawn as a dashed outline, or left out entirely.
        if (s.missing === n) out += `<circle cx="${cx}" cy="${cy}" r="${r1(s.r - 4)}" fill="none" stroke="${c}" stroke-width="8" stroke-dasharray="8 7"/>`;
        else out += `<circle cx="${cx}" cy="${cy}" r="${s.r}" fill="${c}"/>`;
      }
      return out;
    }
    case 'arcs': {
      let out = '';
      for (let k = 0; k < s.n; k++) {
        const r = s.r - k * (s.r / s.n);
        if (r > s.w) out += `<circle cx="${s.x}" cy="${s.y}" r="${r1(r - s.w / 2)}" fill="none" stroke="${c}" stroke-width="${s.w}"/>`;
      }
      return out;
    }
  }
}

/** The cover as the inside of an SVG, 200 by 200. Wrap it in a clipped <svg viewBox="0 0 200 200">. */
export function inner(cover) {
  return `<rect width="200" height="200" fill="${PALETTE[cover.bg]}"/>` + cover.shapes.map(draw).join('');
}
export function svg(cover, size = 200) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${size}" height="${size}">${inner(cover)}</svg>`;
}

/** The text color that reads on a cover's background. */
export const textOn = (cover) => (['ink', 'blue'].includes(cover.bg) ? PALETTE.paper : PALETTE.ink);

const FORMAT =
  'Shapes, on a 200 by 200 square, numbers in multiples of 10 where you can: {"t":"circle","x","y","r","c"}, {"t":"ring","x","y","r","w","c","dash":true|false}, ' +
  '{"t":"half","x","y","r","dir":"up|down|left|right","c"} (a half disc, flat side through x,y), {"t":"quarter","x","y","r","corner":"tl|tr|bl|br","c"}, ' +
  '{"t":"bar","x","y","w","h","c"} (x,y is its top left), {"t":"wedge","x","y","w","h","dir","c"} (a triangle pointing dir), ' +
  '{"t":"dots","x","y","cols","rows","gap","r","c","missing": index or null} (a small grid of dots; the missing one is drawn dashed), {"t":"arcs","x","y","r","n","w","c"} (n concentric rings). Later shapes are drawn on top.\n';
const EXAMPLES =
  '{"anchor":"coconut shell","twist":"something small and bright hiding between the halves","idea":"two black halves closing on a yellow dot, on a seabed","bg":"blue","shapes":[{"t":"half","x":100,"y":86,"r":76,"dir":"up","c":"ink"},{"t":"half","x":100,"y":110,"r":76,"dir":"down","c":"ink"},{"t":"circle","x":100,"y":98,"r":11,"c":"yellow"},{"t":"bar","x":0,"y":178,"w":200,"h":22,"c":"lilac"}]}\n' +
  '{"anchor":"coin","twist":"a red nightgown where the face should be","idea":"a huge black coin with a red triangle on it, a small coin rolling away","bg":"yellow","shapes":[{"t":"circle","x":124,"y":96,"r":84,"c":"ink"},{"t":"wedge","x":96,"y":48,"w":56,"h":86,"dir":"up","c":"vermilion"},{"t":"circle","x":22,"y":176,"r":12,"c":"ink"}]}\n' +
  '{"anchor":"manhole","twist":"a yellow jaw sliding out from under the street","idea":"a manhole cover above a black street with a jaw in it","bg":"vermilion","shapes":[{"t":"circle","x":100,"y":76,"r":58,"c":"ink"},{"t":"dots","x":72,"y":48,"cols":3,"rows":3,"gap":28,"r":8,"c":"paper","missing":null},{"t":"bar","x":0,"y":150,"w":200,"h":50,"c":"ink"},{"t":"wedge","x":24,"y":160,"w":120,"h":28,"dir":"right","c":"yellow"}]}\n';
const OUTPUT = (bg) => 'Give {"anchor": "one noun", "twist": "one phrase", "idea": "one line", "bg": "' + bg + '", "shapes": [...]}. Do not reuse the examples.';

/**
 * The full brief: the design agent's steps (anchor, reduce, twist, colors, compose, never, self-check), with
 * the background filled in by code. About 900 tokens.
 */
export const coverBrief = (bg) =>
  'COVER. Also design the story\'s cover as "cover": a square of flat geometric shapes in the spirit of Bauhaus posters. It always appears beside the title, so it does not ' +
  'have to tell the story. It has to agree with the title, so a reader thinks "oh, of course" once they have read both.\n' +
  '1. ANCHOR. Name the one concrete, physical object at the heart of the title or hook: a bridge, a manhole, a throne, a barrel, a moon, a coin. A thing you could photograph, ' +
  'never a mood, an idea or a process. Choose the object whose outline is most recognisable in simple shapes.\n' +
  '2. REDUCE it to 1 or 2 primitives. Bridge = concentric arcs. Manhole = a circle with a dot grid. Throne = a bar with a seat. Moon = a large circle. Barrel = a circle with a ring. If it cannot be built from 2 primitives, choose another anchor.\n' +
  '3. TWIST. Pliny stories are strange, and the cover shows that with exactly one thing that is wrong: something missing, extra, the wrong color, or in the wrong place. A row of dots with one drained to an outline (a fish without red blood). ' +
  'Two thrones, one empty and dashed (a dead pope on trial). A yellow jaw sliding out from under a manhole (sewer alligators).\n' +
  `4. COLORS. The background is ${bg}, already chosen. On it you may use only: ${ALLOWED[bg].join(', ')}. At most 3 shape colors. The anchor is usually ` +
  `${bg === 'ink' ? 'paper or the brightest color' : 'ink'}. The twist gets the accent.\n` +
  '5. COMPOSE. 2 to 5 shapes: the anchor, at most one supporting shape, the twist, at most one small accent. The anchor owns the square: at least half its width, usually running off an edge. ' +
  'Small floating objects are not allowed. Use scale contrast: one large form and one small accent, never several medium shapes of similar size. You may add a ground: a band of a second color ' +
  'across the bottom, or a horizon line, which makes a scene. Balance the weight: if the anchor sits right, the accent sits left. Arcs, rings, half discs and quarters read better than bars: ' +
  'use bars only when the anchor is genuinely straight (a post, a rail, a table). Nothing finer than 16: smaller dots, gaps and strokes vanish at thumbnail size. At most one dashed shape.\n' +
  'NEVER: letters, numbers, faces, hands or realistic drawings. Patterns that fill the frame (stripes, checks, rows of bars), which read as wallpaper. Charts, stairs or bar graphs, unless the story is about one. A single centred circle with nothing else.\n' +
  'CHECK before answering: would someone who has read the title recognise the anchor? Is the twist one phrase? Shrunk to a 76 px square, is the anchor still clear? If not, redesign.\n' +
  FORMAT + 'Three covers at the weight wanted:\n' + EXAMPLES + OUTPUT(bg);

/**
 * The short brief: only what code cannot check. Everything measurable (colors, sizes, edges, the clear
 * corner, shape count) is left to check(), which rejects a cover that breaks it. About 500 tokens.
 */
export const coverBriefShort = (bg) =>
  'COVER. Also design the story\'s cover as "cover": flat Bauhaus shapes that agree with the title, so a reader thinks "oh, of course". ' +
  'Anchor: the one physical object at the heart of the title, reduced to 1 or 2 big primitives (bridge = arcs, manhole = circle with dots, throne = bar with a seat). ' +
  'Twist: exactly one thing wrong with it: missing, extra, the wrong color or in the wrong place. Nothing else: no patterns, charts, letters or faces.\n' +
  `Background ${bg} (already chosen). Shape colors: ${ALLOWED[bg].join(', ')}. 2 to 5 shapes. The anchor owns the square: ${bg === 'ink' ? 'bright' : 'usually ink'}, at least half the width, running off an edge. ` +
  'One large form and one small accent, never several medium shapes. A ground band across the bottom is welcome. Curves (half discs, rings, arcs) over bars unless the thing is straight. Nothing finer than 16.\n' +
  FORMAT + 'Examples:\n' + EXAMPLES + OUTPUT(bg);
