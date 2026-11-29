// The post's cover: a still, with the title inside the band Instagram's 3:4 grid crop keeps.
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Art, GROTESK, INTER, Slab, artOf, onBackground, useFonts, type Story } from './parts';

export const Cover: React.FC<{ story: Story }> = ({ story }) => {
  const bg = artOf(story).bg;
  const ready = useFonts();
  if (!ready) return <AbsoluteFill style={{ background: bg }} />;
  return (
    <AbsoluteFill style={{ background: bg, fontFamily: INTER }}>
      <div style={{ position: 'absolute', left: 0, top: 0 }}><Art story={story} size={1080} /></div>
      <div style={{ position: 'absolute', left: 72, top: 276 }}><span style={{ fontFamily: GROTESK, fontWeight: 700, fontSize: 48, letterSpacing: -1.5, color: onBackground(bg) }}>pliny.</span></div>
      <Slab story={story} bottom={480} scale={1.08} />
    </AbsoluteFill>
  );
};
