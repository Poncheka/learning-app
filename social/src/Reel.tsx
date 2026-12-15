// One Reel, template v3: the story's own card from the app, stood upright. The card's background fills the
// frame, its artwork sits in the top right, and the hook is set big in the bottom left from the first frame to
// the last word, one sentence or chunk at a time, each word lighting as the voice says it. Then a cliffhanger
// beat and the end card. The post, the app card and the story page share one look, like an album cover.
import React from 'react';
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { GROTESK, INK, INTER, SERIF, YELLOW, artOf, textOf, useFonts, type Story, type Word } from './parts';
import { Cover } from './Cover';
import { Directed, timeBeats } from './Directed';

export const TEMPLATE = 'v6';
export const FPS = 30;
const STING_SKIP = 0.33; // silence at the head of the sting's file
const CLIFF = 2.3;  // after the last word the sting plays, then the end card swipes up
const SWIPE = 0.45; // how long the end card takes to arrive
const HOLD = 4;     // how long the end card holds once it has arrived
// The video opens on its cover: the hook, set big, held long enough to read while the sting plays. Then it slides
// away and the voice begins with the animated text. Instagram takes its thumbnail from the first frame, so the
// grid shows the hook.
export const LEAD = 2.4;
const COVER_LEAVE = 0.22;
const f = (seconds: number) => Math.round(seconds * FPS);
export const reelFrames = (story: Story) => f(LEAD + story.duration_ms / 1000 + CLIFF + SWIPE + HOLD);
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

// The text block: bottom left, inside the side margins, its last row always on the same line.
const LEFT = 72, WIDTH = 936, TEXT_TOP = 810, TEXT_HEIGHT = 600;
const BODY = 140, MAX_ROWS = 4; // every chunk after the opening is set at this size, four rows at most
// The artwork sits in the frame's top right corner and runs off its edges, as it does on the app's cards. It is
// never cut off in mid-air: only the frame itself crops it.
const ART_TOP = 0, ART_SIZE = 760;

let pen: CanvasRenderingContext2D | null = null;
/** How wide a piece of text sets in Space Grotesk Bold at a size. Only right once the fonts are in. */
export function widthOf(text: string, size: number, spacing = -2): number {
  if (!pen) pen = document.createElement('canvas').getContext('2d');
  if (!pen) return text.length * size * 0.6;
  pen.font = `700 ${size}px 'Space Grotesk'`;
  return pen.measureText(text).width + spacing * text.length;
}
export const gapAt = (size: number) => size * 0.22;
/** Words wrapped greedily into rows no wider than the block. */
export function rowsOf<T extends { text: string }>(words: T[], size: number, max = WIDTH): T[][] {
  const rows: T[][] = [];
  let row: T[] = [], used = 0;
  for (const w of words) {
    const wide = widthOf(w.text, size);
    if (row.length && used + gapAt(size) + wide > max) { rows.push(row); row = []; used = 0; }
    used += (row.length ? gapAt(size) : 0) + wide;
    row.push(w);
  }
  if (row.length) rows.push(row);
  return rows;
}
/** The biggest size, from a ceiling down to a floor, at which words fill no more than a height. */
export function fitSize<T extends { text: string }>(words: T[], from: number, floor: number, height = TEXT_HEIGHT, max = WIDTH): number {
  let size = from;
  while (size > floor && (rowsOf(words, size, max).length * size * 1.04 > height || words.some((w) => widthOf(w.text, size) > max))) size -= 6;
  return size;
}

type Chunk = { words: Word[]; size: number };
const STOP = /[.?!]["”’)]?$/, PAUSE = /[,;:]["”’)]?$/;
// An initial or a title ends in a full stop without ending the sentence: "George C. Parker", "Dr. Denis".
const NOT_A_STOP = /^(?:[A-Z]\.|(?:Mr|Mrs|Ms|Dr|St|Sr|Jr|Prof|Gen|Col|Capt|Lt|Sgt|Rev|vs|No)\.)$/;
const ends = (w: Word) => (STOP.test(w.text) && !NOT_A_STOP.test(w.text)) || !!w.para_end;

/**
 * The hook cut into what is shown at one time. A sentence is one chunk when it fits: the opening sentence is
 * sized to fill the block (22 words at most), the rest sit in four rows at the body size. A longer sentence is
 * split into even parts, at a pause where one is near, so no chunk ends mid-phrase if it can be helped.
 */
export function chunksOf(words: Word[]): Chunk[] {
  const sentences: Word[][] = [];
  let run: Word[] = [];
  words.forEach((w, i) => { run.push(w); if (!words[i + 1] || ends(w)) { sentences.push(run); run = []; } });
  const out: Chunk[] = [];
  sentences.forEach((sentence, s) => {
    if (s === 0 && sentence.length <= 22) { out.push({ words: sentence, size: fitSize(sentence, 200, 88) }); return; }
    let rest = sentence;
    while (rest.length) {
      const size = fitSize(rest.slice(0, 1), BODY, 80);
      if (rowsOf(rest, size).length <= MAX_ROWS) { out.push({ words: rest, size }); break; }
      let take = 1;
      while (take < rest.length && rowsOf(rest.slice(0, take + 1), size).length <= MAX_ROWS) take++;
      const parts = Math.ceil(rowsOf(rest, size).length / MAX_ROWS);
      const even = Math.min(take, Math.ceil(rest.length / parts));
      let cut = even;
      for (let i = Math.min(take, even + 3) - 1; i >= Math.ceil(even * 0.5); i--) if (PAUSE.test(rest[i].text)) { cut = i + 1; break; }
      out.push({ words: rest.slice(0, cut), size });
      rest = rest.slice(cut);
    }
  });
  return out;
}

