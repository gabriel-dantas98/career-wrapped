// Same timeline, tool list and measurements on browsers without WebGL 2.
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { siClaude, siCursor, siGithub } from 'simple-icons';
import type { ArtBlock, Scene } from './types';

const tau = Math.PI * 2;
const icons: Record<string, string> = {
  github: siGithub.path, cursor: siCursor.path, claude: siClaude.path,
  codex: 'M2 3h20q2 0 2 2v14q0 2-2 2H2q-2 0-2-2V5q0-2 2-2ZM5 8l4 4-4 4 2 2 6-6-6-6Zm8 7v2h6v-2Z',
  luma: 'M4 3h16v20H4ZM9 5h6v2H9Zm3 4-1.5 3-3.5.5 2.5 2.5-.5 3.5 3-1.7 3 1.7-.5-3.5 2.5-2.5-3.5-.5Z',
  linkedin: 'M2 20V9h4v11ZM2 6V2h4v4Zm7 14V9h4v2c2-4 9-3 9 3v6h-4v-6c0-3-5-3-5 0v6Z',
};

function Stars({ frame, color }: { frame: number; color: string }) {
  return <g fill={color} opacity={0.4}>{Array.from({ length: 62 }, (_, i) => {
    const radius = ((i * 173 + frame * (1 + i % 4)) % 800) / 800;
    return <circle key={i} cx={Math.cos(i * 2.4) * radius * 680} cy={Math.sin(i * 2.4) * radius * 570} r={radius * 3} />;
  })}</g>;
}

export function VectorDepth({ scene }: { scene: Scene }) {
  const f = useCurrentFrame();
  return <svg aria-hidden="true" style={{ position: 'absolute', inset: 0, opacity: 0.45 }} width="100%" height="100%"
    viewBox="-540 -480 1080 960" preserveAspectRatio="none"><Stars frame={f} color={scene.fg}/></svg>;
}

function Columns({ b, scene, frame }: { b: ArtBlock; scene: Scene; frame: number }) {
  const ring = b.kind === 'ring';
  const values = (ring ? b.data.hours : b.data.values) as number[];
  const max = Math.max(1, ...values);
  const angle = ring ? -frame / 120 : 0.74 + Math.sin(frame / 92) * 0.48;
  const size = ring ? 18 : 52;
  const bars = values.map((v, i) => {
    const a = angle + i * tau / values.length;
    const u = (i % 4 - 1.5) * 138, w = (Math.floor(i / 4) - 1) * 138;
    const x = ring ? Math.sin(a) * 310 : u * Math.cos(angle) - w * Math.sin(angle);
    const z = ring ? -Math.cos(a) * 310 : u * Math.sin(angle) + w * Math.cos(angle);
    const e = spring({ frame: frame - i * (ring ? 1.5 : 3), fps: 30 });
    return { i, x, z, h: Math.max(6, v / max * (ring ? 194 : 222) * e), peak: i === (ring ? b.data.peak : b.data.hi) };
  }).sort((a, b) => a.z - b.z);
  return <g transform="translate(0 100)">
    {ring && <ellipse rx="252" ry="105" stroke={scene.accent} strokeWidth="9" fill="none"/>}
    {bars.map(({ i, x, z, h, peak }) => <g key={i} transform={`translate(${x} ${z * 0.42}) scale(${size} 1)`}
      fill={peak ? scene.accent : ring ? scene.fg : scene.palette[1]}>
      <path d={`M-1 0V${-h}L0 ${-h - size * 0.45} 1 ${-h}V0L0 ${size * 0.45}Z`}/>
      <path fill="#000" opacity=".28" d={`M0 ${size * 0.45}v${-h}L1 ${-h}V0Z`}/>
      <path fill="#fff" opacity=".35" d={`M-1 ${-h}l1 ${-size * 0.45} 1 ${size * 0.45}-1 ${size * 0.45}Z`}/>
    </g>)}
  </g>;
}

