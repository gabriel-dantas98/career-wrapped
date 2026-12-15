import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import {
  AbsoluteFill, Audio, Easing, Sequence, continueRender, delayRender, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig,
} from 'remotion';
import type { Block, Scene, Script } from './types';
import { Art, Depth } from './three';

const BEAT = 15; // 120 BPM at 30 fps
const HEAD = "'Space Grotesk', sans-serif";
const BODY = "Inter, sans-serif";
const REVEAL = 14; // frames of the circle wipe between scenes
/** true when a color is light (relative luminance > 0.5) */
const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5;
};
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
          <SceneView scene={s} index={i} total={script.scenes.length} year={script.year} first={i === 0} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

function SceneView({ scene, index, total, year, first }: { scene: Scene; index: number; total: number; year: number; first: boolean }) {
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const wide = width > height;
  const reveal = first ? 1 : interpolate(f, [0, REVEAL], [0, 1], { extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
  const pulse = pulseAt(f);
  const drift = f / fps;
  return (
    <AbsoluteFill style={{ background: scene.bg, color: scene.fg, clipPath: reveal < 1 ? `circle(${reveal * 120}% at 50% 55%)` : undefined, overflow: 'hidden' }}>
      {scene.blocks.some((b) => b.t === 'art') ? null : <Depth scene={scene} />}
      {/* background decor */}
      <div style={{ position: 'absolute', width: 900, height: 900, borderRadius: '50%', background: scene.accent, opacity: 0.1, left: -420 + Math.sin(drift * 0.7) * 60, top: 1250 + Math.cos(drift * 0.5) * 50, transform: `scale(${1 + pulse * 0.03})` }} />
      <div style={{ position: 'absolute', width: 620, height: 620, borderRadius: '50%', border: `4px solid ${scene.accent}`, opacity: 0.16 + pulse * 0.1, right: -260 + Math.cos(drift * 0.6) * 40, top: -180 + Math.sin(drift * 0.8) * 40, transform: `scale(${1 + pulse * 0.05})` }} />
      <div style={{ position: 'absolute', width: 260, height: 260, borderRadius: '50%', background: scene.accent, opacity: 0.12, right: 120 + Math.sin(drift) * 30, bottom: 260 + Math.cos(drift * 1.3) * 30 }} />

      <div style={{ position: 'absolute', inset: 0, padding: wide ? '54px 88px 68px' : '84px 88px 120px', display: 'flex', flexDirection: 'column', gap: 38 }}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${total}, 1fr)`, gap: 8 }}>
          {Array.from({ length: total }, (_, i) => {
            const fill = i < index ? 1 : i > index ? 0 : Math.min(1, f / scene.frames);
            return (
              <div key={i} style={{ height: 8, borderRadius: 4, background: `${scene.fg}40`, position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', inset: 0, width: `${fill * 100}%`, background: scene.fg }} />
              </div>
            );
          })}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: BODY, fontWeight: 600, fontSize: 30, letterSpacing: '0.14em', textTransform: 'uppercase', color: scene.accent }}>
          <span>{scene.kicker}</span><span>{year}</span>
        </div>
        {wide ? <Landscape scene={scene} /> : (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 44 }}>
            {scene.blocks.map((b, i) => <BlockView key={i} b={b} scene={scene} />)}
          </div>
        )}
      </div>
    </AbsoluteFill>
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
    case 'pre': return <Enter at={b.at}><div style={{ fontFamily: BODY, fontSize: 50, fontWeight: 600, opacity: 0.85 }}>{b.text}</div></Enter>;
    case 'sub': return <Enter at={b.at}><div style={{ fontFamily: BODY, fontSize: 44, lineHeight: 1.3, opacity: 0.88 }}>{b.text}</div></Enter>;
    case 'h1': {
      // Big sizes only for short lines, so long copy never runs past ~4 lines.
      const size = b.size === 'xl' && b.text.length <= 48 ? 124 : b.size && b.text.length <= 56 ? 100 : 80;
      return <Words text={b.text} at={b.at} style={{ fontFamily: HEAD, fontWeight: 700, fontSize: size, lineHeight: 1.04, letterSpacing: '-0.02em', color: b.size === 'xl' ? scene.accent : scene.fg }} />;
    }
    case 'count': return <Count b={b} scene={scene} />;
    case 'chips': return <Chips items={b.items} at={b.at} scene={scene} />;
    case 'lines': return <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>{b.items.map((t, i) => <Enter key={i} at={b.at} delay={i * 6}><div style={{ fontFamily: BODY, fontSize: 42, fontWeight: 600, display: 'flex', gap: 22, alignItems: 'center' }}><i style={{ width: 26, height: 26, borderRadius: 6, background: scene.fg, flex: 'none', opacity: 1 - i * 0.25 }} />{t}</div></Enter>)}</div>;
    case 'facts': return <Facts b={b} scene={scene} />;
    case 'bars': return <Bars b={b} scene={scene} />;
    case 'rows': return <Rows b={b} scene={scene} />;
    case 'split': return <Split b={b} />;
    case 'heights': return <Heights b={b} scene={scene} />;
    case 'clock': return <Clock b={b} scene={scene} />;
    case 'quote': return <Quote b={b} scene={scene} />;
    case 'orb': return <Orb at={b.at} scene={scene} />;
    case 'card': return <Card b={b} scene={scene} />;
    case 'art': return <Art b={b} scene={scene} />;
  }
}

function Year({ text, at, scene }: { text: string; at: number; scene: Scene }) {
  return (
    <div style={{ display: 'flex', fontFamily: HEAD, fontWeight: 700, fontSize: 330, lineHeight: 0.9, letterSpacing: '-0.05em', color: scene.accent }}>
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
  const prog = interpolate(local, [0, 42], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.exp) });
  const landed = local >= 42;
  const pop = landed ? 1 + 0.05 * pulseAt(frame) : 1;
  const big = b.unit.length > 14 ? 220 : 270;
  return (
    <div style={{ opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 60}px)` }}>
      <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: big, lineHeight: 0.92, letterSpacing: '-0.05em', color: scene.accent, transform: `scale(${pop})`, transformOrigin: 'left bottom', fontVariantNumeric: 'tabular-nums' }}>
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
  return <span style={{ border: `3px solid ${scene.accent}`, color: scene.accent, borderRadius: 999, padding: '16px 30px', fontFamily: BODY, fontWeight: 600, fontSize: 34, transform: `scale(${p})`, opacity: Math.min(1, p * 2), display: 'inline-block' }}>{t}</span>;
}