/** The current word's block: acid yellow with ink text, or on a yellow card, ink with yellow text. */
export const markOf = (story: Story) => (artOf(story).bg.toUpperCase() === YELLOW ? { background: INK, color: YELLOW } : { background: YELLOW, color: INK });

/** The card's artwork in the top right, cut by the frame's right edge as it is on the card. scale pushes in on the art alone. */
export const CardArt: React.FC<{ story: Story; top?: number; size?: number; scale?: number }> = ({ story, top = ART_TOP, size = ART_SIZE, scale = 1 }) => (
  <div style={{ position: 'absolute', right: 0, top, width: size, height: size }}>
    <svg width={size} height={size} viewBox="384 0 300 300" style={{ display: 'block', overflow: 'visible', transform: `scale(${scale})`, transformOrigin: '100% 0%' }} dangerouslySetInnerHTML={{ __html: artOf(story).inner }} />
  </div>
);

/** The name at the top left, and under the text how far through the story is. All in the card's text color. */
const TopBar: React.FC<{ story: Story; progress?: number }> = ({ story, progress }) => {
  const fg = textOf(story);
  return (
    <>
      <span style={{ position: 'absolute', left: LEFT, top: 196, fontFamily: GROTESK, fontWeight: 700, fontSize: 48, letterSpacing: -1.5, color: fg }}>pliny.</span>
      {progress != null ? (
        <div style={{ position: 'absolute', left: LEFT, top: TEXT_TOP + TEXT_HEIGHT + 34, width: WIDTH, height: 10, borderRadius: 5, background: fg === INK ? 'rgba(23,25,27,0.2)' : 'rgba(247,247,244,0.28)' }}>
          <div style={{ width: `${progress}%`, height: 10, borderRadius: 5, background: fg }} />
          <span style={{ position: 'absolute', left: `calc(${progress}% - 12px)`, top: -7, width: 24, height: 24, borderRadius: 12, background: YELLOW, border: `3px solid ${INK}`, boxSizing: 'border-box' }} />
        </div>
      ) : null}
    </>
  );
};

