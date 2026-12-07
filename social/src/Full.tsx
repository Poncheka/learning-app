// The whole story as a wide video for YouTube, in the same system as the Reels: the story's own card from the
// app fills the frame, its artwork sits in the top right corner, and the narration is set big across the full
// width, one chunk at a time, with a block on the word being said. A title card opens it, a chapter card
// introduces each part, a waitlist line comes before the last part, and the end card carries the sources.
// The sound is one file made beforehand (scripts/full.mjs), with the pauses the cards sit on built in.
import React from 'react';
import { AbsoluteFill, Audio, Easing, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { GROTESK, INK, INTER, SERIF, YELLOW, artOf, textOf, useFonts, type Story, type Word } from './parts';
import stock from './stock.json';
import { gapAt, rowsOf, widthOf } from './Reel';

export const FULL_TEMPLATE = 'full-v2';
export const FULL_FPS = 12; // little moves on screen, so a low frame rate keeps the render quick and the file small
const END = 9;              // seconds the end card holds after the sound ends
const SIDE = 120, WIDTH = 1920 - SIDE * 2;
const SIZE = 140, MAX_ROWS = 3;
const ART = 500;            // the artwork's square, in the top right corner
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** start: when the part's voice begins. card: when its chapter card comes up (the first part has none). */
export type Chapter = { title: string; start: number; card?: number };
export type FullStory = Story & { chapters: Chapter[]; intro: number; waitlist?: { start: number; end: number } };

export const fullFrames = (story: FullStory) => Math.ceil((story.duration_ms / 1000 + END) * FULL_FPS);

const STOP = /[.?!]["”’)]?$/, PAUSE = /[,;:]["”’)]?$/;
const NOT_A_STOP = /^(?:[A-Z]\.|(?:Mr|Mrs|Ms|Dr|St|Sr|Jr|Prof|Gen|Col|Capt|Lt|Sgt|Rev|vs|No)\.)$/;
type Chunk = { words: Word[]; size: number };

/** The narration cut into what is shown at one time: a sentence when it fits in three rows, else even parts of it, cut at a pause when one is near. */
function chunksOf(words: Word[]): Chunk[] {
  const sentences: Word[][] = [];
  let run: Word[] = [];
  words.forEach((w, i) => { run.push(w); if (!words[i + 1] || (STOP.test(w.text) && !NOT_A_STOP.test(w.text)) || w.para_end) { sentences.push(run); run = []; } });
  const out: Chunk[] = [];
  for (const sentence of sentences) {
    let rest = sentence;
    while (rest.length) {
      let size = SIZE;
      while (size > 90 && widthOf(rest[0].text, size) > WIDTH) size -= 6;
      if (rowsOf(rest, size, WIDTH).length <= MAX_ROWS) { out.push({ words: rest, size }); break; }
      let take = 1;
      while (take < rest.length && rowsOf(rest.slice(0, take + 1), size, WIDTH).length <= MAX_ROWS) take++;
      const parts = Math.ceil(rowsOf(rest, size, WIDTH).length / MAX_ROWS);
      const even = Math.min(take, Math.ceil(rest.length / parts));
      let cut = even;
      for (let i = Math.min(take, even + 4) - 1; i >= Math.ceil(even * 0.5); i--) if (PAUSE.test(rest[i].text)) { cut = i + 1; break; }
      out.push({ words: rest.slice(0, cut), size });
      rest = rest.slice(cut);
    }
  }
  return out;
}

type Card = { bg: string; fg: string; inner: string };
const TEXT_OF = (n: number) => textOf({ art: n } as Story);
/** One of the thirty app cards by number: its background, its text color and its artwork. */
const cardAt = (n: number): Card => { const a = (stock as { bg: string; inner: string }[])[((n % 30) + 30) % 30]; return { bg: a.bg, fg: TEXT_OF(((n % 30) + 30) % 30), inner: a.inner }; };
const markOn = (card: Card) => (card.bg.toUpperCase() === YELLOW ? { background: INK, color: YELLOW } : { background: YELLOW, color: INK });

