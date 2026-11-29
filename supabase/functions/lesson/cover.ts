// A story's own cover, designed by the planner in the same call that plans the story.
//
// The model never draws. It returns a short list of flat shapes on a 300 by 300 square, in the
// style of Jeff's thirty stock backgrounds: the story's subject as a bold pictogram, plus one
// small accent. This file writes that part of the planner's brief and checks what comes back.
// A cover that fails a check is dropped, and the app shows one of the thirty as it always has.
// The app draws the shapes (src/components/storyCover.ts), so the two files must name the same shapes.

export const COVER_COLORS = ["ink", "vermilion", "yellow", "blue", "lilac", "paper", "coral"] as const;
export type CoverColor = (typeof COVER_COLORS)[number];
export type CoverShape = { t: string; c: CoverColor; [key: string]: unknown };
export type Cover = { bg: CoverColor; anchor: string; twist: string; shapes: CoverShape[] };

const SIZE = 300;
/** The numbers each shape needs. */
const NEED: Record<string, string[]> = {
  circle: ["x", "y", "r"], ring: ["x", "y", "r", "w"], arcs: ["x", "y", "r", "n", "step", "w"], half: ["x", "y", "r"], bow: ["x", "y", "r", "w"],
  quarter: ["x", "y", "r"], bar: ["x", "y", "w", "h"], door: ["x", "y", "w", "h"], orbit: ["x", "y", "rx", "ry", "w"], star: ["x", "y", "r", "r2", "n"],
  dots: ["x", "y", "cols", "rows", "gap", "r"], rules: ["x", "y", "len", "n", "gap", "w"], line: ["x1", "y1", "x2", "y2", "w"], frames: ["x", "y", "s", "n", "step", "w", "rot"], poly: [],
};
const SIDES = ["up", "down", "left", "right"];
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 2000;
const round = (v: number) => Math.round(v * 10) / 10;

/** The background, chosen from the story's id so it never changes. Paper is left out: a paper card vanishes on the app's paper page. */
export function coverBackground(id: string): CoverColor {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (["vermilion", "yellow", "blue", "ink", "coral", "lilac"] as const)[h % 6];
}

/** The box a shape covers. */
function bounds(s: any): [number, number, number, number] {
  switch (s.t) {
    case "circle": case "star": return [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r];
    case "ring": case "arcs": { const r = s.r + s.w / 2; return [s.x - r, s.y - r, s.x + r, s.y + r]; }
    case "orbit": { const r = Math.max(s.rx, s.ry) + s.w / 2; return [s.x - r, s.y - r, s.x + r, s.y + r]; }
    case "half": case "bow": {
      const r = s.r + (s.t === "bow" ? s.w / 2 : 0);
      return s.dir === "up" ? [s.x - r, s.y - r, s.x + r, s.y] : s.dir === "down" ? [s.x - r, s.y, s.x + r, s.y + r] : s.dir === "left" ? [s.x - r, s.y - r, s.x, s.y + r] : [s.x, s.y - r, s.x + r, s.y + r];
    }
    case "quarter": return [s.q.endsWith("l") ? s.x - s.r : s.x, s.q.startsWith("t") ? s.y - s.r : s.y, s.q.endsWith("l") ? s.x : s.x + s.r, s.q.startsWith("t") ? s.y : s.y + s.r];
    case "bar": case "door": return [s.x, s.y, s.x + s.w, s.y + s.h];
    case "dots": return [s.x - s.r, s.y - s.r, s.x + (s.cols - 1) * s.gap + s.r, s.y + (s.rows - 1) * s.gap + s.r];
    case "rules": return s.dir === "v" ? [s.x - s.w / 2, s.y, s.x + (s.n - 1) * s.gap + s.w / 2, s.y + s.len] : [s.x, s.y - s.w / 2, s.x + s.len, s.y + (s.n - 1) * s.gap + s.w / 2];
    case "line": return [Math.min(s.x1, s.x2) - s.w / 2, Math.min(s.y1, s.y2) - s.w / 2, Math.max(s.x1, s.x2) + s.w / 2, Math.max(s.y1, s.y2) + s.w / 2];
    case "frames": { const h = (s.s / 2) * 1.3; return [s.x - h, s.y - h, s.x + h, s.y + h]; }
    default: return [Math.min(...s.p.map((q: number[]) => q[0])), Math.min(...s.p.map((q: number[]) => q[1])), Math.max(...s.p.map((q: number[]) => q[0])), Math.max(...s.p.map((q: number[]) => q[1]))];
  }
}

