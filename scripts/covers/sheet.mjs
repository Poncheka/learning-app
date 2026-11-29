// Checks every sample cover by rule and prints a sheet of them as one SVG.
// Run from the learning-app folder:   node scripts/covers/sheet.mjs > covers.svg
import { check, inner } from './cover.mjs';
import { SAMPLES } from './samples.mjs';
let failed = 0;
for (const s of SAMPLES) {
  const bad = check(s.cover);
  if (bad.length) { failed++; console.error(`REJECTED ${s.title}: ${bad.join('; ')}`); }
}
const cols = 4, size = 150, gap = 16, left = 16;
let out = '';
SAMPLES.forEach((s, i) => {
  const x = left + (i % cols) * (size + gap), y = 16 + Math.floor(i / cols) * (size + 44);
  out += `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 200 200">${inner(s.cover)}</svg>`;
});
console.log(out);
console.error(`${SAMPLES.length - failed} of ${SAMPLES.length} covers pass the rules`);
