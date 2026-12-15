// A story's own cover, drawn from the short list of shapes the server keeps for it.
//
// The planner designs the cover when it plans the story (supabase/functions/lesson/cover.ts), and the
// server keeps only covers that pass its drawing rules. Here the shapes become the same kind of
// drawing as Jeff's thirty stock backgrounds: 684 by 300, artwork in the right-hand square, so every
// place that shows a stock background can show a story's own cover with no other change.
import type { CardBackground } from '@/components/cardBackgrounds';

export type CoverShape = { t: string; c: string; [key: string]: any };
export type Cover = { bg: string; shapes: CoverShape[]; /** A finished drawing on a 200 by 200 square, shown as it is. A story that has one uses it, and its shapes are left empty. */ svg?: string };

const PALETTE: Record<string, string> = { ink: '#17191B', vermilion: '#FF5438', yellow: '#EFFF00', blue: '#2447FF', lilac: '#8D82FF', paper: '#F7F7F4', coral: '#FF8068' };
const SIDE = 300;
const LEFT = 684 - SIDE;
const r1 = (v: number) => Math.round(v * 10) / 10;

/** The two ends and the sweep of a half circle bulging toward `dir`. */
function halfArc(s: CoverShape): [number, number, number, number, number] {
  if (s.dir === 'up') return [s.x - s.r, s.y, s.x + s.r, s.y, 1];
  if (s.dir === 'down') return [s.x - s.r, s.y, s.x + s.r, s.y, 0];
  if (s.dir === 'left') return [s.x, s.y - s.r, s.x, s.y + s.r, 0];
  return [s.x, s.y - s.r, s.x, s.y + s.r, 1];
}

function draw(s: CoverShape): string {
  const c = PALETTE[s.c] ?? PALETTE.ink;
  // On a wide card the square's left edge is not an edge, so a bar or line that ran off it carries on.
  const far = 420;
  switch (s.t) {
    case 'circle': return `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="${c}"/>`;
    case 'ring': return `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="none" stroke="${c}" stroke-width="${s.w}"/>`;
    case 'arcs': { let o = ''; for (let k = 0; k < s.n; k++) { const r = s.r - k * s.step; if (r > 0) o += `<circle cx="${s.x}" cy="${s.y}" r="${r}" fill="none" stroke="${c}" stroke-width="${s.w}"/>`; } return o; }
    case 'orbit': return `<ellipse cx="${s.x}" cy="${s.y}" rx="${s.rx}" ry="${s.ry}" fill="none" stroke="${c}" stroke-width="${s.w}"${s.dotted ? ` stroke-linecap="round" stroke-dasharray="0.1 ${r1(s.w * 2.6)}"` : ''}${s.rot ? ` transform="rotate(${s.rot} ${s.x} ${s.y})"` : ''}/>`;
    case 'half': { const [ax, ay, bx, by, sw] = halfArc(s); return `<path d="M${ax} ${ay}A${s.r} ${s.r} 0 0 ${sw} ${bx} ${by}Z" fill="${c}"/>`; }
    case 'bow': { const [ax, ay, bx, by, sw] = halfArc(s); return `<path d="M${ax} ${ay}A${s.r} ${s.r} 0 0 ${sw} ${bx} ${by}" fill="none" stroke="${c}" stroke-width="${s.w}"/>`; }
    case 'quarter': { const dx = s.q.endsWith('l') ? -1 : 1, dy = s.q.startsWith('t') ? -1 : 1; return `<path d="M${s.x} ${s.y}L${s.x + dx * s.r} ${s.y}A${s.r} ${s.r} 0 0 ${dx * dy > 0 ? 1 : 0} ${s.x} ${s.y + dy * s.r}Z" fill="${c}"/>`; }
    case 'bar': { const x = s.x <= 0 ? s.x - far : s.x; return `<rect x="${x}" y="${s.y}" width="${s.w + (s.x - x)}" height="${s.h}" fill="${c}"/>`; }
    case 'door': { const r = s.w / 2; return `<path d="M${s.x} ${s.y + s.h}V${s.y + r}A${r} ${r} 0 0 1 ${s.x + s.w} ${s.y + r}V${s.y + s.h}Z" fill="${c}"/>`; }
    case 'poly': return `<polygon points="${s.p.map((q: number[]) => q.join(',')).join(' ')}" fill="${c}"/>`;
    case 'star': { const pts: string[] = []; for (let k = 0; k < s.n * 2; k++) { const a = (Math.PI * k) / s.n - Math.PI / 2, r = k % 2 ? s.r2 : s.r; pts.push(`${r1(s.x + r * Math.cos(a))},${r1(s.y + r * Math.sin(a))}`); } return `<polygon points="${pts.join(' ')}" fill="${c}"/>`; }
    case 'dots': {
      let o = '';
      for (let j = 0; j < s.rows; j++) for (let i = 0; i < s.cols; i++) {
        const r = typeof s.r2 === 'number' && s.cols > 1 ? s.r + ((s.r2 - s.r) * i) / (s.cols - 1) : s.r;
        o += `<circle cx="${s.x + i * s.gap}" cy="${s.y + j * s.gap}" r="${r1(r)}" fill="${c}"/>`;
      }
      return o;
    }
    case 'rules': {
      let o = '';
      for (let k = 0; k < s.n; k++) {
        if (s.dir === 'v') o += `<rect x="${r1(s.x + k * s.gap - s.w / 2)}" y="${s.y}" width="${s.w}" height="${s.len}" fill="${c}"/>`;
        else { const x = s.x <= 0 ? s.x - far : s.x; o += `<rect x="${x}" y="${r1(s.y + k * s.gap - s.w / 2)}" width="${s.len + (s.x - x)}" height="${s.w}" fill="${c}"/>`; }
      }
      return o;
    }
    case 'line': {
      const flat = s.y1 === s.y2;
      const x1 = flat && s.x1 <= 0 ? s.x1 - far : s.x1, x2 = flat && s.x2 <= 0 ? s.x2 - far : s.x2;
      return `<line x1="${x1}" y1="${s.y1}" x2="${x2}" y2="${s.y2}" stroke="${c}" stroke-width="${s.w}"/>`;
    }
    case 'frames': { let o = ''; for (let k = 0; k < s.n; k++) { const z = s.s - k * s.step; if (z > 0) o += `<rect x="${r1(s.x - z / 2)}" y="${r1(s.y - z / 2)}" width="${z}" height="${z}" fill="none" stroke="${c}" stroke-width="${s.w}" transform="rotate(${s.rot} ${s.x} ${s.y})"/>`; } return o; }
    default: return '';
  }
}

