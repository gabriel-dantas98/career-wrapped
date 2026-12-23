export type Water = { unit: 'monster' | 'cocaCola' | 'galao'; full: number; percent: number };
export type Block =
  | { t: 'year'; text: string; at: number }
  | { t: 'pre' | 'sub'; text: string; at: number }
  | { t: 'h1'; text: string; size?: 'lg' | 'xl'; at: number }
  | { t: 'count'; to: number; decimals?: number; prefix?: string; unit: string; at: number }
  | { t: 'chips' | 'lines'; items: string[]; at: number }
  | { t: 'facts'; items: { v: string; l: string; reference?: string; water?: Water }[]; at: number }
  | { t: 'rows'; rows: { a: string; b: string; c: string }[]; at: number }
  | { t: 'quote'; text: string; at: number }
  | { t: 'orb'; at: number }
  | ArtBlock
  | { t: 'card'; label: string; name: string; avatar?: {kind: 'moon'|'lyre'|'shield'|'compass'|'prism'|'quill'; badge: 'hex'|'star'|'shield'|'round'; color: string; emblem: string[]}; who: string; cells: { s: string; v: string; l: string }[]; at: number };

export type ArtKind = 'review' | 'totems' | 'city' | 'tower' | 'ring' | 'badges' | 'crystal' | 'slabs';
export type ArtBlock = { t: 'art'; kind: ArtKind; height: number; data: Record<string, unknown>; at: number };

/** stage.tsx draws arrival, avenue and reveal; worlds.tsx draws the rest. */
export type Stage = {
  kind: 'arrival' | 'avenue' | 'reveal' | 'branches' | 'podium' | 'tunnel' | 'crates' | 'band' | 'clock' | 'echo' | 'coins' | 'paper' | 'badges' | 'network';
  data: Record<string, unknown>;
  /** pinned to the highlight of the 3D, from beat `labelAt` (default 5) */
  label?: string;
  labelAt?: number;
};

export type Scene = {
  bg: string;
  fg: string;
  accent: string;
  label: string;
  display: string;
  panel: string;
  panelLabel: string;
  decorOpacity: number;
  /** theme colors, used by the 3D art for variety */
  palette: string[];
  kicker: string;
  bars: number;
  from: number;
  frames: number;
  blocks: Block[];
  /** full-frame 3D behind the text; without WebGL the scene falls back to its art block */
  stage?: Stage;
  /** bottom: all text in the lower part. split: up to the count on top, the rest at the bottom.
   *  cover: like split, and the 3D dims when the facts arrive */
  layout?: 'bottom' | 'split' | 'cover';
  /** what the soundtrack plays here (MOODS in video/composer.mjs) */
  mood?: string;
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
  soundtrack?: string;
  theme: { name: string; ink: string };
  scenes: Scene[];
};
