// A story's own cover, drawn from the short list of shapes the server keeps for it. This is the same drawing
// the app does (src/components/storyCover.ts), so a Reel shows the artwork the story's card shows. The shapes
// are laid out on a 300 by 300 square, which sits at x 384 to 684 of the card, as the stock backgrounds do.
export type CoverShape = { t: string; c: string; [key: string]: any };
export type Cover = { bg: string; shapes: CoverShape[]; shapes_full?: CoverShape[]; /** A finished drawing on a 200 by 200 square. */ svg?: string };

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
  // On the app's wide card a bar or line that ran off the square's left edge carries on across the card. A video
  // frame is upright and the name sits to the artwork's left, so here it ends where it was drawn.
  const far = 0;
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

/** A cover as artwork: its background, its text color and its shapes as SVG. Nothing when it cannot be drawn. */
export function coverArt(cover: Cover | null | undefined): { bg: string; text: string; inner: string } | undefined {
  // The full-size drawing is used when the card's was shrunk into its corner to keep clear of the title.
  // A finished drawing is used as it is, scaled to the square the stock artwork sits in.
  if (cover && PALETTE[cover.bg] && typeof cover.svg === 'string' && cover.svg.length > 0) {
    return { bg: PALETTE[cover.bg], text: cover.bg === 'ink' || cover.bg === 'blue' ? PALETTE.paper : PALETTE.ink, inner: `<g transform="translate(${LEFT} 0) scale(${SIDE / 200})">${cover.svg}</g>` };
  }
  const shapes = cover && Array.isArray(cover.shapes_full) && cover.shapes_full.length > 0 ? cover.shapes_full : cover?.shapes;
  if (!cover || !PALETTE[cover.bg] || !Array.isArray(shapes) || shapes.length === 0) return undefined;
  try {
    return { bg: PALETTE[cover.bg], text: cover.bg === 'ink' || cover.bg === 'blue' ? PALETTE.paper : PALETTE.ink, inner: `<g transform="translate(${LEFT} 0)">${shapes.map(draw).join('')}</g>` };
  } catch {
    return undefined;
  }
}
