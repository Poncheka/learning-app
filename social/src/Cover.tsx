// The post's cover: the story's card from the app, stood upright. The card's background and artwork, the title
// large in uppercase at the bottom left as on the app's cards, and "pliny." at the top left. Everything that
// matters sits inside the middle 3:4 of the frame, which is what Instagram's grid keeps.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { GROTESK, artOf, textOf, useFonts, type Story } from './parts';
import { CardArt, fitSize, gapAt, rowsOf } from './Reel';

export const Cover: React.FC<{ story: Story }> = ({ story }) => {
  const bg = artOf(story).bg, fg = textOf(story);
  const ready = useFonts();
  if (!ready) return <AbsoluteFill style={{ background: bg }} />;
  const words = story.title.toUpperCase().split(/\s+/).map((text) => ({ text }));
  const size = fitSize(words, 190, 84, 640, 900);
  const rows = rowsOf(words, size, 900);
  return (
    <AbsoluteFill style={{ background: bg, color: fg }}>
      <CardArt story={story} top={240} size={700} />
      <div style={{ position: 'absolute', left: 90, top: 300 }}><span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 56, letterSpacing: -1.5 }}>pliny.</span></div>
      <div style={{ position: 'absolute', left: 90, top: 960, width: 900, height: 640, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', fontFamily: GROTESK, fontWeight: 700, fontSize: size, lineHeight: 1.02, letterSpacing: -2 }}>
        {rows.map((row, r) => <div key={r} style={{ display: 'flex', gap: gapAt(size), whiteSpace: 'nowrap' }}>{row.map((w, i) => <span key={i}>{w.text}</span>)}</div>)}
      </div>
    </AbsoluteFill>
  );
};