/** The end card: the same card and artwork, and where to hear the rest. It arrives whole. */
const EndCard: React.FC<{ story: Story }> = ({ story }) => {
  const bg = artOf(story).bg, fg = textOf(story), mark = markOf(story);
  return (
    <AbsoluteFill style={{ background: bg, color: fg, fontFamily: INTER }}>
      <CardArt story={story} />
      <TopBar story={story} />
      <div style={{ position: 'absolute', left: LEFT, top: 880, width: WIDTH, display: 'flex', flexDirection: 'column', gap: 28 }}>
        <h1 style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: 150, lineHeight: 0.9, letterSpacing: -3 }}>Hear how <em>it ends.</em></h1>
        <span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 52, letterSpacing: 6, textTransform: 'uppercase' }}>Free. No app.</span>
        <span style={{ alignSelf: 'flex-start', ...mark, border: `4px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '18px 34px', fontFamily: GROTESK, fontWeight: 700, fontSize: 112, letterSpacing: -4, lineHeight: 1 }}>itspliny.com</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 46, fontWeight: 700, marginTop: 10 }}>
          Tap the link in bio
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v15M6 13l6 6 6-6" /></svg>
        </span>
        <span style={{ marginTop: 8, fontFamily: SERIF, fontSize: 56, lineHeight: 1.04, letterSpacing: -1 }}>Look for: {story.title}</span>
      </div>
    </AbsoluteFill>
  );
};

export const Reel: React.FC<{ story: Story }> = ({ story }) => {
  const frame = useCurrentFrame();
  // t is the video's clock. ms is the story's: it starts when the cover has been read and the voice begins.
  const t = frame / FPS, ms = (t - LEAD) * 1000;
  const voice = story.duration_ms / 1000;
  const cliffAt = LEAD + voice, endAt = cliffAt + CLIFF;
  const ready = useFonts();
  const bg = artOf(story).bg, fg = textOf(story), mark = markOf(story);
  const chunks = React.useMemo(() => (ready ? chunksOf(story.words) : []), [ready, story.words]);
  // A beat sheet whose words cannot all be found in the narration is not played: the Reel falls back to its plain cut.
  const timed = React.useMemo(() => (story.beats?.length ? timeBeats(story.beats, story.words) : null), [story.beats, story.words]);
  if (!ready) return <AbsoluteFill style={{ background: bg }} />;

  // The chunk on screen is the last one whose first word is about to be said. It stays up through any pause after it.
  let at = 0;
  chunks.forEach((c, i) => { if (ms >= c.words[0].start - 80) at = i; });
  const chunk = chunks[at];
  const rows = chunk ? rowsOf(chunk.words, chunk.size) : [];
  // Each new chunk rises into place in a few frames. The first is simply there on frame 0.
  const since = chunk ? ms - (chunk.words[0].start - 80) : 0;
  const rise = at === 0 ? 0 : interpolate(since, [0, 140], [34, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  const show = at === 0 ? 1 : interpolate(since, [0, 90], [0, 1], clamp);
  const wash = interpolate(t, [cliffAt, cliffAt + 0.4], [0, 0.35], clamp);
  const progress = interpolate(t, [LEAD, cliffAt], [0, 100], clamp);
  // A slow push-in on the artwork alone: 100% to 112% across the story.
  const push = interpolate(t, [0, endAt], [1, 1.12], clamp);
  let n = 0;

  return (
    <AbsoluteFill style={{ background: bg, fontFamily: INTER, color: fg }}>
      {/* The sting under the cover, fading as the voice comes in. */}
      <Sequence from={0} durationInFrames={f(LEAD + 0.4)}><Audio src={staticFile('audio/sting.mp3')} startFrom={f(STING_SKIP)} volume={(fr) => interpolate(fr, [f(LEAD - 0.5), f(LEAD + 0.35)], [0.85, 0], clamp)} /></Sequence>
      {story.audio ? <Sequence from={f(LEAD)} durationInFrames={f(voice) + 2}><Audio src={staticFile(story.audio)} /></Sequence> : null}
      {/* A soft hit as the first word lands. */}
      <Sequence from={f(LEAD)} durationInFrames={f(0.5)}><Audio src={staticFile('audio/hit.wav')} volume={0.7} /></Sequence>
      {/* The story stops on its last word and the sting answers it, the same one the app plays. */}
      <Sequence from={f(cliffAt + 0.1)} durationInFrames={f(4.6)}><Audio src={staticFile('audio/sting.mp3')} startFrom={f(STING_SKIP)} volume={0.9} /></Sequence>
      {/* A story with a beat sheet plays the directed cut: one line and one picture a beat. */}
      {timed && t < endAt + SWIPE ? <Directed beats={timed} words={story.words} t={ms / 1000} progress={progress} before={<AbsoluteFill style={{ transform: `scale(${interpolate(t, [0, LEAD], [1, 1.04], clamp)})` }}><Cover story={story} /></AbsoluteFill>} /> : null}
      {!timed && t < endAt + SWIPE ? (
        <>
          <CardArt story={story} scale={push} />
          <TopBar story={story} progress={progress} />
          {chunk ? (
            <div style={{ position: 'absolute', left: LEFT, top: TEXT_TOP, width: WIDTH, height: TEXT_HEIGHT, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', fontFamily: GROTESK, fontWeight: 700, fontSize: chunk.size, lineHeight: 1.04, letterSpacing: -2, transform: `translateY(${rise}px)`, opacity: show }}>
              {rows.map((row, r) => (
                <div key={r} style={{ display: 'flex', gap: gapAt(chunk.size), whiteSpace: 'nowrap' }}>
                  {row.map((w) => {
                    const i = n++;
                    const said = ms >= w.start;
                    const latest = said && (i === chunk.words.length - 1 || ms < chunk.words[i + 1].start);
                    return <span key={i} style={latest ? { ...mark, padding: '0 14px', margin: '0 -14px' } : { opacity: said ? 1 : 0.45 }}>{w.text}</span>;
                  })}
                </div>
              ))}
            </div>
          ) : null}
          {/* The title stays on screen the whole way, as the small serif line under the text. */}
          <div style={{ position: 'absolute', left: LEFT, top: TEXT_TOP + TEXT_HEIGHT + 72, width: WIDTH, fontFamily: SERIF, fontSize: 60, lineHeight: 1.04, letterSpacing: -1 }}>{story.title}</div>
          {wash > 0 ? <AbsoluteFill style={{ background: `rgba(23,25,27,${wash})` }} /> : null}
        </>
      ) : null}
      {t >= endAt ? (
        <AbsoluteFill style={{ transform: `translateY(${interpolate(t, [endAt, endAt + SWIPE], [1920, 0], { ...clamp, easing: Easing.out(Easing.cubic) })}px)` }}>
          <AbsoluteFill style={{ background: bg }} />
          <AbsoluteFill style={{ transform: `scale(${interpolate(t, [endAt, endAt + SWIPE + HOLD], [1, 1.05], clamp)})` }}><EndCard story={story} /></AbsoluteFill>
        </AbsoluteFill>
      ) : null}
      {!timed && t < LEAD + COVER_LEAVE ? (
        <AbsoluteFill style={{ transform: `translateY(${interpolate(t, [LEAD, LEAD + COVER_LEAVE], [0, -1920], { ...clamp, easing: Easing.in(Easing.cubic) })}px)` }}>
          <AbsoluteFill style={{ transform: `scale(${interpolate(t, [0, LEAD], [1, 1.04], clamp)})` }}><Cover story={story} /></AbsoluteFill>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