/** A form with real mass. Thin outlines, small dots and hairlines are decoration: they vanish at thumbnail size. */
const solid = (s: any) =>
  ["circle", "half", "quarter", "bar", "poly", "star", "door"].includes(s.t) || (["ring", "bow"].includes(s.t) && s.w >= 24) || (s.t === "dots" && s.r >= 10) || (s.t === "rules" && s.w >= 12);

/**
 * Checks the planner's cover and returns it cleaned, with only the fields the app draws.
 * Returns the problems instead when it breaks a rule, and nothing at all when the planner passed.
 */
export function readCover(raw: unknown, id: string): { cover: Cover | null; problems: string[] } {
  if (!raw || typeof raw !== "object") return { cover: null, problems: [] };
  const given = raw as Record<string, unknown>;
  // The planner may pass: an idea or a question has nothing to draw, and a stock cover serves it better.
  if (given.anchor === null || !Array.isArray(given.shapes)) return { cover: null, problems: [] };
  const bg = coverBackground(id);
  const problems: string[] = [];
  const shapes: CoverShape[] = [];
  let anchor = false;
  if (given.shapes.length < 2 || given.shapes.length > 7) problems.push(`${given.shapes.length} shapes, need 2 to 7`);
  (given.shapes as any[]).slice(0, 7).forEach((s, i) => {
    const at = `shape ${i + 1} (${s?.t})`;
    if (!s || !NEED[s.t]) return problems.push(`${at}: unknown shape`);
    if (!COVER_COLORS.includes(s.c)) return problems.push(`${at}: unknown color`);
    // The background color cuts a hole in what is under it (a furnace door, a window), so it needs something under it.
    if (s.c === bg && i === 0) problems.push(`${at}: the first shape is the background color`);
    if (NEED[s.t].some((k) => !num(s[k]))) return problems.push(`${at}: missing numbers`);
    if (s.t === "poly" && !(Array.isArray(s.p) && s.p.length >= 3 && s.p.length <= 6 && s.p.every((q: unknown) => Array.isArray(q) && num(q[0]) && num(q[1])))) return problems.push(`${at}: needs 3 to 6 points`);
    if (["half", "bow"].includes(s.t) && !SIDES.includes(s.dir)) return problems.push(`${at}: no direction`);
    if (s.t === "quarter" && !["tl", "tr", "bl", "br"].includes(s.q)) return problems.push(`${at}: no quadrant`);
    if (s.t === "rules" && !["h", "v"].includes(s.dir)) return problems.push(`${at}: no direction`);
    if ("w" in s && s.t !== "bar" && s.t !== "door" && s.w < 2) problems.push(`${at}: thinner than 2`);
    if (s.t === "dots" && !(s.cols >= 1 && s.rows >= 1 && s.cols * s.rows <= 60)) return problems.push(`${at}: 1 to 60 dots`);
    if (["arcs", "rules", "frames"].includes(s.t) && !(s.n >= 1 && s.n <= 8)) return problems.push(`${at}: 1 to 8 of them`);
    if (s.t === "star" && !(s.n >= 3 && s.n <= 16)) return problems.push(`${at}: 3 to 16 points`);
    const [x0, y0, x1, y1] = bounds(s);
    const w = Math.max(0, Math.min(SIZE, x1) - Math.max(0, x0)), h = Math.max(0, Math.min(SIZE, y1) - Math.max(0, y0));
    if ((w * h) / Math.max(1, (x1 - x0) * (y1 - y0)) < 0.2) problems.push(`${at}: almost all outside the square`);
    if (s.c !== bg && solid(s) && Math.max(w, h) >= SIZE * 0.4) anchor = true;
    // Only what the app draws is kept, as plain numbers.
    const clean: CoverShape = { t: s.t, c: s.c };
    for (const k of NEED[s.t]) clean[k] = round(s[k]);
    if (s.t === "poly") clean.p = s.p.map((q: number[]) => [round(q[0]), round(q[1])]);
    if (s.dir) clean.dir = s.dir;
    if (s.q) clean.q = s.q;
    if (s.t === "orbit") { clean.rot = num(s.rot) ? round(s.rot) : 0; clean.dotted = s.dotted === true; }
    if (s.t === "dots" && num(s.r2)) clean.r2 = round(s.r2);
    shapes.push(clean);
  });
  if (!anchor) problems.push("no big solid form: thin lines alone do not read at thumbnail size");
  if (new Set(shapes.filter((s) => s.c !== bg).map((s) => s.c)).size > 4) problems.push("more than four colors");
  if (problems.length) return { cover: null, problems };
  return { cover: { bg, anchor: String(given.anchor ?? "").slice(0, 80), twist: String(given.twist ?? "").slice(0, 120), shapes }, problems };
}

