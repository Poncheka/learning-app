// A story's cover, drawn by a small model call once the story is ready. The method is brand/covers/README.md: one
// object, one twist, flat shapes in the six brand colours, no text. Nobody approves a cover. So everything here is
// strict: a drawing is kept only if every element, attribute and colour is on the short list below, and it is
// written out again from what was read, never copied through. Anything else, and the story keeps a stock background.

const HEX: Record<string, string> = { "#17191B": "ink", "#FF5438": "vermilion", "#EFFF00": "yellow", "#2447FF": "blue", "#8D82FF": "lilac", "#F7F7F4": "paper" };
const SHAPES = new Set(["rect", "circle", "ellipse", "polygon", "path"]);
const ATTRS = new Set(["x", "y", "width", "height", "rx", "ry", "cx", "cy", "r", "d", "points", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "fill-opacity", "opacity", "transform"]);
const MIN_SHAPES = 3, MAX_SHAPES = 14, MAX_LENGTH = 6000;

export type DrawnCover = { bg: string; svg: string };

/** Reads a model's drawing. Returns the cover, rebuilt from its parts, or the reason it was turned down. */
export function readCoverSvg(raw: unknown): DrawnCover | { error: string } {
  if (typeof raw !== "string") return { error: "cover_svg must be a string of SVG" };
  const text = raw.trim();
  if (text.length > MAX_LENGTH) return { error: "the drawing is too long: use fewer, simpler shapes" };
  const whole = text.match(/^<svg\b([^<>]*)>([\s\S]*)<\/svg>$/);
  if (!whole) return { error: "return exactly one <svg>...</svg> element and nothing else" };
  if (!/viewBox\s*=\s*"0 0 200 200"/.test(whole[1])) return { error: 'the svg must have viewBox="0 0 200 200"' };
  const tag = /<([a-zA-Z]+)\b([^<>]*?)\/?>(?:\s*<\/\1>)?/g;
  if (whole[2].replace(tag, "").trim() !== "") return { error: "only shape elements are allowed, with no text or groups between them" };
  const out: string[] = [];
  let bg = "";
  for (const found of whole[2].matchAll(tag)) {
    const name = found[1];
    if (!SHAPES.has(name)) return { error: `<${name}> is not allowed: use only rect, circle, ellipse, polygon and path` };
    const pair = /([a-zA-Z-]+)\s*=\s*"([^"]*)"/g;
    if (found[2].replace(pair, "").trim() !== "") return { error: `<${name}> has something that is not a plain attribute` };
    const kept: string[] = [];
    const has: Record<string, string> = {};
    for (const [, key, value] of found[2].matchAll(pair)) {
      if (!ATTRS.has(key)) return { error: `the attribute "${key}" is not allowed` };
      if (!/^[-0-9a-zA-Z#.,() %]*$/.test(value) || /url|href|script/i.test(value)) return { error: `the value of "${key}" is not allowed` };
      let v = value.trim();
      if (key === "fill" || key === "stroke") {
        v = v.toLowerCase() === "none" ? "none" : v.toUpperCase();
        if (v !== "none" && !HEX[v]) return { error: `the colour ${value} is not one of the six brand colours` };
      }
      has[key] = v;
      kept.push(`${key}="${v}"`);
    }
    if (out.length === 0) {
      // The first shape is the background: the whole square, in one of the six colours.
      if (name !== "rect" || has.width !== "200" || has.height !== "200" || !HEX[has.fill] || Number(has.x ?? 0) !== 0 || Number(has.y ?? 0) !== 0) return { error: 'the first shape must be <rect width="200" height="200" fill="..."/> in a brand colour' };
      bg = HEX[has.fill];
    }
    out.push(`<${name} ${kept.join(" ")}/>`);
  }
  if (out.length < MIN_SHAPES || out.length > MAX_SHAPES) return { error: `use ${MIN_SHAPES} to ${MAX_SHAPES} shapes: there are ${out.length}` };
  return { bg, svg: out.join("") };
}

