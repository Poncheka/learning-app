// The post's cover: the story's card from the app, stood upright. The card's background, its artwork running off
// the frame's top right corner, the story's title set like the app's cards (capitals, heavy, tight, closed with a full stop) at
// the bottom left, and under it the interest as an outlined pill with "pliny." beside it. The title is the hook: short enough to read in
// a glance. Everything that matters sits inside the middle 3:4 of the frame, which is what Instagram's grid keeps.
// It is saved as a still for each post, and it is how the video opens, so the grid and the first frame match.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { GROTESK, artOf, textOf, useFonts, type Story } from './parts';
import { CardArt, fitSize, gapAt, rowsOf } from './Reel';

export const Cover: React.FC<{ story: Story }> = ({ story }) => {
  const bg = artOf(story).bg, fg = textOf(story);
  const ready = useFonts();
  if (!ready) return <AbsoluteFill style={{ background: bg }} />;
  // The card's title, as the app sets it: capitals, with a full stop unless it already ends in a mark.
  const title = story.title.trim().toUpperCase().replace(/([^.?!])$/, '$1.');
  const words = title.split(/\s+/).map((text) => ({ text }));
  const size = fitSize(words, 132, 60, 620, 900);
  const rows = rowsOf(words, size, 900);
  return (
    <AbsoluteFill style={{ background: bg, color: fg }}>
      <CardArt story={story} />
      <div style={{ position: 'absolute', left: 90, top: 860, width: 900, height: 620, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', fontFamily: GROTESK, fontWeight: 700, fontSize: size, lineHeight: 0.98, letterSpacing: -size * 0.025 }}>
        {rows.map((row, r) => <div key={r} style={{ display: 'flex', gap: gapAt(size), whiteSpace: 'nowrap' }}>{row.map((w, i) => <span key={i}>{w.text}</span>)}</div>)}
      </div>
      {/* The interest on the left and the name on the right, on one line under the title, clear of the artwork. */}
      <div style={{ position: 'absolute', left: 90, top: 1524, width: 900, height: 76, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {story.tag ? <span style={{ height: 76, boxSizing: 'border-box', padding: '0 34px', borderRadius: 38, border: `3px solid ${fg}`, display: 'flex', alignItems: 'center', fontFamily: GROTESK, fontWeight: 700, fontSize: 30, letterSpacing: 5, textTransform: 'uppercase' }}>{story.tag}</span> : <span />}
        <span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 56, letterSpacing: -1.5 }}>pliny.</span>
      </div>
    </AbsoluteFill>
  );
};