function Facts({ b, scene }: { b: Extract<Block, { t: 'facts' }>; scene: Scene }) {
  const dark = !isLight(scene.bg);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: b.items.length === 2 ? '1fr 1fr' : '1fr', gap: 22 }}>
      {b.items.map((it, i) => (
        <Enter key={i} at={b.at} delay={i * 5}>
          <div style={{ background: dark ? 'rgba(255,255,255,0.08)' : '#FFFFFF', border: `2px solid ${dark ? 'rgba(255,255,255,0.16)' : 'transparent'}`, borderRadius: 32, padding: '30px 34px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 64, color: scene.accent, lineHeight: 1 }}>{it.v}</span>
            <span style={{ fontFamily: BODY, fontSize: 34, lineHeight: 1.3, opacity: 0.85 }}>{it.l}</span>
          </div>
        </Enter>
      ))}
    </div>
  );
}

function Bars({ b, scene }: { b: Extract<Block, { t: 'bars' }>; scene: Scene }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const max = Math.max(...b.values, 1);
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, height: 440 }}>
      {b.values.map((v, i) => {
        const p = spring({ frame: f - b.at * BEAT - i * 3, fps, config: { damping: 12, stiffness: 90 } });
        const hi = i === b.hi;
        return (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, height: '100%', justifyContent: 'flex-end' }}>
            <div style={{ width: '100%', height: `${Math.max(2, (v / max) * 380 * p)}px`, borderRadius: 14, background: hi ? scene.accent : scene.palette[1] ?? scene.fg, boxShadow: hi ? `0 0 ${40 * pulseAt(f)}px ${scene.accent}` : undefined }} />
            <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 28, opacity: hi ? 1 : 0.65, color: hi ? scene.accent : scene.fg }}>{b.labels[i]}</span>
          </div>
        );
      })}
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
              <b style={{ fontFamily: HEAD, fontSize: r.a.length > 2 ? 54 : 80, color: scene.accent, minWidth: 70, flexShrink: 0, whiteSpace: 'nowrap' }}>{r.a}</b>
              <span style={{ flex: 1, fontFamily: HEAD, fontWeight: 700, fontSize: 58, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.b}</span>
              <em style={{ fontStyle: 'normal', fontFamily: BODY, fontSize: 36, opacity: 0.8 }}>{r.c}</em>
            </div>
          </Enter>
        );
      })}
    </div>
  );
}

function Split({ b }: { b: Extract<Block, { t: 'split' }> }) {
  const { p } = useEnter(b.at);
  return (
    <div style={{ display: 'flex', height: 150, borderRadius: 30, overflow: 'hidden', gap: 6 }}>
      {b.parts.map((pt, i) => (
        <div key={i} style={{ width: `${Math.max(pt.pct, 10) * p}%`, background: pt.bg, color: pt.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: HEAD, fontWeight: 700, fontSize: 64, whiteSpace: 'nowrap', overflow: 'hidden' }}>
          {p > 0.6 ? `${pt.pct}%` : ''}
        </div>
      ))}
    </div>
  );
}

