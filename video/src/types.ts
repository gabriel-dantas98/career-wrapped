/** `out`: beat when the block leaves, handing its place to the next ones. */
export type Block = { out?: number } & (
  | { t: 'year'; text: string; at: number }
  | { t: 'pre' | 'sub'; text: string; at: number }
  | { t: 'h1'; text: string; size?: 'lg' | 'xl'; at: number }
  | { t: 'count'; to: number; decimals?: number; prefix?: string; unit: string; hero?: boolean; at: number }
  | { t: 'chips' | 'lines'; items: string[]; at: number }
  | { t: 'facts'; items: { v: string; l: string }[]; at: number }
  | { t: 'bars'; values: number[]; labels: string[]; hi: number; at: number }
  | { t: 'rows'; rows: { a: string; b: string; c: string }[]; at: number }
  | { t: 'split'; parts: { name: string; pct: number; bg: string; fg: string }[]; at: number }
  | { t: 'heights'; bars: { name: string; h: number; label: string; hi: boolean }[]; at: number }
  | { t: 'clock'; hour: number; label: string; at: number }
  | { t: 'quote'; text: string; /** frames per typed character */ step: number; at: number }
  | { t: 'orb'; at: number }
  | { t: 'card'; hi: string; alt: string; label: string; name: string; who: string; cells: { s: string; v: string; l: string }[]; at: number }
);

/** Full-frame 3D behind the text: stage.tsx (arrival, avenue, reveal) and worlds.tsx (the rest). */
export type Stage = {
  kind: 'arrival' | 'avenue' | 'reveal' | 'branches' | 'podium' | 'tunnel' | 'crates' | 'band' | 'clock' | 'echo' | 'coins' | 'paper' | 'badges' | 'network' | 'party';
  data: Record<string, unknown>;
  /** pinned to the highlight of the stage, from beat `labelAt` (default 5) */
  label?: string;
  labelAt?: number;
};

export type Scene = {
  bg: string;
  fg: string;
  accent: string;
  /** theme colors, used by the 3D art for variety */
  palette: string[];
  kicker: string;
  bars: number;
  from: number;
  frames: number;
  blocks: Block[];
  /** what the soundtrack plays here (MOODS in video/music.mjs) */
  mood?: string;
  stage: Stage;
  /** bottom: all text in the lower part; split: first block on top, the rest at the bottom; none: centered */
  layout?: 'bottom' | 'split';
  enter?: 'iris' | 'zoom' | 'cut' | 'whip' | 'rise';
  /** beats when the music stops and when it slams back in */
  break?: [number, number];
  /** extra beats the review photographs, besides the settled frame */
  shots?: number[];
};

export type Script = {
  fps: number;
  barFrames: number;
  year: number;
  totalBars: number;
  durationInFrames: number;
  music: string;
  theme: { name: string; ink: string };
  scenes: Scene[];
};