const made = new Map<string, CardBackground>();

/**
 * A story's cover as a background, or nothing when the story has none or it cannot be drawn,
 * in which case the caller falls back to a stock background.
 */
export function coverBackground(id: string, cover: Cover | null | undefined): CardBackground | undefined {
  if (!cover || !PALETTE[cover.bg]) return undefined;
  const finished = typeof cover.svg === 'string' && cover.svg.length > 0;
  if (!finished && (!Array.isArray(cover.shapes) || cover.shapes.length === 0)) return undefined;
  const known = made.get(id);
  if (known) return known;
  try {
    const background = PALETTE[cover.bg];
    const xml =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 684 ${SIDE}" width="684" height="${SIDE}" preserveAspectRatio="xMidYMid slice">` +
      `<rect width="684" height="${SIDE}" fill="${background}"/>` +
      // A finished drawing is 200 square. It is scaled to the same right-hand square the shapes use, and kept inside it.
      (finished
        ? `<defs><clipPath id="cover-square"><rect width="200" height="200"/></clipPath></defs><g transform="translate(${LEFT} 0) scale(${SIDE / 200})" clip-path="url(#cover-square)">${cover.svg}</g>`
        : `<g transform="translate(${LEFT} 0)">${cover.shapes.map(draw).join('')}</g>`) +
      '</svg>';
    // Ink and blue carry paper text. Every other background carries ink, as the stock ones do.
    const drawn: CardBackground = { id: 0, background, text: cover.bg === 'ink' || cover.bg === 'blue' ? PALETTE.paper : PALETTE.ink, xml };
    made.set(id, drawn);
    return drawn;
  } catch {
    return undefined;
  }
}