/** The cover's part of the planner's brief. Added after the story plan's own instructions. */
export function coverBrief(id: string): string {
  const bg = coverBackground(id);
  return (
    '\n\nCOVER. Also add a top-level "cover" to the JSON: the story\'s cover, as a short list of flat shapes. ' +
    "Draw the story's SUBJECT as a bold pictogram, the way a mid-century poster would: the one animal, object or place at the heart of the story, " +
    "assembled from 2 to 5 big flat primitives so its silhouette is recognizable at a glance (an emu is a half disc body, a bar neck, a circle head and a triangle beak; " +
    "a bridge is two towers, a deck and a hanging arc; a planet is a disc with a dotted orbit around it). " +
    "NEVER draw a person or any part of a body: flat shapes cannot carry them. When the story is about a person, draw the place, object or symbol it turns on instead " +
    "(an actress who ran a bank: the bank, a pediment on columns; a man who made music: a musical note; a doctor in a coffin: the coffin). " +
    "Animals are welcome: give one a clear side-on silhouette with its one telling feature (a long neck, a snout full of teeth, curling arms). " +
    'If the story has nothing physical worth drawing (an idea, a force, a question), give "cover": {"anchor": null} and a stock cover is used. ' +
    "Then add ONE small accent for the TWIST, the strange thing in the story (three dots for bullets, a star for a glow). 3 to 7 shapes in all.\n" +
    "Make the figure huge: it spans at least half the square and is cropped by an edge or corner. Its parts touch or overlap so they read as one thing. " +
    "The figure is solid forms that read at thumbnail size, never thin lines; thin lines and dotted paths are decoration only. Nothing smaller than 6 across. No letters, no faces, no fine detail.\n" +
    `The background is ${bg}, already chosen. Other colors: ${COVER_COLORS.filter((c) => c !== bg).join(", ")}. At most 3, with the figure mostly one color. ` +
    `A shape colored ${bg} cuts a hole in the shapes under it (a doorway, a window).\n` +
    "Shapes, on a 300 by 300 square (x right, y down); they may run past the edges, which crops them. c is a color name. Later shapes are drawn on top.\n" +
    '{"t":"circle","x","y","r","c"} · {"t":"ring","x","y","r","w","c"} outline of width w · {"t":"arcs","x","y","r","n","step","w","c"} n concentric outlines, the largest of radius r, each step smaller · ' +
    '{"t":"half","x","y","r","dir":"up|down|left|right","c"} half disc bulging dir, flat side through x,y · {"t":"bow","x","y","r","w","dir","c"} half ring, a thick arch · ' +
    '{"t":"quarter","x","y","r","q":"tl|tr|bl|br","c"} quarter disc with its corner at x,y, filling that quadrant · {"t":"bar","x","y","w","h","c"} · {"t":"door","x","y","w","h","c"} bar with a round top · ' +
    '{"t":"orbit","x","y","rx","ry","w","rot":degrees,"dotted":true|false,"c"} ellipse outline, a path around something · {"t":"poly","p":[[x,y],[x,y],[x,y]],"c"} 3 to 6 points · ' +
    '{"t":"star","x","y","r","r2","n","c"} n points, outer r, inner r2 · {"t":"dots","x","y","cols","rows","gap","r","c"} grid of dots from its top-left dot · ' +
    '{"t":"rules","x","y","len","n","gap","w","dir":"h|v","c"} n parallel lines or bars · {"t":"line","x1","y1","x2","y2","w","c"} · {"t":"frames","x","y","s","n","step","w","rot","c"} n nested square outlines.\n' +
    "Two covers in the house style:\n" +
    'Australia\'s Great Emu War: {"anchor":"emu","twist":"three bullets that miss","bg":"vermilion","shapes":[{"t":"half","x":105,"y":262,"r":120,"dir":"up","c":"ink"},{"t":"bar","x":176,"y":55,"w":18,"h":150,"c":"ink"},{"t":"circle","x":185,"y":45,"r":24,"c":"ink"},{"t":"poly","p":[[205,33],[252,45],[205,57]],"c":"yellow"},{"t":"dots","x":224,"y":122,"cols":3,"rows":1,"gap":25,"r":7,"c":"paper"}]}\n' +
    'The needles America put in orbit: {"anchor":"planet","twist":"a ring of needles around it","bg":"ink","shapes":[{"t":"orbit","x":150,"y":140,"rx":150,"ry":72,"w":9,"rot":-22,"dotted":true,"c":"yellow"},{"t":"circle","x":150,"y":140,"r":78,"c":"blue"},{"t":"circle","x":38,"y":30,"r":13,"c":"vermilion"}]}\n' +
    `Give "cover": {"anchor": "the subject, one noun", "twist": "one phrase", "bg": "${bg}", "shapes": [...]}.`
  );
}
