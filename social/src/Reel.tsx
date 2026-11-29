// One Reel: the title, the story's hook with word-by-word captions, a cliffhanger beat, and the end card.
// Timings follow the canvas spec ("Motion, frame by frame"). Nothing after the hook's last word is shown.
import React from 'react';
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { Cover } from './Cover';
import { Art, GROTESK, INK, INTER, PAPER, SERIF, YELLOW, artOf, onBackground, titleSize, useFonts, wrapTitle, type Story, type Word } from './parts';

export const FPS = 30;
const LEAD = 2.5;   // the sting plays over the title alone; the voice starts as it fades
const STING_SKIP = 0.33; // silence at the head of the sting's file
const CLIFF = 2.3;  // after the last word the sting plays, then the end card swipes up
const SWIPE = 0.45; // how long the end card takes to arrive
const END = 3.4;    // the end card, counting its swipe. It arrives complete and holds.
const f = (seconds: number) => Math.round(seconds * FPS);
/** The cold open has no lead-in: the voice, the words and a soft hit all start on frame 0. */
const leadOf = (story: Story) => (story.open === 'cold' ? 0 : LEAD);
export const reelFrames = (story: Story) => f(leadOf(story) + story.duration_ms / 1000 + CLIFF + END);
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** Caption lines of 2 to 5 words, broken where the sentence breathes. */
export function captionLines(words: Word[]): Word[][] {
  const lines: Word[][] = [];
  let line: Word[] = [];
  const chars = () => line.reduce((n, w) => n + w.text.length + 1, 0);
  words.forEach((w, i) => {
    line.push(w);
    const stop = /[.?!]["”’)]?$/.test(w.text), pause = /[,;:]["”’)]?$/.test(w.text);
    const next = words[i + 1];
    const full = line.length >= 5 || (next && chars() + next.text.length > 24);
    if (!next || stop || (pause && line.length >= 3) || full) {
      lines.push(line);
      line = [];
    }
  });
  // A line of one word joins its neighbour when the two still fit.
  for (let i = lines.length - 1; i > 0; i--) {
    const before = lines[i - 1];
    if (lines[i].length === 1 && before.length <= 5 && before.reduce((n, w) => n + w.text.length + 1, 0) + lines[i][0].text.length <= 30 && !/[.?!]["”’)]?$/.test(before[before.length - 1].text)) {
      lines[i - 1].push(...lines[i]);
      lines.splice(i, 1);
    }
  }
  return lines;
}

// The caption block hangs from a fixed line, so the title tab above it holds still while captions change height.
const BLOCK_LEFT = 72, BLOCK_WIDTH = 878, CAPTION_TOP = 1199, TAB_SIZE = 64;

/**
 * The opening words of a cold open: the first phrase the voice says, a few seconds of it, ending on a
 * pause when there is one. They land one at a time as they are spoken, then ordinary captions carry on.
 */
