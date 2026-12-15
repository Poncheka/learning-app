// Checks a beat sheet against the narration before anything is rendered. A sheet that fails is not rendered:
// the director is asked once more, and after that the Reel is made the plain way.
// Usage: node scripts/validate.mjs data/<slug>.json      (exits 1 and lists the problems when it fails)
import { readFileSync } from 'node:fs';

/** The beat types and the verbs each understands. Kept in step with BEAT_TYPES in src/Directed.tsx. */
export const TYPES = {
  hook: ['build', 'type'],
  name_reveal: ['pop_chip', 'spring_in', 'type', 'support', 'highlight'],
  place_route: ['pop_chip', 'type', 'build', 'label', 'drop_pin'],
  object: ['build', 'spring_in', 'tag', 'drop', 'walk', 'flip', 'type'],
  people: ['show', 'tag', 'knock', 'pop_chip', 'stamp', 'type'],
  verdict: ['type', 'stamp', 'sign', 'strike'],
  versus: ['slam', 'push', 'pop_chip', 'type'],
  count: ['show', 'think', 'drop', 'walk', 'add', 'type'],
  unknown: ['show', 'turn', 'type'],
  question: ['fly', 'slam', 'type'],
};
const GROUNDS = ['yellow', 'blue', 'vermilion', 'ink', 'lilac', 'paper'];
// A beat may run to about eight seconds as long as moves keep landing. A new beat starts only when the subject changes.
const MAX_GAP = 1.6, MAX_BEAT = 8.5, MAX_HERO_WORDS = 5;
const OPENING = 10, OPENING_BEAT = 3.2;
const plain = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

/** Returns the problems with a beat sheet, and the time each move lands. No problems means it may be rendered. */
export function validate(beats, words, voiceSeconds) {
  const problems = [], said = new Set(words.map((w) => plain(w.text)));
  const find = (w, from) => { for (let i = from; i < words.length; i++) if (plain(words[i].text) === plain(w)) return i; return -1; };
  if (!Array.isArray(beats) || beats.length === 0) return { problems: ['no beats'], timed: [] };
  // Never open on black: the first frame is yellow, vermilion, blue or lilac, and it states the hook.
  if (['ink', 'paper'].includes(beats[0].background)) problems.push('beat 1: the first frame may not be black or paper');
  if (beats[0].type !== 'hook') problems.push('beat 1: the first frame is the hook, stated as a sentence');
  let cursor = 0;
  const timed = [];
  beats.forEach((b, n) => {
    const name = `beat ${n + 1} (${b.type})`;
    if (!TYPES[b.type]) return problems.push(`${name}: not a beat type we have built`);
    if (!GROUNDS.includes(b.background)) problems.push(`${name}: background "${b.background}" is not a brand colour`);
    if (n > 0 && beats[n - 1].background === b.background) problems.push(`${name}: same background as the beat before`);
    const s = find(b.start_word, cursor);
    if (s < 0) return problems.push(`${name}: start word "${b.start_word}" is not in the narration after the previous beat`);
    cursor = s;
    const at = [];
    for (const m of b.moves ?? []) {
      if (!TYPES[b.type].includes(m.verb)) problems.push(`${name}: "${m.verb}" is not a move this beat type has`);
      const i = find(m.trigger, cursor);
      if (i < 0) { problems.push(`${name}: trigger "${m.trigger}" is not in the narration, in order`); continue; }
      cursor = i;
      at.push(words[i].start / 1000);
      for (const w of String(m.text ?? '').split(/\s+/).filter(Boolean)) if (!said.has(plain(w))) problems.push(`${name}: "${w}" is on screen but the narrator never says it`);
    }
    const hero = (b.moves ?? []).filter((m) => m.verb === 'type').flatMap((m) => String(m.text ?? '').split(/\s+/).filter(Boolean));
    // The opening hook is a whole sentence. Every other beat keeps to a keyword.
    if (b.type !== 'hook' && hero.length > MAX_HERO_WORDS) problems.push(`${name}: ${hero.length} hero words, more than ${MAX_HERO_WORDS}`);
    timed.push({ name, t0: words[s].start / 1000, at });
  });
  timed.forEach((b, n) => {
    const end = n + 1 < timed.length ? timed[n + 1].t0 : voiceSeconds;
    if (end - b.t0 > MAX_BEAT) problems.push(`${b.name}: runs ${(end - b.t0).toFixed(1)}s, longer than ${MAX_BEAT}s`);
    // The first ten seconds decide whether someone stays: a new frame every two to three seconds.
    if (b.t0 < OPENING && end - b.t0 > OPENING_BEAT) problems.push(`${b.name}: runs ${(end - b.t0).toFixed(1)}s inside the first ${OPENING}s, where a frame may last ${OPENING_BEAT}s at most`);
    // The meaningful-move check: from the beat's start, through each move, to the next beat, no silence of the eye.
    const marks = [b.t0, ...[...new Set(b.at)].sort((x, y) => x - y), end];
    for (let i = 1; i < marks.length; i++) if (marks[i] - marks[i - 1] > MAX_GAP) problems.push(`${b.name}: ${(marks[i] - marks[i - 1]).toFixed(1)}s with no move, from ${marks[i - 1].toFixed(1)}s`);
  });
  return { problems, timed };
}

if (process.argv[1]?.endsWith('validate.mjs')) {
  const story = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const { problems, timed } = validate(story.beats, story.words, story.duration_ms / 1000);
  for (const b of timed) console.log(`${b.name.padEnd(24)} starts ${b.t0.toFixed(2)}s  moves at ${[...new Set(b.at)].map((x) => x.toFixed(2)).join(', ')}`);
  if (problems.length) { console.log('FAIL'); problems.forEach((p) => console.log('  ' + p)); process.exit(1); }
  console.log('PASS');
}
