import { Composition } from 'remotion';
import { Wrapped } from './Wrapped';
import type { Script } from './types';

// Placeholder shown in the Studio before props arrive. Real renders always get
// --props=.wrapped/video/props.json from render.mjs.
const demo: Script = {
  fps: 30, barFrames: 60, year: 2026, totalBars: 3, durationInFrames: 180, music: '', theme: { name: 'demo', ink: '#0A0F24' },
  scenes: [{ bg: '#10184D', fg: '#F2F7FF', accent: '#7FE3D0', label: '#FFFFFF', display: '#7FE3D0', panel: '#14246B', panelLabel: '#7FE3D0', decorOpacity: 0.12,
    palette: ['#7FE3D0', '#4B32E0', '#DDF1FF'], kicker: 'Career Wrapped', bars: 3, from: 0, frames: 180, blocks: [
    { t: 'art', kind: 'totems', height: 760, data: { tools: ['github', 'claude', 'codex', 'cursor', 'luma'] }, at: 0 },
    { t: 'year', text: '2026', at: 1 },
    { t: 'h1', text: 'Rode wrapped video para ver os seus números.', at: 4 },
  ] }],
};

const formats = [
  { id: 'Wrapped', width: 1080, height: 1920 },
  { id: 'WrappedHorizontal', width: 1920, height: 1080 },
];

export const Root = () => (
  <>
    {formats.map(format => (
      <Composition
        key={format.id}
        {...format}
        component={Wrapped}
        fps={30}
        durationInFrames={demo.durationInFrames}
        defaultProps={demo}
        calculateMetadata={({ props }) => ({ durationInFrames: props.durationInFrames, fps: props.fps })}
      />
    ))}
  </>
);