function Heights({ b, scene }: { b: Extract<Block, { t: 'heights' }>; scene: Scene }) {
  const f = useCurrentFrame();
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 40, height: 820 }}>
      {b.bars.map((bar, i) => {
        const start = b.at * BEAT + i * 14;
        const p = interpolate(f, [start, start + (bar.hi ? 40 : 22)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
        return (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', gap: 18 }}>
            <span style={{ fontFamily: HEAD, fontWeight: 700, fontSize: bar.hi ? 64 : 44, color: bar.hi ? scene.accent : scene.fg, opacity: p }}>{bar.label}</span>
            <div style={{ width: '100%', height: Math.max(10, bar.h * 600 * p), borderRadius: 18, background: bar.hi ? `repeating-linear-gradient(0deg, #F2F7FF 0 6px, #D6E2FF 6px 12px)` : scene.accent, boxShadow: bar.hi ? `0 0 ${50 * pulseAt(f)}px ${scene.accent}88` : undefined }} />
            <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 30, textAlign: 'center', minHeight: 80, opacity: 0.85 }}>{bar.name}</span>
          </div>
        );
      })}
    </div>
  );
}

function Clock({ b, scene }: { b: Extract<Block, { t: 'clock' }>; scene: Scene }) {
  const { p, local, frame } = useEnter(b.at);
  const target = 360 + (b.hour % 12) * 30;
  const turn = interpolate(local, [0, 36], [0, target], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 50, opacity: Math.min(1, p * 1.5), transform: `scale(${0.7 + p * 0.3})`, transformOrigin: 'left center' }}>
      <svg width={260} height={260} viewBox="0 0 100 100">
        <circle cx={50} cy={50} r={46} fill="none" stroke={scene.accent} strokeWidth={4} />
        {Array.from({ length: 12 }, (_, i) => <line key={i} x1={50} y1={8} x2={50} y2={14} stroke={scene.fg} strokeWidth={2} transform={`rotate(${i * 30} 50 50)`} opacity={0.6} />)}
        <line x1={50} y1={50} x2={50} y2={18} stroke={scene.accent} strokeWidth={5} strokeLinecap="round" transform={`rotate(${turn} 50 50)`} />
        <line x1={50} y1={50} x2={50} y2={28} stroke={scene.fg} strokeWidth={5} strokeLinecap="round" transform={`rotate(${turn * 12} 50 50)`} />
        <circle cx={50} cy={50} r={5} fill={scene.accent} />
        <circle cx={78} cy={22} r={7 + 3 * pulseAt(frame)} fill={scene.palette[2] ?? scene.fg} />
      </svg>
      <span style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 180, color: scene.accent, letterSpacing: '-0.04em' }}>{b.label}</span>
    </div>
  );
}

function Quote({ b, scene }: { b: Extract<Block, { t: 'quote' }>; scene: Scene }) {
  const { local, frame } = useEnter(b.at);
  const shown = Math.max(0, Math.min(b.text.length, Math.floor(local * Math.max(1 / 3, b.text.length / 60))));
  const cursor = Math.floor(frame / 8) % 2 === 0;
  return (
    <div style={{ background: '#FFFFFF', borderRadius: 44, padding: '60px 56px', boxShadow: '0 30px 80px rgba(11,27,77,0.15)' }}>
      <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: Math.max(72, Math.min(150, 1450 / (b.text.length + 3))), lineHeight: 1.05, color: scene.accent, wordBreak: 'break-word', whiteSpace: b.text.length <= 14 ? 'nowrap' : 'normal' }}>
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
  const ink = scene.fg, paper = scene.bg, hi = scene.accent, alt = scene.palette[1] ?? scene.accent;
  const { p, frame } = useEnter(b.at);
  const tilt = (1 - p) * 10 + Math.sin(frame / 20) * 0.6;
  return (
    <div style={{ background: ink, color: paper, borderRadius: 56, padding: '64px 56px', position: 'relative', overflow: 'hidden', transform: `translateY(${(1 - p) * 900}px) rotate(${tilt}deg)`, boxShadow: `0 40px 100px ${ink}55` }}>
      <svg viewBox="0 0 160 160" style={{ position: 'absolute', right: -170, top: -170, width: 360, transform: `rotate(${frame}deg)` }}>
        <circle cx={80} cy={80} r={78} fill={hi} /><circle cx={80} cy={80} r={36} fill={ink} />
      </svg>
      <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 28, letterSpacing: '0.14em', textTransform: 'uppercase', color: alt }}>{b.label}</div>
      <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 76, lineHeight: 1.02, margin: '18px 0 10px', maxWidth: 760, position: 'relative' }}>{b.name}</div>
      <div style={{ fontFamily: BODY, fontSize: 32, opacity: 0.8 }}>{b.who}</div>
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
      <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 22, letterSpacing: '0.1em', textTransform: 'uppercase', color: hi }}>{c.s}</span>
      <span style={{ fontFamily: HEAD, fontWeight: 700, fontSize: 50, lineHeight: 1.05 }}>{c.v}</span>
      <span style={{ fontFamily: BODY, fontSize: 26, opacity: 0.8, lineHeight: 1.25 }}>{c.l}</span>
    </div>
  );
}
