import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import {
  AbsoluteFill, Audio, Easing, Sequence, continueRender, delayRender, interpolate, interpolateColors, spring, staticFile,
  useCurrentFrame, useVideoConfig,
} from 'remotion';
import type { Block, Scene, Script } from './types';
import { WaterArt } from './WaterArt';
import { Avatar } from './Avatar';
import { Art, Depth, useWebGL } from './three';
import { Stage } from './stage';
import { LAND, typingRate } from '../score.mjs';

const BEAT = 15; // 120 BPM at 30 fps
const HEAD = "'Space Grotesk', sans-serif";
const BODY = "Inter, sans-serif";
const TRAIL = 2;
const REVEAL = BEAT + 2 * TRAIL;
const nf = (n: number, d = 0) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);

function useFonts() {
  const [handle] = useState(() => delayRender('fontes'));
  useEffect(() => {
    Promise.all([
      document.fonts.load(`700 100px 'Space Grotesk'`),
      document.fonts.load(`500 100px 'Space Grotesk'`),
      document.fonts.load('400 40px Inter'),
      document.fonts.load('600 40px Inter'),
    ]).then(() => continueRender(handle));
  }, [handle]);
}

/** 1 right on each beat, decaying to 0 before the next one. */
const pulseAt = (frame: number) => Math.exp(-((frame % BEAT) / BEAT) * 5);

