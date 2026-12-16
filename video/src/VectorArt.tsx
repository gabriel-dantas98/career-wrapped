// Same timeline, tool list and measurements on browsers without WebGL 2.
import { spring, useCurrentFrame } from 'remotion';
import { siClaude, siCursor, siGithub } from 'simple-icons';
import { blossom } from './blossom';
import type { ArtBlock, Scene } from './types';

const tau = Math.PI * 2;
const icons: Record<string, string> = {
  github: siGithub.path, cursor: siCursor.path, claude: siClaude.path,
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

function Plotter({ t, x, y, accent }: { t: number; x: number; y: number; accent: string }) {
  const dx = 316 + Math.cos(t / 31) * 10, dy = -Math.sin(t / 14) * 13;
  const enter = spring({ frame: t + 7, fps: 30, config: { damping: 16, stiffness: 110 } });
  const blink = Math.max(0.08, Math.min(1, Math.abs(t % 83 - 60) / 3));
  const light = '#78FFEE', ink = '#162039';
  return <g transform={`translate(${dx} ${dy})`} fill="#F5F8FF">
    {t > 10 && <line x1={-42 * enter} y1={54 * enter} x2={x - dx} y2={y - dy}
      stroke={light} strokeWidth="4" strokeDasharray="9 8" strokeDashoffset={-t * 4}/>}
    <g transform={`scale(${enter})`}>
      <path d="M-52 13H52L33 93H-33Z" fill={ink}/>
      <path d="M-52 13H52L36 79H-36Z"/>
      {[0, 1].map(i => <ellipse key={i} cy={105 + i * (16 + Math.sin(t / 5) * 5)}
        rx={25 - i * 9} ry="4" fill="none" stroke={light} strokeWidth="5"/>)}
      <g transform={`translate(0 -40) rotate(${4 * Math.sin(t / 12)})`}>
        <g transform={`translate(48 -52) rotate(${20 + Math.sin(t / 7) * 9})`}>
          <path d="M0 0V-44" stroke={ink} strokeWidth="8"/>
          <circle cy="-44" r="12" fill="#FF8C37"/>
        </g>
        <rect x="-105" y="-27" width="210" height="54" rx="18" fill={ink} stroke={accent} strokeWidth="5"/>
        <rect x="-92" y="-65" width="184" height="130" rx="49"/>
        <rect x="-83" y="-47" width="150" height="94" rx="38" fill="#070F28"/>
        {[-46, 9].map(left => <rect key={left} x={left} y={y * 0.05 - 20 * blink}
          width="18" height={40 * blink} rx="9" fill={light}/>)}
      </g>
      <g transform={`translate(-42 54) rotate(${Math.atan2(y - dy - 54, x - dx + 42) * 360 / tau})`}>
        <circle r="20" fill={ink}/>
        <path d="M15-18H64L84 0 64 18H15Z" fill={accent}/>
        <rect x="10" y="-18" width="54" height="36" rx="10"/>
      </g>
    </g>
  </g>;
}

function Slabs({ scene, frame }: { scene: Scene; frame: number }) {
  const { accent, palette, fg, bg } = scene;
  return <>{[-1, 1, 0].map((side, i) => {
    const t = frame - i * 6;
    const e = (side ? 0.78 : 1) * spring({ frame: t, fps: 30, config: { damping: 15, stiffness: 80 } });
    const wave = Math.sin(frame / 28 + i * 2);
    const x = -106 + side * 232, y = (side ? -33 : 26) - 15 * wave;
    const rows = [0, 1, 1, 2, 1, 0, 0].map((indent, j) => ({
      x: -144 + indent * 24, y: -50 + j * 23,
      first: 34 + (j * 23 + i * 11) % 64, second: 50 + (j * 41 + i * 19) % 62,
      reveal: Math.min(1, Math.max(0, (t - j * (side ? 3 : 9)) / 9)),
    }));
    const active = Math.floor(Math.max(0, t) / 9) % rows.length;
    const row = rows[active];
    const cursor = row.x + (row.first + row.second + 24) * row.reveal;
    return <g key={side}>
      <g transform={`translate(${x} ${y}) rotate(${side * (9 + wave * 3)}) scale(${e})`}>
        <rect x="-177" y="-126" width="354" height="252" rx="20" fill={bg} stroke={side ? palette[2] : accent} strokeWidth="10"/>
        {[accent, fg, palette[2]].map((color, j) => <circle key={j} cx={-140 + j * 23} cy="-90" r="7" fill={color}/>)}
        {rows.map(({ x, y, first, second, reveal }, j) => (
          <g key={j} transform={`translate(${x} ${y}) scale(${reveal} 1)`}>
            <rect y="-4" width={first} height="8" rx="4" fill={j % 3 ? accent : palette[2]}/>
            <rect x={first + 12} y="-4" width={second} height="8" rx="4" fill={fg}/>
          </g>
        ))}
        <rect x={cursor - 2} y={row.y - 9} width="5" height="18" fill={accent}/>
      </g>
      {!side && <Plotter t={t} x={x + cursor * e} y={y + row.y * e} accent={accent}/>}
    </g>;
  })}</>;
}

function Illustration({ b, scene, f }: { b: ArtBlock; scene: Scene; f: number }) {
  const { fg, accent, bg } = scene;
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
            {tool === 'codex' ? <>
              <rect width={24} height={24} rx={5} fill="#101020"/>
              <path d={blossom} fill="white" transform={`scale(${24 / 716})`}/>
            </> : <>
            <path d={icons[tool]} fill={accent} transform="translate(1.2 1.5)" fillRule="evenodd"/>
            <path d={icons[tool]} fill={tool === 'claude' ? '#' + siClaude.hex : fg} fillRule="evenodd"/>
            </>}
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
    case 'review':
      return <g transform={`translate(0 ${12 * Math.sin(f / 15)}) scale(${enter(0)})`}>
        <rect x="-260" y="-155" width="400" height="280" rx="38" fill={fg}/>
        <rect x="-228" y="-126" width="336" height="206" rx="24" fill="#111328"/>
        <path d="M-182-66H-48M-182-22H-15M-182 22H-68" stroke={accent} strokeWidth={18}/>
        <rect x="60" y="-50" width="214" height="154" rx="58" fill={fg} stroke={bg} strokeWidth={10}/>
        <rect x="82" y="-22" width="170" height="94" rx="36" fill="#111328"/>
        {[132,201].map(x => <rect key={x} x={x} y={6} width={18} height={f % 80 < 4 ? 5 : 36} rx={9} fill="#80ffea"/>)}
      </g>;
    case 'slabs': return <Slabs scene={scene} frame={f}/>;
    case 'tower': {
      const ratio = Number(b.data.stackM) / Number(b.data.unitM);
      const load = Math.min(1, f / 88);
      return <g transform="translate(0 307)">
        {Array.from({ length: 58 }, (_, i) => <g key={i} transform={`translate(${-155 + Math.sin(i * 5 + f / 36) * 7} ${-i * 10}) scale(${enter(i * 1.35)})`}>
          <path d="M-158 0 0-44 158 0 0 44Z" fill={fg} stroke={accent} strokeWidth="2"/>
        </g>)}
        {Array.from({ length: Math.min(12, Math.floor(ratio)) }, (_, i) =>
          <g key={i} transform={`translate(184 ${-i * 580 / ratio}) scale(${580 / ratio / 120 * load})`}>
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