/** The card's artwork in the top right corner, cut by the frame's top and right edges, drifting slowly. */
const CornerArt: React.FC<{ card: Card; drift?: number }> = ({ card, drift = 0 }) => (
  <div style={{ position: 'absolute', right: 0, top: 0, width: ART, height: ART, overflow: 'hidden' }}>
    <svg width={ART} height={ART} viewBox="384 0 300 300" style={{ display: 'block', transform: `scale(${1 + drift * 0.1}) translate(${-drift * 10}px, ${drift * 8}px)`, transformOrigin: '100% 0%' }} dangerouslySetInnerHTML={{ __html: card.inner }} />
  </div>
);

/** The top bar: the name, the interest, and a thin line for how far through the story is. It stops short of the artwork. */
const TopBar: React.FC<{ card: Card; tag: string | null; progress?: number }> = ({ card, tag, progress }) => {
  const wide = 1920 - SIDE - ART - 80;
  return (
    <>
      <div style={{ position: 'absolute', left: SIDE, top: 70, width: wide, display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: card.fg }}>
        <span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 44, letterSpacing: -1.5 }}>pliny.</span>
        {tag ? <span style={{ height: 46, boxSizing: 'border-box', padding: '0 20px', border: `3px solid ${card.fg}`, borderRadius: 23, fontFamily: GROTESK, fontWeight: 700, fontSize: 22, letterSpacing: 3, textTransform: 'uppercase', display: 'flex', alignItems: 'center' }}>{tag}</span> : null}
      </div>
      {progress != null ? (
        <div style={{ position: 'absolute', left: SIDE, top: 146, width: wide, height: 6, borderRadius: 3, background: card.fg === INK ? 'rgba(23,25,27,0.2)' : 'rgba(247,247,244,0.28)' }}>
          <div style={{ width: `${progress}%`, height: 6, borderRadius: 3, background: card.fg }} />
          <span style={{ position: 'absolute', right: -6, top: -8, width: 22, height: 22, borderRadius: 11, background: YELLOW, border: `3px solid ${INK}`, boxSizing: 'border-box' }} />
        </div>
      ) : null}
    </>
  );
};

/** Words set as big as they can be in the width and a height, for the title and chapter cards. */
const Fill: React.FC<{ text: string; family: string; weight: number; height: number; from: number; upper?: boolean; narrow?: number }> = ({ text, family, weight, height, from, upper, narrow = 1 }) => {
  const words = (upper ? text.toUpperCase() : text).split(/\s+/).map((t) => ({ text: t }));
  // Widths are measured in the bold face. The serif sets narrower, so it is given more room by that ratio and still fits.
  const room = WIDTH / narrow;
  let size = from;
  while (size > 80 && (rowsOf(words, size, room).length * size * 1.02 > height || words.some((w) => widthOf(w.text, size) > room))) size -= 6;
  const rows = rowsOf(words, size, room);
  return (
    <div style={{ fontFamily: family, fontWeight: weight, fontSize: size, lineHeight: 1.02, letterSpacing: -2 }}>
      {rows.map((row, r) => <div key={r} style={{ display: 'flex', gap: gapAt(size) * narrow, whiteSpace: 'nowrap' }}>{row.map((w, i) => <span key={i}>{w.text}</span>)}</div>)}
    </div>
  );
};
const label = { fontFamily: GROTESK, fontWeight: 700, fontSize: 30, letterSpacing: 6, textTransform: 'uppercase' as const };
export const WAITLIST = 'Want stories like this, made for whatever you’re into?';

