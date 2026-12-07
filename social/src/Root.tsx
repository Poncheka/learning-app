import React from 'react';
import { Composition, Still } from 'remotion';
import { Reel, reelFrames, FPS } from './Reel';
import { Cover } from './Cover';
import { Full, fullFrames, FULL_FPS, type FullStory } from './Full';
import type { Story } from './parts';

const sample: Story = { slug: 'sample', title: 'A sample story', tag: 'History', art: 0, sources: 'Sources: Wikipedia', audio: '', duration_ms: 5000, words: [] };

export const Root: React.FC = () => (
  <>
    <Composition id="Reel" component={Reel} width={1080} height={1920} fps={FPS} durationInFrames={300} defaultProps={{ story: sample }}
      calculateMetadata={({ props }) => ({ durationInFrames: reelFrames(props.story) })} />
    <Composition id="Full" component={Full} width={1920} height={1080} fps={FULL_FPS} durationInFrames={120} defaultProps={{ story: { ...sample, chapters: [{ title: 'The opening', start: 2600 }], intro: 2600 } as FullStory }}
      calculateMetadata={({ props }) => ({ durationInFrames: fullFrames(props.story) })} />
    <Still id="Cover" component={Cover} width={1080} height={1920} defaultProps={{ story: sample }} />
  </>
);
