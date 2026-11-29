// The whole story as a wide video for YouTube: the artwork on the left, and on the right the title, the
// chapter, and the sentence being spoken, with its words filling in as the voice reaches them.
// The sound is one file made beforehand: the opening, the sting, the rest of the story, the sting again.
import React from 'react';
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from 'remotion';
import { Art, GROTESK, INK, INTER, PAPER, SERIF, YELLOW, artOf, useFonts, type Story, type Word } from './parts';

export const FULL_FPS = 12; // little moves on screen, so a low frame rate keeps the render quick and the file small
const END = 7;              // seconds the closing card holds after the sound ends
const MUTE = '#66696B', FAINT = '#A3A5A1';

export type Chapter = { title: string; start: number };
export type FullStory = Story & { chapters: Chapter[] };

export const fullFrames = (story: FullStory) => Math.ceil((story.duration_ms / 1000 + END) * FULL_FPS);

/** The story cut into sentences, each a run of timed words. A very long sentence is split at a pause. */
function sentences(words: Word[]): Word[][] {
  const out: Word[][] = [];
  let run: Word[] = [];
  words.forEach((w, i) => {
    run.push(w);
    const stop = /[.?!]["”’)]?$/.test(w.text) || w.para_end;
    const pause = /[,;:]["”’)]?$/.test(w.text);
    if (!words[i + 1] || stop || (pause && run.length >= 26)) {
      out.push(run);
      run = [];
    }
  });
  return out;
}

const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

export const Full: React.FC<{ story: FullStory }> = ({ story }) => {
  const frame = useCurrentFrame();
  const ms = (frame / FULL_FPS) * 1000;
  const ready = useFonts();
  const runs = React.useMemo(() => sentences(story.words), [story.words]);
  const bg = artOf(story).bg;
  if (!ready) return <AbsoluteFill style={{ background: PAPER }} />;

  // The sentence on screen is the last one whose first word has been reached. It stays up through any pause after it.
  let at = 0;
  runs.forEach((r, i) => { if (ms >= r[0].start - 120) at = i; });
  const run = runs[at] ?? [];
  let chapter = story.chapters[0];
  story.chapters.forEach((c) => { if (ms >= c.start) chapter = c; });
  const count = story.chapters.length;
  const size = story.title.length > 44 ? 64 : story.title.length > 28 ? 76 : 92;
  const done = ms >= story.duration_ms;

  return (
    <AbsoluteFill style={{ background: PAPER, color: INK, fontFamily: INTER }}>
      {story.audio ? <Audio src={staticFile(story.audio)} /> : null}
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1080, background: bg }}><Art story={story} size={1080} /></div>
      <div style={{ position: 'absolute', left: 1080, top: 0, width: 840, height: 1080, boxSizing: 'border-box', padding: '56px 64px 52px', display: 'flex', flexDirection: 'column', borderLeft: `4px solid ${INK}` }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 44, letterSpacing: -1.5 }}>pliny.</span>
          {story.tag ? <span style={{ border: `3px solid ${INK}`, borderRadius: 30, padding: '8px 20px', fontFamily: GROTESK, fontWeight: 700, fontSize: 20, letterSpacing: 3, textTransform: 'uppercase' }}>{story.tag}</span> : null}
        </div>
        <h1 style={{ margin: '44px 0 0', fontFamily: SERIF, fontWeight: 400, fontSize: size, lineHeight: 0.98, letterSpacing: -1 }}>{story.title}</h1>
        {!done ? (
          <>
            <div style={{ marginTop: 36, paddingTop: 22, borderTop: `3px solid ${INK}`, fontFamily: GROTESK, fontWeight: 700, fontSize: 21, letterSpacing: 3.5, textTransform: 'uppercase', color: MUTE }}>
              {count > 1 ? `Part ${story.chapters.indexOf(chapter) + 1} of ${count}. ` : ''}{chapter?.title ?? ''}
            </div>
            <p style={{ margin: '22px 0 0', fontSize: run.reduce((n, w) => n + w.text.length + 1, 0) > 230 ? 34 : 40, lineHeight: 1.32, fontWeight: 700, flex: 1, overflow: 'hidden' }}>
              {run.map((w, i) => <span key={i} style={{ color: ms >= w.start ? INK : FAINT }}>{w.text} </span>)}
            </p>
          </>
        ) : (
          <div style={{ marginTop: 36, paddingTop: 30, borderTop: `3px solid ${INK}`, flex: 1, display: 'flex', flexDirection: 'column', gap: 26 }}>
            <span style={{ fontFamily: SERIF, fontSize: 68, lineHeight: 1 }}>Want stories like this, <em>made for you?</em></span>
            <span style={{ fontSize: 30, fontWeight: 700 }}>Join the waitlist.</span>
            <span style={{ alignSelf: 'flex-start', background: YELLOW, border: `4px solid ${INK}`, boxShadow: `10px 10px 0 ${INK}`, padding: '12px 24px', fontFamily: GROTESK, fontWeight: 700, fontSize: 64, letterSpacing: -2, lineHeight: 1 }}>itspliny.com</span>
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, fontFamily: GROTESK, fontWeight: 700, fontSize: 20, letterSpacing: 1, color: MUTE }}>
          <span>{clock(Math.min(ms, story.duration_ms))}</span>
          <div style={{ flex: 1, height: 6, background: '#D9D9D3' }}><div style={{ width: `${Math.min(100, (ms / story.duration_ms) * 100)}%`, height: 6, background: INK }} /></div>
          <span>{clock(story.duration_ms)}</span>
        </div>
        <div style={{ marginTop: 16, fontSize: 20, color: MUTE }}>{story.sources ? `${story.sources}. ` : ''}Narrated with AI voice. itspliny.com</div>
      </div>
    </AbsoluteFill>
  );
};