export const Full: React.FC<{ story: FullStory }> = ({ story }) => {
  const frame = useCurrentFrame();
  const ms = (frame / FULL_FPS) * 1000;
  const ready = useFonts();
  const chunks = React.useMemo(() => (ready ? chunksOf(story.words) : []), [ready, story.words]);
  const own = cardAt(story.art);
  if (!ready) return <AbsoluteFill style={{ background: own.bg }} />;

  const count = story.chapters.length;
  const drift = Math.min(1, ms / Math.max(1, story.duration_ms));
  const progress = Math.min(100, (ms / story.duration_ms) * 100);
  const frameOf = (card: Card, body: React.ReactNode, bar = true) => (
    <AbsoluteFill style={{ background: card.bg, color: card.fg, fontFamily: INTER }}>
      {story.audio ? <Audio src={staticFile(story.audio)} /> : null}
      <CornerArt card={card} drift={drift} />
      <TopBar card={card} tag={story.tag} progress={bar ? progress : undefined} />
      {body}
    </AbsoluteFill>
  );
  const lower = (children: React.ReactNode) => <div style={{ position: 'absolute', left: SIDE, top: 400, width: WIDTH, height: 560, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 26 }}>{children}</div>;

  // The end card: the waitlist line, where to go, and the only place the sources and the voice note appear.
  if (ms >= story.duration_ms) {
    return frameOf(own, lower(
      <>
        <span style={{ fontFamily: SERIF, fontSize: 104, lineHeight: 0.98, letterSpacing: -1.5 }}>{WAITLIST}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 34 }}>
          <span style={{ fontSize: 40, fontWeight: 700 }}>Join the waitlist at</span>
          <span style={{ ...markOn(own), border: `4px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '10px 26px', fontFamily: GROTESK, fontWeight: 700, fontSize: 76, letterSpacing: -2.5, lineHeight: 1 }}>itspliny.com</span>
        </div>
        <span style={{ fontSize: 26, opacity: 0.8 }}>{story.sources ? `${story.sources}. ` : ''}Narrated with AI voice.</span>
      </>,
    ), false);
  }
  // The title card.
  if (ms < story.intro) {
    return frameOf(own, lower(<Fill text={story.title} family={GROTESK} weight={700} height={470} from={190} upper />), false);
  }
  // The waitlist line, before the last part.
  if (story.waitlist && ms >= story.waitlist.start && ms < story.waitlist.end) {
    return frameOf(own, lower(<><span style={{ fontFamily: SERIF, fontSize: 118, lineHeight: 0.98, letterSpacing: -1.5 }}>{WAITLIST}</span><span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 64, letterSpacing: -1.5 }}>Join the waitlist at itspliny.com.</span></>));
  }
  // A chapter card: the part's number and its name, on the next card background in the rotation.
  const next = story.chapters.findIndex((c) => c.card != null && ms >= c.card && ms < c.start);
  if (next > 0) {
    return frameOf(cardAt(story.art + next), lower(<><span style={label}>Part {next + 1} of {count}</span><Fill text={story.chapters[next].title} family={SERIF} weight={400} height={430} from={260} narrow={0.74} /></>));
  }

  // The narration: the chunk being said, at full strength, with a block on the current word.
  let at = 0;
  chunks.forEach((c, i) => { if (ms >= c.words[0].start - 100) at = i; });
  const chunk = chunks[at];
  const rows = chunk ? rowsOf(chunk.words, chunk.size, WIDTH) : [];
  const since = chunk ? ms - (chunk.words[0].start - 100) : 0;
  const rise = interpolate(since, [0, 170], [26, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  const mark = markOn(own);
  let n = 0;
  return frameOf(own, (
    <>
      {chunk ? (
        <div style={{ position: 'absolute', left: SIDE, top: 440, width: WIDTH, height: 480, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', fontFamily: GROTESK, fontWeight: 700, fontSize: chunk.size, lineHeight: 1.06, letterSpacing: -2, transform: `translateY(${rise}px)` }}>
          {rows.map((row, r) => (
            <div key={r} style={{ display: 'flex', gap: gapAt(chunk.size), whiteSpace: 'nowrap' }}>
              {row.map((w) => {
                const i = n++;
                const latest = ms >= w.start && (i === chunk.words.length - 1 || ms < chunk.words[i + 1].start);
                return <span key={i} style={latest ? { ...mark, padding: '0 14px', margin: '0 -14px' } : undefined}>{w.text}</span>;
              })}
            </div>
          ))}
        </div>
      ) : null}
      <div style={{ position: 'absolute', left: SIDE, top: 962, width: WIDTH, fontFamily: SERIF, fontSize: 46, lineHeight: 1.04, letterSpacing: -0.5 }}>{story.title}</div>
    </>
  ));
};
