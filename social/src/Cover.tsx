// The post's cover: the story's card from the app, stood upright, carrying the hook. The card's background and
// artwork, "pliny." at the top left, the hook set big at the bottom left, and the title as a small serif line
// under it. Everything that matters sits inside the middle 3:4 of the frame, which is what Instagram's grid
// keeps. It is saved as a still for each post, and it is the video's closing beat, where the thumbnail is taken.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { GROTESK, SERIF, artOf, textOf, useFonts, type Story } from './parts';
import { CardArt, fitSize, gapAt, rowsOf } from './Reel';

export const Cover: React.FC<{ story: Story }> = ({ story }) => {
  const bg = artOf(story).bg, fg = textOf(story);
  const ready = useFonts();
  if (!ready) return <AbsoluteFill style={{ background: bg }} />;
  // The hook is what makes someone tap. A story with none falls back to its title.
  const words = (story.hook || story.title).trim().split(/\s+/).map((text) => ({ text }));
  const size = fitSize(words, 150, 64, 760, 900);
  const rows = rowsOf(words, size, 900);
  return (
    <AbsoluteFill style={{ background: bg, color: fg }}>
      <CardArt story={story} top={240} size={520} />
      <div style={{ position: 'absolute', left: 90, top: 300 }}><span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 56, letterSpacing: -1.5 }}>pliny.</span></div>
      <div style={{ position: 'absolute', left: 90, top: 760, width: 900, height: 760, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', fontFamily: GROTESK, fontWeight: 700, fontSize: size, lineHeight: 1.04, letterSpacing: -2 }}>
        {rows.map((row, r) => <div key={r} style={{ display: 'flex', gap: gapAt(size), whiteSpace: 'nowrap' }}>{row.map((w, i) => <span key={i}>{w.text}</span>)}</div>)}
      </div>
      {story.hook ? <div style={{ position: 'absolute', left: 90, top: 1548, width: 900, fontFamily: SERIF, fontSize: 52, lineHeight: 1.04, letterSpacing: -0.5 }}>{story.title}</div> : null}
    </AbsoluteFill>
  );
};