function Illustration({ b, scene, f }: { b: ArtBlock; scene: Scene; f: number }) {
  const { fg, accent, bg, palette } = scene;
  const enter = (delay: number) => spring({ fps: 30, frame: f - delay, config: { damping: 12 } });
  switch (b.kind) {
    case 'city': case 'ring': return <Columns b={b} scene={scene} frame={f}/>;
    case 'crystal': case 'totems': {
      const tools = b.data.tools as string[];
      const orbit = b.kind === 'crystal';
      return <>
        {orbit && <g transform={`rotate(${f * 0.6}) scale(${enter(0)})`}>
          <path d="M0-158 139-79 139 79 0 158-139 79-139-79Z" fill={accent} stroke={fg} strokeWidth="3"/>
          <path d="M0-158 98 55-98 55ZM-139-79-98 55 0 158 98 55 139-79" stroke={fg} strokeWidth="3" fill="none"/>
          <path d="M0-158 139-79 98 55Z" fill="white" opacity=".3"/>
          <path d="M0 158 98 55-98 55Z" fill="black" opacity=".4"/>
        </g>}
        {tools.map((tool, i) => {
          const a = f / 45 + i * tau / tools.length;
          const x = orbit ? Math.cos(a) * 355 : (i - (tools.length - 1) / 2) * Math.min(214, 925 / tools.length);
          const y = orbit ? Math.sin(a) * 207 : (i % 2 ? 88 : -88) + Math.sin(f / 18 + i) * 35;
          const scale = (orbit ? 2.9 : Math.min(7.6, 31 / tools.length)) * enter(i * 6);
          return <g key={tool} transform={`translate(${x} ${y}) rotate(${Math.sin(a) * 12}) scale(${scale}) translate(-12 -12)`}>
            <path d={icons[tool]} fill={accent} transform="translate(1.2 1.5)" fillRule="evenodd"/>
            <path d={icons[tool]} fill={tool === 'claude' ? '#' + siClaude.hex : fg} fillRule="evenodd"/>
          </g>;
        })}
      </>;
    }
    case 'badges': {
      const n = Math.min(15, Number(b.data.count));
      return <>{Array.from({ length: n }, (_, i) => {
        const row = Math.floor(i / 5), cols = Math.min(5, n - row * 5);
        const x = (i % 5 - (cols - 1) / 2) * 168;
        const y = (row - (Math.ceil(n / 5) - 1) / 2) * 106 - 36;
        return <g key={i} transform={`translate(${x} ${y}) rotate(${Math.sin(f / 14 + i * 1.3) * 12}) scale(${enter(i * 3)})`}>
          <path d="M-20 0 0-58 20 0" stroke={accent} strokeWidth="7" fill="none"/>
          <rect x="-58" width="116" height="84" rx="12" fill={fg}/>
          <path d="M-26 17H26" stroke={bg} strokeWidth="6"/>
          {i < Number(b.data.hosted) ? <path d="M0 22 7 40 27 41 12 54 16 73 0 62-16 73-12 54-27 41-7 40Z" fill={accent}/>
            : <path d="M-37 43H37M-37 60H12" stroke={bg} strokeWidth="8"/>}
        </g>;
      })}</>;
    }
    case 'slabs':
      return <>{Array.from({ length: 20 }, (_, i) => {
        const z = (i * 71 + f) % 220 / 220;
        const r = 40 + z * z * 620;
        return <g key={i} opacity={z} transform={`translate(${Math.cos(i * 2.4) * r} ${Math.sin(i * 2.4) * r * 0.62}) scale(${0.18 + z * z * 2.8})`}>
          {Array.from({ length: 8 }, (_, j) => <rect key={j} rx="2" x={-56 + (j % 3) * 10} y={j * 12 - 48}
            width={30 + (j * 23 + i * 11) % 80} height="7" fill={j === 0 ? accent : (i + j) % 5 ? fg : palette[2]}/>)}
        </g>;
      })}</>;
    case 'tower': {
      const ratio = Number(b.data.stackM) / Number(b.data.unitM);
      const load = Math.min(1, f / 88);
      return <g transform="translate(0 307)">
        {Array.from({ length: 58 }, (_, i) => <g key={i} transform={`translate(${-155 + Math.sin(i * 5 + f / 36) * 7} ${-i * 10}) scale(${enter(i * 1.35)})`}>
          <path d="M-158 0 0-44 158 0 0 44Z" fill={fg} stroke={accent} strokeWidth="2"/>
        </g>)}
        {Array.from({ length: Math.min(12, Math.max(1, Math.floor(ratio))) }, (_, i) =>
          <g key={i} transform={`translate(184 ${-i * 580 / ratio}) scale(${Math.min(580 / ratio, 610) / 120 * load})`}>
            <path d="M-9 0V-88L0-120 9-88V0ZM-19 0V-60L-13-79-9-60V0ZM19 0V-60L13-79 9-60V0Z" fill={fg}/>
            <rect x="-9" y="-68" width="18" height="10" fill={accent}/>
          </g>)}
      </g>;
    }
  }
}

export function VectorArt({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const frame = useCurrentFrame();
  return <svg aria-hidden="true" data-art={b.kind} viewBox={`-540 ${-b.height / 2} 1080 ${b.height}`} width="1080" height={b.height}>
    <Stars frame={frame} color={scene.fg}/>
    <Illustration b={b} scene={scene} f={Math.max(0, frame - b.at * 15)}/>
  </svg>;
}