// Three covers from the hand-drawn set, chosen to differ from each other.
const EXAMPLES = [
  { noun: "eyes", twist: "one huge, one tiny", cover_svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#17191B"/><circle cx="76" cy="96" r="50" fill="#EFFF00"/><circle cx="82" cy="100" r="20" fill="#17191B"/><circle cx="152" cy="112" r="18" fill="#2447FF"/><circle cx="154" cy="114" r="7" fill="#17191B"/><rect x="0" y="178" width="200" height="22" fill="#8D82FF"/></svg>' },
  { noun: "house", twist: "a border runs through it", cover_svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#F7F7F4"/><path d="M40 180V92L100 44V180Z" fill="#FF5438"/><path d="M100 44L160 92V180H100Z" fill="#2447FF"/><rect x="84" y="130" width="32" height="50" fill="#17191B"/><path d="M100 8V196" fill="none" stroke="#17191B" stroke-width="4" stroke-linecap="round" stroke-dasharray="8 8"/></svg>' },
  { noun: "stopwatch", twist: "less than a full sweep", cover_svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#2447FF"/><rect x="90" y="22" width="20" height="16" fill="#F7F7F4"/><circle cx="100" cy="112" r="68" fill="#F7F7F4"/><path d="M100 112L100 54A58 58 0 1 1 56.9 150.8Z" fill="#FF5438"/><circle cx="100" cy="112" r="7" fill="#17191B"/><rect x="146" y="40" width="16" height="12" fill="#F7F7F4" transform="rotate(40 154 46)"/></svg>' },
];

export const COVER_BRIEF =
  "Draw a square cover for a Pliny story as SVG.\n\n" +
  "Method:\n" +
  "1. Name the one concrete object at the centre of this story (the noun).\n" +
  "2. Name what is strange about it (the twist).\n" +
  "3. Draw the noun in the state that shows the twist, big, as flat shapes. If the twist cannot be drawn, draw the noun in the state the story is about: broken, reversed, missing, doubled, hidden, tiny or enormous.\n\n" +
  "Rules:\n" +
  '- <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">, then shapes only: rect, circle, ellipse, polygon, path. 3 to 14 shapes, each a self-closing element. No groups.\n' +
  '- Colours only: #17191B #FF5438 #EFFF00 #2447FF #8D82FF #F7F7F4. One background colour (the first shape is <rect width="200" height="200" fill="..."/>), one accent colour for the twist.\n' +
  "- The hero fills 50 to 80% of the canvas. Cropping it at the edges is fine: big and cropped beats small and complete.\n" +
  "- It must read at 76 pixels wide, the size of a list thumbnail.\n" +
  "- Flat. No text, letters, numbers, gradients, filters, images, logos, brands, faces or real people. People are a circle head and a rounded body.\n" +
  "- Do not add facts the title does not state: no religious symbols, dates, flags or numbers.\n" +
  "- Sensitive stories (deaths, attacks, slavery, abuse, crime victims) show an object or a place, never victims, injuries or violence.\n" +
  "- Avoid transparent yellow over #17191B or #FF5438, and small lilac details on blue.\n\n" +
  'Return JSON only: {"noun": "...", "twist": "...", "cover_svg": "<svg ...>...</svg>"}\n\n' +
  "Examples:\n" + EXAMPLES.map((e) => JSON.stringify(e)).join("\n");

/** What the model is told about one story. `used` is the backgrounds this topic's other covers already have. */
export function coverInput(title: string, topic: string | null, firstParagraph: string, used: string[], problem?: string): string {
  const names: Record<string, string> = { ink: "#17191B", vermilion: "#FF5438", yellow: "#EFFF00", blue: "#2447FF", lilac: "#8D82FF", paper: "#F7F7F4" };
  return (
    `Story title: ${title}\nTopic: ${topic ?? "none"}\nFirst paragraph: ${firstParagraph}\n` +
    (used.length ? `Backgrounds this topic's other covers already use, most used first: ${used.map((u) => names[u] ?? u).join(", ")}. Choose one it uses least.\n` : "") +
    (problem ? `\nYour last drawing was turned down: ${problem}. Draw it again, following every rule.\n` : "")
  );
}