export const Wrapped = (script: Script) => {
  useFonts();
  return (
    <AbsoluteFill style={{ background: script.theme?.ink ?? '#0A0F24' }}>
      {script.music ? <Audio src={script.music.startsWith('blob:') ? script.music : staticFile(script.music)} /> : null}
      {script.scenes.map((s, i) => (
        <Sequence key={i} from={s.from} durationInFrames={s.frames + (i < script.scenes.length - 1 ? REVEAL : 0)}>
          <SceneView scene={s} index={i} total={script.scenes.length} year={script.year} previous={script.scenes[i - 1]} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

// Each contour crosses the canvas in one beat. Its bend vanishes at both
// endpoints, keeping the first and last frames seamless in either orientation.
function contour(index: number, progress: number, width: number, height: number) {
  if (progress <= 0) return 'inset(100% 0 0 0)';
  if (progress >= 1) return 'none';
  const p = (x: number, y: number) => `${x * width} ${y * height}`;
  const bend = Math.sin(Math.PI * progress);
  const t = progress;
  switch (index % 3) {
    case 1: { // Rising wave
      const y = (offset: number) => 1 - t + offset * bend;
      return `path("M0 ${height} L${p(0, y(-0.12))} C${p(0.38, y(-0.30))} ${p(0.62, y(0.30))} ${p(1, y(0.10))} L${width} ${height} Z")`;
    }
    case 2: { // Two staggered swells from the right
      const x = (offset: number) => 1 - t + offset * bend;
      return `path("M${width} 0 L${p(x(0.05), 0)} Q${p(x(-0.30), 0.24)} ${p(x(0.07), 0.48)} Q${p(x(-0.22), 0.84)} ${p(x(0.20), 1)} L${width} ${height} Z")`;
    }
    default: { // A tilted fold opens outwards from the centre
      const top = (1 - t) / 2;
      const skew = 0.12 * bend;
      return `path("M${p(0, top + skew)} Q${p(0.5, top - skew)} ${p(1, top - skew)} L${p(1, 1 - top - skew)} Q${p(0.5, 1 - top + skew)} ${p(0, 1 - top + skew)} Z")`;
    }
  }
}

function SceneReveal({ scene, previous, index, children }: { scene: Scene; previous?: Scene; index: number; children: ReactNode }) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const active = previous && frame < REVEAL;
  const clip = (delay: number) => contour(index, Easing.inOut(Easing.sin)(Math.max(0, Math.min(1, (frame - delay) / BEAT))), width, height);
  // Only the ribbons mix colours. Text always travels with its own background.
  const mix = (from: string, to: string, t: number) => interpolateColors(t, [0, 1], [from, to]);
  return <>
    {active && <>
      <AbsoluteFill style={{ clipPath: clip(0), background: `linear-gradient(125deg, ${mix(previous.bg, previous.accent, 0.66)}, ${mix(previous.accent, scene.accent, frame / REVEAL)})` }} />
      <AbsoluteFill style={{ clipPath: clip(TRAIL), background: `linear-gradient(125deg, ${mix(previous.accent, scene.accent, 0.72)}, ${mix(scene.accent, scene.bg, 0.58)})` }} />
    </>}
    {/* Isolated, so the text of the scene leaving never rises above the one arriving. */}
    <AbsoluteFill style={{ background: scene.bg, color: scene.fg, clipPath: active ? clip(TRAIL * 2) : undefined, overflow: 'hidden', isolation: 'isolate' }}>
      {children}
    </AbsoluteFill>
  </>;
}

function SceneView({ scene, index, total, year, previous }: { scene: Scene; index: number; total: number; year: number; previous?: Scene }) {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const wide = width > height;
  const pulse = pulseAt(f);
  const drift = f / fps;
  const stage = useWebGL() ? scene.stage : undefined;
  return (
    <SceneReveal scene={scene} previous={previous} index={index}>
      {stage ? <Stage scene={scene} stage={stage} /> : <AbsoluteFill style={{ opacity: scene.decorOpacity }}>
        {scene.blocks.some((b) => b.t === 'art') ? null : <Depth scene={scene} />}
        {/* background decor */}
        <div style={{ position: 'absolute', width: 900, height: 900, borderRadius: '50%', background: scene.accent, opacity: 0.82, left: -420 + Math.sin(drift * 0.7) * 60, top: 1250 + Math.cos(drift * 0.5) * 50, transform: `scale(${1 + pulse * 0.03})` }} />
        <div style={{ position: 'absolute', width: 620, height: 620, borderRadius: '50%', border: `4px solid ${scene.accent}`, opacity: 0.7 + pulse * 0.3, right: -260 + Math.cos(drift * 0.6) * 40, top: -180 + Math.sin(drift * 0.8) * 40, transform: `scale(${1 + pulse * 0.05})` }} />
        <div style={{ position: 'absolute', width: 260, height: 260, borderRadius: '50%', background: scene.accent,  right: 120 + Math.sin(drift) * 30, bottom: 260 + Math.cos(drift * 1.3) * 30 }} />
      </AbsoluteFill>}

      <div style={{ position: 'absolute', inset: 0, padding: wide ? '54px 88px 68px' : '84px 88px 120px', display: 'flex', flexDirection: 'column', gap: 38 }}>
        <div style={{ position: 'relative', zIndex: 2, display: 'grid', gridTemplateColumns: `repeat(${total}, 1fr)`, gap: 8 }}>
          {Array.from({ length: total }, (_, i) => {
            const fill = i < index ? 1 : i > index ? 0 : Math.min(1, f / scene.frames);
            return (
              <div key={i} style={{ height: 8, borderRadius: 4, background: `${scene.fg}40`, position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', inset: 0, width: `${fill * 100}%`, background: scene.fg }} />
              </div>
            );
          })}
        </div>
        <div style={{ position: 'relative', zIndex: 2, display: 'flex', justifyContent: 'space-between', fontFamily: BODY, fontWeight: 600, fontSize: 34, letterSpacing: '0.1em', textTransform: 'uppercase', color: scene.label }}>
          <span>{scene.kicker}</span><span>{year}</span>
        </div>
        {stage ? <Staged scene={scene} wide={wide} /> : wide ? <Landscape scene={scene} /> : (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 44 }}>
            {scene.blocks.map((b, i) => <BlockView key={i} b={b} scene={scene} />)}
          </div>
        )}
      </div>
    </SceneReveal>
  );
}

/** Text over a full-frame stage. Each group carries a solid backing as tall as its content, with a soft edge. */
function Staged({ scene, wide }: { scene: Scene; wide: boolean }) {
  const f = useCurrentFrame();
  const { bg, layout } = scene;
  const blocks = scene.blocks.filter(b => b.t !== 'art');
  const cut = layout === 'bottom' ? 0 : blocks.findIndex(b => b.t === 'count') + 1;
  const lead = blocks.slice(0, cut), rest = blocks.slice(cut);
  // A cover scene shows the 3D alone with its number, then dims it for the details.
  const start = layout === 'cover' ? (rest[0]?.at ?? 0) * BEAT : 0;
  const backing = layout === 'cover' ? interpolate(f, [start - 8, start + 4], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 1;
  const group = (items: Block[], gap: number) => items.map((b, i) => <div key={i} style={{ position: 'relative', zIndex: 1, marginTop: i ? gap : 0 }}><BlockView b={b} scene={scene} /></div>);
  if (wide) {
    const side = (items: Block[], right: boolean, opacity: number) => (
      <div style={{ position: 'relative' }}>
        <div style={{ position: 'absolute', top: -400, bottom: -400, [right ? 'right' : 'left']: -88, width: 1300, opacity,
          background: `linear-gradient(to ${right ? 'left' : 'right'}, ${bg} 970px, ${bg}00)` }} />
        <div style={{ position: 'absolute', left: '50%', top: '50%', width: 904, zIndex: 1, transform: `translate(-50%, -50%) scale(${layout === 'split' ? 0.8 : 0.88})` }}>{group(items, 30)}</div>
      </div>
    );
    return (
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 56 }}>
        {layout === 'cover' ? <>{side(lead, false, 1)}{side(rest, true, backing)}</> : <><div />{side(blocks, true, 1)}</>}
      </div>
    );
  }
  return (
    <div style={{ flex: 1, margin: '0 -88px -120px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div style={{ position: 'relative', padding: '0 88px' }}>
        {lead.length ? <div style={{ position: 'absolute', inset: '-38px 0 -170px', background: `linear-gradient(to top, ${bg}00, ${bg} 170px)` }} /> : null}
        {group(lead, 24)}
      </div>
      <div style={{ position: 'relative', padding: '0 88px 130px' }}>
        <div style={{ position: 'absolute', inset: '-230px 0 0', opacity: backing, background: `linear-gradient(to bottom, ${bg}00, ${bg} 200px)` }} />
        {group(rest, 34)}
      </div>
    </div>
  );
}

// Keep illustrations and primary numbers beside their context. Preserve each block's beat.
function Landscape({ scene }: { scene: Scene }) {
  const art = scene.blocks.find(b => b.t === 'art');
  const split = scene.blocks.findIndex(b => b.t === 'facts' || b.t === 'rows');
  const lead = scene.blocks[0].t === 'pre' ? 2 : 1;
  const left = art
    ? art.kind === 'badges' ? [scene.blocks[0], art] : [art]
    : scene.blocks.slice(0, split > 0 ? split : lead);
  const right = scene.blocks.filter(b => !left.includes(b));
  return (
    <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 56, alignItems: 'center' }}>
      {[left, right].map((blocks, i) => (
        <div key={i} style={{ position: 'relative', height: 820 }}>
          <div style={{ position: 'absolute', left: '50%', top: '50%', width: 904, display: 'flex', flexDirection: 'column', gap: 32,
            transform: `translate(-50%, -50%) scale(${blocks[0]?.t === 'card' ? 0.76 : 0.88})` }}>
            {blocks.map((b, j) => <BlockView key={j} b={b} scene={scene} />)}
          </div>
        </div>
      ))}
    </div>
  );
}

function useEnter(at: number, delay = 0) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const start = at * BEAT + delay;
  return { p: spring({ frame: f - start, fps, config: { damping: 14, stiffness: 120, mass: 0.7 } }), local: f - start, frame: f };
}

const Enter = ({ at, delay = 0, children, style }: { at: number; delay?: number; children: ReactNode; style?: CSSProperties }) => {
  const { p } = useEnter(at, delay);
  return <div style={{ opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 70}px)`, ...style }}>{children}</div>;
};

function Words({ text, at, style }: { text: string; at: number; style: CSSProperties }) {
  const words = text.split(' ');
  return (
    <div style={{ ...style, display: 'flex', flexWrap: 'wrap', columnGap: '0.26em' }}>
      {words.map((w, i) => <Word key={i} w={w} at={at} i={i} />)}
    </div>
  );
}
function Word({ w, at, i }: { w: string; at: number; i: number }) {
  const { p } = useEnter(at, i * 2.5);
  return <span style={{ display: 'inline-block', opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 0.6}em) rotate(${(1 - p) * 4}deg)` }}>{w}</span>;
}

