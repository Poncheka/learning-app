// Tests for supabase/functions/lesson/cover.ts. Free, and calls nothing.
// Run from the learning-app folder:   node scripts/test-cover.mjs
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const source = readFileSync(new URL('../supabase/functions/lesson/cover.ts', import.meta.url), 'utf8');
const built = join(mkdtempSync(join(tmpdir(), 'cover-')), 'cover.mjs');
writeFileSync(built, ts.transpileModule(source, { compilerOptions: { module: 'esnext', target: 'es2022' } }).outputText);
const { readCover, coverBrief, coverBackground } = await import(pathToFileURL(built).href);

const ID = 'e1debb61-5edd-4d94-9706-b5df38e4c7cd';
const bg = coverBackground(ID);
const other = bg === 'ink' ? 'blue' : 'ink';
const emu = { anchor: 'emu', twist: 'bullets', bg: 'yellow', shapes: [
  { t: 'half', x: 105, y: 262, r: 120, dir: 'up', c: other }, { t: 'bar', x: 176, y: 55, w: 18, h: 150, c: other },
  { t: 'circle', x: 185, y: 45, r: 24, c: other }, { t: 'poly', p: [[205, 33], [252, 45], [205, 57]], c: 'yellow' === bg ? 'coral' : 'yellow' },
  { t: 'dots', x: 224, y: 122, cols: 3, rows: 1, gap: 25, r: 7, c: 'paper' === bg ? 'coral' : 'paper', junk: 'x' }] };
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };

test('a good cover is kept, on the background chosen from the id', () => {
  const { cover, problems } = readCover(emu, ID);
  assert.deepEqual(problems, []); assert.equal(cover.bg, bg); assert.equal(cover.shapes.length, 5);
  assert.equal(cover.shapes[4].junk, undefined, 'unknown fields are dropped');
});
test('the planner may pass, and no cover is not a problem', () => {
  assert.deepEqual(readCover({ anchor: null }, ID), { cover: null, problems: [] });
  assert.deepEqual(readCover(undefined, ID), { cover: null, problems: [] });
});
test('thin lines alone are refused', () => {
  const r = readCover({ anchor: 'x', shapes: [{ t: 'arcs', x: 150, y: 150, r: 140, n: 3, step: 40, w: 4, c: other }, { t: 'line', x1: 0, y1: 20, x2: 300, y2: 20, w: 3, c: other }] }, ID);
  assert.equal(r.cover, null); assert.ok(r.problems.some((p) => p.includes('solid')));
});
test('unknown shapes, colors and missing numbers are refused', () => {
  for (const s of [{ t: 'face', x: 1, y: 1, r: 99, c: other }, { t: 'circle', x: 150, y: 150, r: 99, c: 'pink' }, { t: 'circle', x: 150, y: 150, c: other }, { t: 'circle', x: 150, y: 150, r: '99', c: other }])
    assert.equal(readCover({ anchor: 'x', shapes: [emu.shapes[0], s] }, ID).cover, null);
});
test('the background color may cut a hole, but not come first', () => {
  const hole = { t: 'door', x: 120, y: 150, w: 60, h: 150, c: bg };
  assert.ok(readCover({ anchor: 'x', shapes: [emu.shapes[0], hole] }, ID).cover);
  assert.equal(readCover({ anchor: 'x', shapes: [hole, emu.shapes[0]] }, ID).cover, null);
});
test('too many shapes, or one far outside the square, is refused', () => {
  assert.equal(readCover({ anchor: 'x', shapes: Array(8).fill(emu.shapes[0]) }, ID).cover, null);
  assert.equal(readCover({ anchor: 'x', shapes: [emu.shapes[0], { t: 'circle', x: 900, y: 900, r: 30, c: other }] }, ID).cover, null);
});
test('the brief names the chosen background and stays short', () => {
  const b = coverBrief(ID); assert.ok(b.includes(`The background is ${bg}`)); assert.ok(b.length < 5200, String(b.length));
});
console.log(`${n} tests passed`);
