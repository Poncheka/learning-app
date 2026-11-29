// How many words open a cold-open Reel. The same rule as openingPhrase in src/Reel.tsx: keep the two in step.
export function openingPhrase(words) {
  let cut = 0;
  for (let i = 0; i < words.length && words[i].end <= 3200; i++) {
    cut = i + 1;
    if (words[i].end >= 1800 && /[.?!,;:]["”’)]?$/.test(words[i].text)) break;
  }
  return Math.max(Math.min(cut, 10), Math.min(3, words.length));
}