function BlockView({ b, scene }: { b: Block; scene: Scene }) {
  switch (b.t) {
    case 'year': return <Year text={b.text} at={b.at} scene={scene} />;
    case 'pre': return <Enter at={b.at}><div style={{ fontFamily: BODY, fontSize: 50, fontWeight: 600 }}>{b.text}</div></Enter>;
    case 'sub': return <Enter at={b.at}><div style={{ fontFamily: BODY, fontSize: 44, lineHeight: 1.3 }}>{b.text}</div></Enter>;
    case 'h1': {
      // Big sizes only for short lines, so long copy never runs past ~4 lines.
      const size = b.size === 'xl' && b.text.length <= 48 ? 124 : b.size && b.text.length <= 56 ? 100 : 80;
      return <Words text={b.text} at={b.at} style={{ fontFamily: HEAD, fontWeight: 700, fontSize: size, lineHeight: 1.04, letterSpacing: '-0.02em', color: b.size === 'xl' ? scene.display : scene.fg }} />;
    }
    case 'count': return <Count b={b} scene={scene} />;
    case 'chips': return <Chips items={b.items} at={b.at} scene={scene} />;
    case 'lines': return <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>{b.items.map((t, i) => <Enter key={i} at={b.at} delay={i * 6}><div style={{ fontFamily: BODY, fontSize: 42, fontWeight: 600, display: 'flex', gap: 22, alignItems: 'center' }}><i style={{ width: 26, height: 26, borderRadius: 6, background: scene.fg, flex: 'none', opacity: 1 - i * 0.25 }} />{t}</div></Enter>)}</div>;
    case 'facts': return <Facts b={b} scene={scene} />;
    case 'rows': return <Rows b={b} scene={scene} />;
    case 'quote': return <Quote b={b} scene={scene} />;
    case 'orb': return <Orb at={b.at} scene={scene} />;
    case 'card': return <Card b={b} scene={scene} />;
    case 'art': return <Art b={b} scene={scene} />;
  }
}