export function openingPhrase(words: Word[]): number {
  let cut = 0;
  for (let i = 0; i < words.length && words[i].end <= 3200; i++) {
    cut = i + 1;
    if (words[i].end >= 1800 && /[.?!,;:]["”’)]?$/.test(words[i].text)) break;
  }
  return Math.max(Math.min(cut, 10), Math.min(3, words.length));
}

/** The opening phrase in the caption box: each word pops in on its own syllable and stays. */
const Opening: React.FC<{ words: Word[]; ms: number }> = ({ words, ms }) => (
  <div style={{ position: 'absolute', left: BLOCK_LEFT, top: CAPTION_TOP, width: BLOCK_WIDTH, boxSizing: 'border-box', minHeight: 1400 - CAPTION_TOP, display: 'flex', flexWrap: 'wrap', gap: '4px 14px', alignItems: 'center', alignContent: 'flex-start', background: INK, color: PAPER, border: `4px solid ${INK}`, padding: '16px 26px', fontSize: 70, fontWeight: 800, lineHeight: 1.15, letterSpacing: -1, fontFamily: INTER }}>
    {words.map((w, i) => {
      const since = ms - w.start;
      const latest = since >= 0 && (i === words.length - 1 || ms < words[i + 1].start);
      const pop = interpolate(since, [0, 110], [1.28, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
      return <span key={i} style={{ display: 'inline-block', visibility: since >= 0 ? 'visible' : 'hidden', transform: `scale(${pop})`, transformOrigin: '50% 70%', ...(latest ? { background: YELLOW, color: INK, padding: '0 12px', margin: '0 -2px' } : { padding: '0 2px' }) }}>{w.text}</span>;
    })}
  </div>
);

/** A small rotated stamp that thunks in: this really happened. */
const Stamp: React.FC<{ t: number }> = ({ t }) => {
  if (t < 0.5) return null;
  const land = interpolate(t, [0.5, 0.65], [1.9, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ position: 'absolute', right: 84, top: 372, transform: `rotate(-9deg) scale(${land})`, opacity: interpolate(t, [0.5, 0.58], [0, 1], clamp), background: YELLOW, border: `5px solid ${INK}`, padding: '8px 18px', fontFamily: GROTESK, fontWeight: 700, fontSize: 34, letterSpacing: 4, color: INK }}>TRUE STORY</div>
  );
};

const Caption: React.FC<{ line: Word[]; lit: number; dark: boolean }> = ({ line, lit, dark }) => (
  <div style={{ position: 'absolute', left: BLOCK_LEFT, top: CAPTION_TOP, width: BLOCK_WIDTH, boxSizing: 'border-box', minHeight: 1400 - CAPTION_TOP, display: 'flex', flexWrap: 'wrap', gap: '4px 14px', alignItems: 'center', alignContent: 'flex-start', background: INK, color: PAPER, border: `4px solid ${INK}`, padding: '16px 26px', fontSize: 70, fontWeight: 800, lineHeight: 1.15, letterSpacing: -1, fontFamily: INTER }}>
    {line.map((w, i) => (
      <span key={i} style={i === lit ? { background: YELLOW, color: INK, padding: '0 12px', margin: '0 -2px' } : { padding: '0 2px' }}>{w.text}</span>
    ))}
  </div>
);

const EndCard: React.FC<{ story: Story }> = ({ story }) => {
  return (
    <AbsoluteFill style={{ background: PAPER, color: INK, fontFamily: INTER }}>
      <div style={{ position: 'absolute', right: -160, top: -200, width: 520, height: 520, borderRadius: 260, background: '#FF5438' }} />
      <div style={{ position: 'absolute', right: 120, top: 60, width: 200, height: 36, background: YELLOW }} />
      <div style={{ position: 'absolute', left: 0, bottom: 0, width: 1080, height: 360, background: INK }} />
      <div style={{ position: 'absolute', left: -120, bottom: 180, width: 300, height: 300, borderRadius: 150, border: '40px solid #2447FF', boxSizing: 'border-box' }} />
      <div style={{ position: 'absolute', left: 72, top: 196 }}><span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 40, letterSpacing: -1.5 }}>pliny.</span></div>
      <div style={{ position: 'absolute', left: 72, top: 330, width: 860, display: 'flex', flexDirection: 'column', gap: 34 }}>
        <h1 style={{ margin: 0, fontFamily: SERIF, fontWeight: 400, fontSize: 176, lineHeight: 0.9, letterSpacing: -3 }}>Hear how <em>it ends.</em></h1>
        <span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 52, letterSpacing: 6, textTransform: 'uppercase' }}>Free. No app.</span>
        <span style={{ alignSelf: 'flex-start', background: YELLOW, border: `4px solid ${INK}`, boxShadow: `14px 14px 0 ${INK}`, padding: '18px 34px', fontFamily: GROTESK, fontWeight: 700, fontSize: 112, letterSpacing: -4, lineHeight: 1 }}>itspliny.com</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 46, fontWeight: 700, marginTop: 6 }}>
          Tap the link in bio
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" ><path d="M12 4v15M6 13l6 6 6-6" /></svg>
        </span>
      </div>
      <div style={{ position: 'absolute', left: 72, top: 1220, width: 860, display: 'flex', alignItems: 'center', gap: 28, borderTop: `3px solid ${INK}`, paddingTop: 30 }}>
        <div style={{ flex: 'none' }}><Art story={story} size={140} /></div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
          <span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 24, letterSpacing: 4, textTransform: 'uppercase', color: '#66696B' }}>Look for</span>
          <span style={{ fontFamily: SERIF, fontWeight: 400, fontSize: 56, lineHeight: 1 }}>{story.title}</span>
          {story.sources ? <span style={{ fontSize: 26, color: '#66696B' }}>{story.sources}</span> : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const COVER_FRAMES = 2;

export const Reel: React.FC<{ story: Story }> = ({ story }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const voice = story.duration_ms / 1000;
  const cold = story.open === 'cold', lead = leadOf(story);
  const cliffAt = lead + voice, endAt = cliffAt + CLIFF;
  const bg = artOf(story).bg, fg = onBackground(bg), dark = fg === PAPER;
  // A cold open spells out the first phrase word by word, then the usual caption lines take over with no gap.
  const opening = React.useMemo(() => (cold ? openingPhrase(story.words) : 0), [cold, story.words]);
  const lines = React.useMemo(() => captionLines(story.words.slice(opening)), [story.words, opening]);
  const ready = useFonts();
  // The title as the caption's tab: Instrument Serif at 64, two lines at most, as wide as its longest line.
  const tab = React.useMemo(() => {
    if (!ready) return { width: 400, rows: 1, bigRows: 1 };
    const bigRows = wrapTitle(story.title, titleSize(story.title), 870 - 96, -2).lines.length;
    let size = TAB_SIZE, fit = wrapTitle(story.title, size, BLOCK_WIDTH - 68);
    while (fit.lines.length > 2 && size > 40) { size -= 4; fit = wrapTitle(story.title, size, BLOCK_WIDTH - 68); }
    // The tab is as wide as the caption box, so the two read as one block.
    return { width: BLOCK_WIDTH, rows: fit.lines.length, size, bigRows };
  }, [ready, story.title]);
  const tabSize = (tab as any).size ?? TAB_SIZE;
  const tabHeight = Math.round(tab.rows * tabSize * 1.06 + 4 + 22 + 18);
  const bigHeight = Math.round((tab as any).bigRows * titleSize(story.title) * 0.95 + 8 + 40 + 46);

  // The artwork pushes in from 100% to 112% across the story, then on to 118% through the cliffhanger.
  const push = t < cliffAt ? interpolate(t, [0, cliffAt], [1, 1.12], clamp) : interpolate(t, [cliffAt, endAt], [1.12, 1.18], clamp);
  // In a cold open the artwork gives one quick pop at 1.2 seconds, so the frame keeps changing in the first three.
  const scale = push + (cold && t >= 1.2 ? 0.07 * Math.exp(-(t - 1.2) * 7) : 0);

  // When the first caption appears the big slab shrinks into the tab on top of the caption box, in about 300 ms,
  // so the title visibly becomes the caption's heading.
  // A cold open has no big slab: the title is the caption's small label from the first frame.
  const tuck = cold ? 1 : interpolate(t, [LEAD - 0.3, LEAD], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const mix = (from: number, to: number) => from + (to - from) * tuck;
  const big = titleSize(story.title);

  const ms = (t - lead) * 1000;
  let lineAt = -1;
  lines.forEach((l, i) => { if (ms >= l[0].start) lineAt = i; });
  const line = lineAt >= 0 ? lines[lineAt] : null;
  let lit = -1;
  if (line) line.forEach((w, i) => { if (ms >= w.start) lit = i; });
  const wash = interpolate(t, [cliffAt, cliffAt + 0.4], [0, 0.35], clamp);
  const progress = interpolate(t, [lead, cliffAt], [0, 100], clamp);

  if (!ready) return <AbsoluteFill style={{ background: bg }} />;
  return (
    <AbsoluteFill style={{ background: bg, fontFamily: INTER, color: INK }}>
      {story.audio ? <Sequence from={f(lead)} durationInFrames={f(voice) + 2}><Audio src={staticFile(story.audio)} /></Sequence> : null}
      {cold ? (
        <>
          {/* A soft hit as the first word lands, and a lighter one under the stamp. */}
          <Sequence from={0} durationInFrames={f(0.5)}><Audio src={staticFile('audio/hit.wav')} volume={0.7} /></Sequence>
          <Sequence from={f(0.5)} durationInFrames={f(0.5)}><Audio src={staticFile('audio/hit.wav')} volume={0.35} /></Sequence>
        </>
      ) : (
        <Sequence from={0} durationInFrames={f(4.6)}><Audio src={staticFile('audio/sting.mp3')} startFrom={f(STING_SKIP)} volume={0.9} /></Sequence>
      )}
      {/* The story stops on its last word and the sting answers it, the same one the app plays. */}
      <Sequence from={f(cliffAt + 0.1)} durationInFrames={f(4.6)}><Audio src={staticFile('audio/sting.mp3')} startFrom={f(STING_SKIP)} volume={0.9} /></Sequence>
      {t < endAt + SWIPE ? (
        <>
          {/* The square is a window: the artwork pushes in inside it and never climbs over the top row. */}
          <div style={{ position: 'absolute', left: 0, top: 330, width: 1080, height: 1080, overflow: 'hidden' }}><div style={{ width: 1080, height: 1080, transform: `scale(${scale})`, transformOrigin: '50% 50%' }}><Art story={story} size={1080} /></div></div>
          {wash > 0 ? <AbsoluteFill style={{ background: `rgba(23,25,27,${wash})` }} /> : null}
          <div style={{ position: 'absolute', left: 72, top: 196, width: 878, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 40, letterSpacing: -1.5, color: fg }}>pliny.</span>
            {story.tag ? <span style={{ height: 48, boxSizing: 'border-box', padding: '0 18px', border: `3px solid ${fg}`, borderRadius: 24, fontFamily: GROTESK, fontWeight: 700, fontSize: 24, letterSpacing: 3, textTransform: 'uppercase', color: fg, display: 'flex', alignItems: 'center' }}>{story.tag}</span> : null}
          </div>
          {t >= lead ? (
            <div style={{ position: 'absolute', left: 72, top: 276, width: 878, height: 10, borderRadius: 5, background: dark ? 'rgba(247,247,244,0.25)' : 'rgba(23,25,27,0.22)' }}>
              <div style={{ width: `${progress}%`, height: 10, borderRadius: 5, background: fg }} />
              <span style={{ position: 'absolute', right: -6, top: -7, width: 24, height: 24, borderRadius: 12, background: YELLOW, border: `3px solid ${INK}`, boxSizing: 'border-box' }} />
            </div>
          ) : null}
          {cold ? <Stamp t={t} /> : null}
          {line ? <Caption line={line} lit={lit} dark={dark} /> : cold && opening > 0 ? <Opening words={story.words.slice(0, opening)} ms={ms} /> : null}
          <div style={{ position: 'absolute', left: mix(60, BLOCK_LEFT), bottom: mix(520, 1920 - CAPTION_TOP), width: mix(870, BLOCK_WIDTH), height: mix(bigHeight, tabHeight), boxSizing: 'border-box', overflow: 'hidden', background: PAPER, borderStyle: 'solid', borderColor: INK, borderWidth: `4px 4px ${mix(4, 0)}px 4px`, boxShadow: `${mix(16, 0)}px ${mix(16, 0)}px 0 ${INK}` }}>
            {tuck < 1 ? <span style={{ position: 'absolute', left: 44, top: 40, width: 870 - 96, fontFamily: SERIF, fontWeight: 400, fontSize: big, lineHeight: 0.95, letterSpacing: -2, color: INK, opacity: 1 - Math.min(1, tuck * 2), transform: `scale(${mix(1, tabSize / big)})`, transformOrigin: '0% 0%' }}>{story.title}</span> : null}
            {tuck > 0 ? <span style={{ position: 'absolute', left: 30, top: 22, width: BLOCK_WIDTH - 68, fontFamily: SERIF, fontWeight: 400, fontSize: tabSize, lineHeight: 1.06, letterSpacing: -1, color: INK, opacity: Math.max(0, tuck * 2 - 1) }}>{story.title}</span> : null}
          </div>
        </>
      ) : null}
      {t >= endAt ? (
        <AbsoluteFill style={{ transform: `translateY(${interpolate(t, [endAt, endAt + SWIPE], [1920, 0], { ...clamp, easing: Easing.out(Easing.cubic) })}px)` }}>
          <EndCard story={story} />
        </AbsoluteFill>
      ) : null}
      {/* The designed cover sits on the first two frames, too brief to notice, so the networks have it to use as the thumbnail. */}
      {frame < COVER_FRAMES ? <Cover story={story} /> : null}
    </AbsoluteFill>
  );
};
