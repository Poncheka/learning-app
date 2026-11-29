// Says when something happens, the way a person would: "at 3:40 PM" or "tomorrow at 3:40 PM".
export function whenOpens(iso: string | null | undefined): string {
  if (!iso) return 'tomorrow';
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return 'tomorrow';
  const time = at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const today = new Date();
  const sameDay = at.toDateString() === today.toDateString();
  return sameDay ? `at ${time}` : `tomorrow at ${time}`;
}

/** A title set as a sentence: it gets a full stop unless it already ends in its own punctuation ("Why did people sell their wives?"). */
export function stopped(title: string | null | undefined): string {
  const t = (title ?? '').trim();
  return !t || /[.?!\u2026]["'\u201d\u2019)]?$/.test(t) ? t : t + '.';
}