function Year({ text, at, scene }: { text: string; at: number; scene: Scene }) {
  return (
    <div style={{ display: 'flex', fontFamily: HEAD, fontWeight: 700, fontSize: 330, lineHeight: 0.9, letterSpacing: '-0.05em', color: scene.display }}>
      {text.split('').map((d, i) => <Digit key={i} d={d} at={at} i={i} />)}
    </div>
  );
}
function Digit({ d, at, i }: { d: string; at: number; i: number }) {
  const { p, frame } = useEnter(at, i * 5);
  const bob = Math.sin((frame + i * 8) / 9) * 6;
  return <span style={{ display: 'inline-block', transform: `translateY(${(1 - p) * -500 + bob}px) scale(${0.6 + p * 0.4})`, opacity: Math.min(1, p * 2) }}>{d}</span>;
}

function Count({ b, scene }: { b: Extract<Block, { t: 'count' }>; scene: Scene }) {
  const { p, local, frame } = useEnter(b.at);
  const prog = interpolate(local, [0, LAND], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.exp) });
  const landed = local >= LAND;
  const pop = landed ? 1 + 0.05 * pulseAt(frame) : 1;
  const chars = nf(b.to, b.decimals ?? 0).length + (b.prefix?.length ?? 0);
  const big = Math.min(b.unit.length > 14 ? 220 : 270, 1600 / chars); // long numbers shrink to the frame
  return (
    <div style={{ opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 60}px)` }}>
      <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: big, lineHeight: 0.92, letterSpacing: '-0.05em', color: scene.display, transform: `scale(${pop})`, transformOrigin: 'left bottom', fontVariantNumeric: 'tabular-nums' }}>
        {b.prefix ?? ''}{nf(landed ? b.to : b.to * prog, b.decimals ?? 0)}
      </div>
      <div style={{ fontFamily: HEAD, fontWeight: 500, fontSize: 64, marginTop: 10 }}>{b.unit}</div>
    </div>
  );
}

function Chips({ items, at, scene }: { items: string[]; at: number; scene: Scene }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18 }}>
      {items.map((t, i) => <Chip key={i} t={t} at={at} i={i} scene={scene} />)}
    </div>
  );
}
function Chip({ t, at, i, scene }: { t: string; at: number; i: number; scene: Scene }) {
  const { p } = useEnter(at, i * 4);
  return <span style={{ border: `3px solid ${scene.accent}`, color: scene.label, borderRadius: 999, padding: '16px 30px', fontFamily: BODY, fontWeight: 600, fontSize: 34, transform: `scale(${p})`, opacity: Math.min(1, p * 2), display: 'inline-block' }}>{t}</span>;
}

function Facts({ b, scene }: { b: Extract<Block, { t: 'facts' }>; scene: Scene }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: b.items.length > 1 ? '1fr 1fr' : '1fr', gap: 22 }}>
      {b.items.map((it, i) => (
        <Enter key={i} at={b.at} delay={i * 5} style={b.items.length === 3 && !i ? { gridColumn: '1 / -1' } : undefined}>
          <div style={{ background: scene.panel, border: `2px solid ${scene.fg}24`, borderRadius: 32, padding: '30px 34px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span style={{ fontFamily: HEAD, fontWeight: 700, fontSize: it.water ? 52 : it.v.length > 22 ? 46 : 64, overflowWrap: 'anywhere', color: scene.panelLabel, lineHeight: 1 }}>{it.v}</span>
              <span style={{ fontFamily: BODY, fontSize: 36, fontWeight: 500, lineHeight: 1.24 }}>{it.l}</span>
            </div>
            {it.water && <WaterArt water={it.water} start={b.at * BEAT}/>}
          </div>
        </Enter>
      ))}
    </div>
  );
}

function Rows({ b, scene }: { b: Extract<Block, { t: 'rows' }>; scene: Scene }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {b.rows.map((r, i) => {
        return (
          <Enter key={i} at={b.at} delay={i * 7}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 30, borderBottom: `2px solid ${scene.fg}33`, padding: '22px 0' }}>
              <b style={{ fontFamily: HEAD, fontSize: r.a.length > 2 ? 54 : 80, color: scene.label, minWidth: 70, flexShrink: 0, whiteSpace: 'nowrap' }}>{r.a}</b>
              <span style={{ flex: 1, fontFamily: HEAD, fontWeight: 700, fontSize: 58, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.b}</span>
              <em style={{ fontStyle: 'normal', fontFamily: BODY, fontSize: 36 }}>{r.c}</em>
            </div>
          </Enter>
        );
      })}
    </div>
  );
}

function Quote({ b, scene }: { b: Extract<Block, { t: 'quote' }>; scene: Scene }) {
  const { local, frame } = useEnter(b.at);
  const shown = Math.max(0, Math.min(b.text.length, Math.floor(local * typingRate(b.text))));
  const cursor = Math.floor(frame / 8) % 2 === 0;
  return (
    <div style={{ background: scene.panel, borderRadius: 44, padding: '60px 56px', boxShadow: '0 30px 80px rgba(11,27,77,0.15)' }}>
      <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: Math.max(72, Math.min(150, 1450 / (b.text.length + 3))), lineHeight: 1.05, color: scene.panelLabel, wordBreak: 'break-word', whiteSpace: b.text.length <= 14 ? 'nowrap' : 'normal' }}>
        “{b.text.slice(0, shown)}{shown >= b.text.length ? '”' : ''}<span style={{ color: scene.fg, opacity: shown < b.text.length || cursor ? 1 : 0, marginLeft: '0.05em' }}>▍</span>
      </div>
    </div>
  );
}

function Orb({ at, scene }: { at: number; scene: Scene }) {
  const { p, frame } = useEnter(at);
  const rot = frame * 2.2;
  const pulse = pulseAt(frame);
  return (
    <div style={{ display: 'flex', justifyContent: 'center', opacity: Math.min(1, p * 1.5) }}>
      <svg width={560} height={560} viewBox="0 0 200 200" style={{ transform: `scale(${p * (1 + pulse * 0.04)}) rotate(${rot}deg)` }}>
        <circle cx={100} cy={100} r={92} fill="#2340FF" />
        <path d="M100 8 A92 92 0 0 1 100 192 Z" fill={scene.accent} />
        <circle cx={100} cy={100} r={44} fill={scene.bg} />
        <circle cx={122} cy={78} r={11} fill="#DDF1FF" />
      </svg>
    </div>
  );
}

function Card({ b, scene }: { b: Extract<Block, { t: 'card' }>; scene: Scene }) {
  const ink = scene.fg, paper = scene.bg, hi = scene.bg, alt = scene.bg;
  const { p, frame } = useEnter(b.at);
  const tilt = (1 - p) * 10 + Math.sin(frame / 20) * 0.6;
  return (
    <div style={{ background: ink, color: paper, borderRadius: 56, padding: '64px 56px', position: 'relative', overflow: 'hidden', transform: `translateY(${(1 - p) * 900}px) rotate(${tilt}deg)`, boxShadow: `0 40px 100px ${ink}55` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
        {b.avatar && <div style={{ width: 254, flexShrink: 0, margin: '-24px -8px -24px -15px', filter: 'drop-shadow(0 12px 9px #08061f70)' }}>
          <Avatar design={b.avatar} frame={frame} />
        </div>}
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 26, letterSpacing: '0.14em', textTransform: 'uppercase', color: alt }}>{b.label}</div>
          <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 61, lineHeight: 1.04, margin: '16px 0 8px' }}>{b.name}</div>
          <div style={{ fontFamily: BODY, fontSize: 30, overflowWrap: 'anywhere' }}>{b.who}</div>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '40px 36px', marginTop: 50 }}>
        {b.cells.map((c, i) => <Cell key={i} c={c} at={b.at} i={i} hi={hi} />)}
      </div>
    </div>
  );
}
function Cell({ c, at, i, hi }: { c: { s: string; v: string; l: string }; at: number; i: number; hi: string }) {
  const { p } = useEnter(at, 14 + i * 4);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, opacity: p, transform: `translateY(${(1 - p) * 30}px)` }}>
      <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 26, letterSpacing: '0.08em', textTransform: 'uppercase', color: hi }}>{c.s}</span>
      <span style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 50, lineHeight: 1.05 }}>{c.v}</span>
      <span style={{ fontFamily: BODY, fontSize: 30, lineHeight: 1.22 }}>{c.l}</span>
    </div>
  );
}
