// The post's cover: a still to set by hand as the Reel's cover, and the picture the watch page shows.
// The title, huge, on the story's bright ground, with "pliny." small and the TRUE STORY stamp. Everything
// that matters sits inside the middle 3:4 of the frame, which is what Instagram's grid keeps.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { GROTESK, INK, INTER, useFonts, type Story } from './parts';
import { fitSize, groundOf, rowsOf } from './Reel';

export const Cover: React.FC<{ story: Story }> = ({ story }) => {
  const ground = groundOf(story);
  const ready = useFonts();
  if (!ready) return <AbsoluteFill style={{ background: ground }} />;
  const words = story.title.split(/\s+/).map((text) => ({ text }));
  const size = fitSize(words, 230, 96, 900, 900);
  const rows = rowsOf(words, size, 900);
  return (
    <AbsoluteFill style={{ background: ground, fontFamily: INTER, color: INK }}>
      <div style={{ position: 'absolute', left: 90, top: 300 }}><span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 52, letterSpacing: -1.5 }}>pliny.</span></div>
      <div style={{ position: 'absolute', right: 96, top: 300, transform: 'rotate(-9deg)', background: INK, padding: '12px 24px', fontFamily: GROTESK, fontWeight: 700, fontSize: 40, letterSpacing: 4, color: ground }}>TRUE STORY</div>
      <div style={{ position: 'absolute', left: 90, top: 460, width: 900, height: 1060, display: 'flex', flexDirection: 'column', justifyContent: 'center', fontWeight: 800, fontSize: size, lineHeight: 1.04, letterSpacing: -2 }}>
        {rows.map((row, r) => <div key={r} style={{ display: 'flex', gap: size * 0.24, whiteSpace: 'nowrap' }}>{row.map((w, i) => <span key={i}>{w.text}</span>)}</div>)}
      </div>
    </AbsoluteFill>
  );
};
