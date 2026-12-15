export type Block =
  | { t: 'year'; text: string; at: number }
  | { t: 'pre' | 'sub'; text: string; at: number }
  | { t: 'h1'; text: string; size?: 'lg' | 'xl'; at: number }
  | { t: 'count'; to: number; decimals?: number; prefix?: string; unit: string; at: number }
  | { t: 'chips' | 'lines'; items: string[]; at: number }
  | { t: 'facts'; items: { v: string; l: string }[]; at: number }
  | { t: 'bars'; values: number[]; labels: string[]; hi: number; at: number }
  | { t: 'rows'; rows: { a: string; b: string; c: string }[]; at: number }
  | { t: 'split'; parts: { name: string; pct: number; bg: string; fg: string }[]; at: number }
  | { t: 'heights'; bars: { name: string; h: number; label: string; hi: boolean }[]; at: number }
  | { t: 'clock'; hour: number; label: string; at: number }
  | { t: 'quote'; text: string; at: number }
  | { t: 'orb'; at: number }
  | ArtBlock
  | { t: 'card'; label: string; name: string; who: string; cells: { s: string; v: string; l: string }[]; at: number };

export type ArtKind = 'totems' | 'city' | 'tower' | 'ring' | 'badges' | 'crystal' | 'slabs';
export type ArtBlock = { t: 'art'; kind: ArtKind; height: number; data: Record<string, unknown>; at: number };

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
