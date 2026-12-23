// One world per number: each stage draws the data of its scene, not a generic background.
// Bottom layouts keep the subject in the upper half (y > -0.5 at z = 0); split layouts keep it in the middle.
import { useMemo, type JSX } from 'react';
import { Easing, spring } from 'remotion';
import * as THREE from 'three';
import { BEAT, BadgeMark, Mat, Rig, Rocket, ToolMark, extrude, markColor, pulseAt, rng, roundedRect, starShape, type ToolId } from './three';
import { Glow, Key, Studio, Streaks, Swarm, lerp, mix, ramp, type Camera, type Vec } from './kit';
import type { Scene, Stage } from './types';

type Props = { stage: Stage; scene: Scene; f: number };
const TAU = Math.PI * 2;
const alt = (s: Scene, i = 1) => s.palette[i] ?? s.accent;
const pop = (frame: number, damping = 12, stiffness = 110) => spring({ frame, fps: 30, config: { damping, stiffness } });
const num = (v: unknown, d = 0) => (typeof v === 'number' ? v : d);

/** PRs: flying along the main branch while the others split off and merge back. */
function Branches({ scene, f }: Props) {
  const pulse = pulseAt(f);
  const z = 7 - f * 0.13 - 7 * (1 - Math.exp(-f / 16));
  const paths = useMemo(() => {
    const r = rng(19);
    return Array.from({ length: 20 }, (_, k) => {
      const side = k % 2 ? 1 : -1, w = 1.1 + r() * 1.5, h = 0.3 + r() * 1.7, a = 3 - k * 2.7, len = 6 + r() * 4;
      const curve = new THREE.CatmullRomCurve3([[0, 0, a], [side * w * 0.55, h * 0.5, a - len * 0.2], [side * w, h, a - len * 0.42], [side * w, h, a - len * 0.62], [side * w * 0.5, h * 0.45, a - len * 0.83], [0, 0, a - len]].map((p) => new THREE.Vector3(...(p as Vec))));
      return { curve, tube: new THREE.TubeGeometry(curve, 48, 0.05, 8), k };
    });
  }, []);
  const color = (k: number) => [scene.accent, alt(scene), alt(scene, 2)][k % 3];
  const beads = useMemo(() => paths.flatMap(({ curve, k }) => [0.2, 0.36, 0.52, 0.68, 0.82].map((u) => ({ p: curve.getPoint(u), k }))), [paths]);
  return (
    <>
      <Rig pos={[Math.sin(f / 50) * 0.5, 2.5, z]} look={[0, 0.75, z - 8]} />
      <Studio /><Key scene={scene} pulse={pulse} />
      <pointLight position={[0, 2.5, z - 5]} intensity={35} color={scene.fg} distance={16} />
      <fog attach="fog" args={[mix(scene.bg, scene.accent, 0.22), 7, 34]} />
      <mesh position={[0, 0, -30]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.09, 0.09, 90, 12]} /><Mat color={scene.fg} glow={0.35 + pulse * 0.3} /></mesh>
      {paths.map(({ tube, k }) => <mesh key={k} geometry={tube}><meshStandardMaterial color={color(k)} emissive={color(k)} emissiveIntensity={0.35} metalness={0.4} roughness={0.3} /></mesh>)}
      <Swarm n={beads.length} put={(o, i) => { o.position.copy(beads[i].p); o.scale.setScalar(0.15); }} tint={(i) => color(beads[i].k)}><sphereGeometry args={[1, 20, 14]} /><meshStandardMaterial metalness={0.3} roughness={0.25} /></Swarm>
      {/* Commits on their way to main, and the ring that lights up where each branch lands. */}
      <Swarm n={paths.length * 2} put={(o, i) => { const { curve, k } = paths[i >> 1]; o.position.copy(curve.getPoint((f / 46 + k * 0.31 + (i % 2) * 0.5) % 1)); o.scale.setScalar(0.12); }}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color={scene.fg} /></Swarm>
      {paths.map(({ curve, k }) => <mesh key={k} position={curve.getPoint(1)} scale={1 + pulse * 0.25}><torusGeometry args={[0.24, 0.045, 10, 36]} /><meshBasicMaterial color={color(k)} /></mesh>)}
    </>
  );
}

const podiumCam = (f: number): Camera => ({ pos: [Math.sin(f / 45) * 0.7, 1.1, 9], look: [0, 0.1, 0] });
const PLACES: { x: number; h: number; from: number }[] = [{ x: 0, h: 1.5, from: 2 }, { x: -1.42, h: 0.95, from: 1 }, { x: 1.42, h: 0.6, from: 0 }];
const FLOOR = 0.15;

/** Top repos on a podium: third, second, first, one per beat. */
function Podium({ stage, scene, f }: Props) {
  const n = Math.min(3, num(stage.data.count, 3));
  const pulse = pulseAt(f);
  const star = useMemo(() => extrude(starShape(0.62), 0.22), []);
  const won = f - 2 * BEAT;
  return (
    <>
      <Rig {...podiumCam(f)} />
      <Studio intensity={0.5} /><Key scene={scene} pulse={pulse} />
      <Glow color={scene.fg} size={9} opacity={0.12 + 0.18 * ramp(f, 2 * BEAT, 3 * BEAT)} position={[0, 2, -3]} />
      {PLACES.slice(0, n).map(({ x, h, from }, i) => {
        const p = pop(f - from * BEAT, 13, 120), top = FLOOR + h * p;
        return (
          <group key={i}>
            <mesh position={[x, FLOOR + (h * p) / 2, 0]}><boxGeometry args={[1.34, Math.max(0.02, h * p), 1.34]} /><Mat color={i ? mix(scene.bg, scene.fg, 0.24) : scene.accent} metal={0.45} rough={0.25} glow={i ? 0.03 : 0.12} /></mesh>
            <mesh position={[x, top + 0.03, 0]}><boxGeometry args={[1.42, 0.07, 1.42]} /><Mat color={scene.fg} glow={0.2} /></mesh>
            <group position={[x, top + (i ? 0.62 : 0.95) + (1 - p) * 2.5 + Math.sin(f / 16 + i) * 0.05, 0]} rotation={[0, i ? f / 24 + i : Math.sin(f / 14) * 0.7, 0]} scale={p * (i ? 1 : 1 + pulse * 0.08)}>
              {i ? <mesh scale={[0.32, 0.42, 0.32]}><octahedronGeometry args={[1, 0]} /><meshPhysicalMaterial color={i === 1 ? scene.fg : alt(scene)} metalness={0.6} roughness={0.12} clearcoat={1} flatShading /></mesh>
                : <mesh geometry={star}><Mat color={scene.accent} glow={0.3 + pulse * 0.2} metal={0.7} rough={0.18} /></mesh>}
            </group>
          </group>
        );
      })}
      {won > 0 ? <Confetti scene={scene} t={won} n={150} burst /> : null}
    </>
  );
}

function Confetti({ scene, t, n, burst = false }: { scene: Scene; t: number; n: number; burst?: boolean }) {
  const bits = useMemo(() => { const r = rng(91); return Array.from({ length: n }, () => ({ x: (r() - 0.5) * 8, y: r() * 11, z: -3.5 + r() * 5, v: 0.03 + r() * 0.035, s: 0.6 + r() * 0.8, w: r() * TAU })); }, [n]);
  const colors = [scene.accent, alt(scene), alt(scene, 2), scene.fg];
  return (
    <Swarm n={n} tint={(i) => colors[i % 4]} put={(o, i) => {
      const b = bits[i], fall = b.v * t;
      const out = burst ? 1 - Math.exp(-t / 9) : 1;
      o.position.set(b.x * out + Math.sin(t / 14 + b.w) * 0.25, burst ? 1.6 + (b.y - 4) * 0.8 * out - fall * 1.2 : 5.5 - ((b.y + fall) % 11), b.z);
      o.rotation.set(t / 9 + b.w, t / 13 + b.w, b.w);
      o.scale.set(0.11 * b.s, 0.17 * b.s, 0.012);
    }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial roughness={0.45} metalness={0.1} /></Swarm>
  );
}

/** Lines of code: a tunnel written on four walls. The share that was deleted crumbles away. */
function Tunnel({ stage, scene, f }: Props) {
  const gone = num(stage.data.deleted);
  const pulse = pulseAt(f);
  const travel = f * 0.17 + 14 * (1 - Math.exp(-f / 14));
  const LEN = 60;
  const lines = useMemo(() => {
    const r = rng(5), out: { wall: number; row: number; z: number; len: number; tone: number; del: boolean; spin: number }[] = [];
    for (let wall = 0; wall < 4; wall++) for (let row = 0; row < 9; row++) {
      let z = r() * 2;
      while (z < LEN - 3) { const len = 0.5 + r() * 2.3; out.push({ wall, row, z, len, tone: r(), del: r() < gone, spin: r() * 4 - 2 }); z += len + 0.25 + (r() < 0.22 ? 1.4 : 0); }
    }
    return out;
  }, [gone]);
  const crumble = ramp(f, 3 * BEAT, 6.5 * BEAT, Easing.in(Easing.quad));
  return (
    <>
      <Rig pos={[Math.sin(f / 40) * 0.35, Math.cos(f / 52) * 0.3, 4]} look={[0, 0, -12]} />
      <ambientLight intensity={1.2} /><pointLight position={[0, 0, -3]} intensity={60 + pulse * 50} color={scene.accent} distance={22} />
      <fog attach="fog" args={[scene.bg, 8, 44]} />
      <Glow color={scene.accent} size={26} opacity={0.5 + pulse * 0.12} position={[0, 0, -48]} />
      <group rotation={[0, 0, Math.sin(f / 60) * 0.12 + f / 500]}>
        <Swarm n={lines.length} tint={(i) => { const l = lines[i]; return l.del ? alt(scene) : l.tone < 0.16 ? scene.accent : l.tone < 0.3 ? alt(scene, 2) : mix(scene.bg, scene.fg, 0.5 + l.tone * 0.5); }} put={(o, i) => {
          const l = lines[i], z = ((l.z + travel) % LEN) - LEN + 8;
          const c = l.del ? crumble : 0, side = (l.row - 4) * 0.56, d = (l.wall % 2 ? 3.4 : 2.7) * (1 - c * 0.45);
          const a = (l.wall * Math.PI) / 2;
          o.position.set(Math.cos(a) * d - Math.sin(a) * side, Math.sin(a) * d + Math.cos(a) * side - c * 0.8, z - l.len / 2);
          o.rotation.set(c * l.spin, c * l.spin * 0.7, a);
          const k = Math.max(0.001, 1 - c);
          o.scale.set(0.05 * k, 0.24 * k, l.len * k);
        }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial roughness={0.4} emissive={scene.fg} emissiveIntensity={0.06} /></Swarm>
      </group>
    </>
  );
}

/** New repos: one crate each. The nearly empty ones are only an outline. */
function Crates({ stage, scene, f }: Props) {
  const n = Math.max(1, Math.min(60, num(stage.data.count, 1)));
  const tiny = Math.min(n - 1, Math.round((num(stage.data.tiny) / Math.max(1, num(stage.data.count, 1))) * n));
  const full = n - tiny, pulse = pulseAt(f);
  const at = (i: number) => { const r = 0.66 * Math.sqrt(i), a = i * 2.39996; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const d = Math.max(6.5, (0.66 * Math.sqrt(n) + 0.75) / 0.25);
  const a = 0.7 + f / 150;
  const place = (o: THREE.Object3D, i: number, lift: number) => {
    const p = pop(f - 2 - i * (40 / n), 11, 130), [x, z] = at(i);
    const hop = (Math.sin(f / 9 + i * 1.9) * 0.5 + 0.5) * 0.06;
    o.position.set(x, (1 - p) * 2 + 0.38 + lift + hop, z); o.rotation.y = i * 0.7 + (1 - p) * 3; o.scale.setScalar(Math.max(0.001, Math.min(1, p * 1.3)));
  };
  return (
    <>
      <Rig pos={[Math.sin(a) * d * 0.78, d * 0.62, Math.cos(a) * d * 0.78]} look={[0, 0.1, 0]} />
      <Studio intensity={0.55} /><ambientLight intensity={0.5} /><directionalLight position={[5, 9, 4]} intensity={2} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}><circleGeometry args={[0.66 * Math.sqrt(n) + 0.9, 72]} /><meshStandardMaterial color={mix(scene.bg, scene.accent, 0.22)} roughness={0.7} /></mesh>
      <Swarm n={full} put={(o, i) => place(o, i, 0)} tint={(i) => (i % 3 ? scene.accent : alt(scene))}><boxGeometry args={[0.74, 0.74, 0.74]} /><meshPhysicalMaterial metalness={0.15} roughness={0.35} clearcoat={0.6} /></Swarm>
      <Swarm n={full} put={(o, i) => place(o, i, 0.3)}><boxGeometry args={[0.8, 0.17, 0.8]} /><meshStandardMaterial color={scene.fg} roughness={0.4} emissive={scene.accent} emissiveIntensity={pulse * 0.25} /></Swarm>
      {Array.from({ length: tiny }, (_, i) => <Outline key={i} color={scene.fg} set={(o) => place(o, full + i, 0)} />)}
    </>
  );
}

function Outline({ color, set }: { color: string; set: (o: THREE.Object3D) => void }) {
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(0.7, 0.7, 0.7)), []);
  const o = new THREE.Object3D(); set(o);
  return <lineSegments geometry={geo} position={o.position} rotation={o.rotation} scale={o.scale}><lineBasicMaterial color={color} /></lineSegments>;
}

/** AI tools as a band: spotlights, risers, and the biggest share of tokens up front. */
function Band({ stage, scene, f }: Props) {
  const tools = (stage.data.tools as ToolId[]) ?? [];
  const pulse = pulseAt(f), n = tools.length;
  const xs = n === 1 ? [0] : n === 2 ? [-1, 1] : [0, -1.55, 1.55];
  const levels = useMemo(() => { const r = rng(8); return Array.from({ length: 17 }, () => [0.4 + r(), r() * 9, 0.1 + r() * 0.22]); }, []);
  return (
    <>
      <Rig pos={[Math.sin(f / 48) * 0.8, 1.2, lerp(11, 9, ramp(f, 0, 5 * BEAT, Easing.out(Easing.cubic)))]} look={[0, 0.1, 0]} />
      <Studio intensity={0.5} /><Key scene={scene} pulse={pulse} />
      <Swarm n={17} put={(o, i) => { const [h, ph, sp] = levels[i]; const v = 0.5 + h * (0.8 + Math.sin(f * sp + ph) * 0.6) + pulse * h * 0.9; o.position.set((i - 8) * 0.44, -0.6 + v / 2, -3); o.scale.set(0.3, v, 0.2); }}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color={scene.fg} transparent opacity={0.3} /></Swarm>
      {tools.slice(0, 3).map((id, i) => {
        const p = pop(f - 4 - i * 8, 11, 100), size = i === 0 ? 1.55 : 1.1, z = i === 0 ? 0.7 : -0.4;
        const y = (i === 0 ? 1.15 : 1.05) + Math.abs(Math.sin((f / BEAT) * Math.PI + i * 0.6)) * 0.16;
        return (
          <group key={id} position={[xs[i], 0, z]}>
            <mesh position={[0, -0.3, 0]} scale={[p, 1, p]}><cylinderGeometry args={[size * 0.55, size * 0.6, 0.24, 48]} /><Mat color={i ? alt(scene) : scene.accent} glow={0.1 + pulse * 0.3} /></mesh>
            <mesh position={[0, 2.6, -0.3]}><coneGeometry args={[size * 0.62, 6, 40, 1, true]} /><meshBasicMaterial color="#FFFFFF" transparent opacity={(0.13 + pulse * 0.08) * p} side={THREE.DoubleSide} depthWrite={false} /></mesh>
            <group position={[0, y + (1 - p) * 4, 0]} rotation={[0, Math.sin(f / 22 + i * 2) * 0.45, Math.sin((f / BEAT) * Math.PI + i) * 0.07]} scale={size * (1 + pulse * 0.06) * Math.min(1, p * 1.5)}><ToolMark id={id} color={markColor(scene)} accent={scene.accent} /></group>
          </group>
        );
      })}
    </>
  );
}

const hourAt = (i: number, r = 2.35): [number, number] => [Math.sin((i / 24) * TAU) * r, Math.cos((i / 24) * TAU) * r];
/** The camera swings around the clock until the peak hour faces it. */
function clockCam(f: number, stage: Stage): Camera {
  const a = (num(stage.data.peak) / 24) * TAU + 0.06 - (1 - ramp(f, -6, 5 * BEAT, Easing.out(Easing.cubic))) * 3 + f / 420;
  return { pos: [Math.sin(a) * 10.5, 6, Math.cos(a) * 10.5], look: [0, 0.75, 0] };
}
const PEAK_H = 2.7;

/** Prompts by hour: 24 columns around the sun or the moon. */
function Clock({ stage, scene, f }: Props) {
  const hours = stage.data.hours as number[], peak = num(stage.data.peak), max = Math.max(...hours, 1);
  const pulse = pulseAt(f), night = peak >= 19 || peak <= 5;
  const h = (i: number) => Math.max(0.07, (hours[i] / max) * PEAK_H * pop(f - 2 - i * 1.4, 13, 90));
  const quiet = mix(scene.bg, scene.fg, 0.6), late = alt(scene);
  return (
    <>
      <Rig {...clockCam(f, stage)} />
      <Studio intensity={0.45} /><ambientLight intensity={0.4} /><directionalLight position={[5, 9, 6]} intensity={1.8} />
      <pointLight position={[0, 1.6, 0]} intensity={30 + pulse * 20} color={night ? scene.fg : scene.accent} distance={9} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[2.95, 96]} /><meshStandardMaterial color={mix(scene.bg, scene.accent, 0.13)} metalness={0.5} roughness={0.4} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}><ringGeometry args={[2.88, 2.95, 96]} /><meshBasicMaterial color={scene.accent} /></mesh>
      {hours.map((_, i) => { const [x, z] = hourAt(i); const v = h(i); return <mesh key={i} position={[x, v / 2, z]} rotation={[0, (i / 24) * TAU, 0]}><boxGeometry args={[0.4, v, 0.4]} /><meshStandardMaterial color={i === peak ? scene.accent : i >= 22 || i <= 5 ? late : quiet} emissive={i === peak ? scene.accent : late} emissiveIntensity={i === peak ? 0.35 + pulse * 0.4 : 0.05} metalness={0.4} roughness={0.3} /></mesh>; })}
      <group position={[0, 1.1 + Math.sin(f / 22) * 0.08, 0]} rotation={[0.3, f / 60, 0.2]}>
        <mesh><sphereGeometry args={[0.72, 48, 32]} /><meshStandardMaterial color={night ? mix(scene.fg, scene.bg, 0.12) : scene.accent} emissive={night ? scene.fg : scene.accent} emissiveIntensity={night ? 0.12 : 0.6} roughness={0.85} /></mesh>
        {night ? [[0.5, 0.35, 0.4, 0.16], [-0.3, 0.1, 0.63, 0.12], [0.1, -0.4, 0.58, 0.18], [-0.55, -0.2, -0.4, 0.17], [0.2, 0.5, -0.47, 0.13]].map(([x, y, z, r], i) => <mesh key={i} position={new THREE.Vector3(x, y, z).setLength(0.745 - r)}><sphereGeometry args={[r, 20, 14]} /><meshStandardMaterial color={mix(scene.fg, scene.bg, 0.35)} roughness={1} /></mesh>) : null}
      </group>
      <Glow color={night ? scene.fg : scene.accent} size={5} opacity={0.22 + pulse * 0.08} position={[0, 1.1, 0]} />
    </>
  );
}
const clockPin = (f: number, stage: Stage) => { const [x, z] = hourAt(num(stage.data.peak)); return { at: [x, PEAK_H + 0.25, z] as Vec, cam: clockCam(f, stage) }; };

/** The prompt you keep repeating: one speech bubble per time, all the way back. */
function Echo({ stage, scene, f }: Props) {
  const n = Math.max(3, Math.min(48, num(stage.data.count, 3)));
  const bubble = useMemo(() => {
    const s = roundedRect(1.9, 1.15, 0.3);
    const tail = new THREE.Shape(); tail.moveTo(-0.55, -0.5); tail.lineTo(-0.72, -0.95); tail.lineTo(-0.1, -0.5);
    const g = new THREE.ExtrudeGeometry([s, tail], { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 });
    return g;
  }, []);
  const pulse = pulseAt(f);
  const at = (i: number): Vec => { const a = i * 1.15 + f / 70; const r = i ? 1.15 + i * 0.2 : 0; return [Math.cos(a) * r * 0.9, 1.6 + Math.sin(a) * r * 0.85, -i * 0.95]; };
  const size = (i: number) => Math.max(0.001, pop(f - 2 - i * (46 / n), 11, 140)) * (i ? 1 : 1.12 + pulse * 0.05);
  return (
    <>
      <Rig pos={[Math.sin(f / 50) * 0.5, 0.4, 9]} look={[0, 0, 0]} />
      <Studio intensity={0.5} /><ambientLight intensity={0.6} /><directionalLight position={[4, 7, 8]} intensity={1.7} />
      <fog attach="fog" args={[scene.bg, 10, 46]} />
      <Swarm n={n} tint={(i) => [scene.accent, alt(scene), alt(scene, 2)][i % 3]} put={(o, i) => { o.position.set(...at(i)); o.rotation.set(0, Math.sin(f / 30 + i) * 0.22, Math.sin(f / 36 + i * 1.7) * 0.08); o.scale.setScalar(size(i)); }}><primitive object={bubble} attach="geometry" /><meshPhysicalMaterial metalness={0.1} roughness={0.3} clearcoat={0.8} /></Swarm>
      {[-0.45, 0, 0.45].map((x, k) => <mesh key={k} position={[at(0)[0] + x, at(0)[1] + Math.max(0, Math.sin(f / 5 - k * 0.9)) * 0.12, 0.28]} scale={size(0)}><sphereGeometry args={[0.13, 20, 14]} /><meshStandardMaterial color={scene.bg} roughness={0.4} /></mesh>)}
    </>
  );
}

/** Tokens raining into a pile. Every coin knows its place from the start, lowest first. */
function Coins({ scene, f }: Props) {
  const N = 1100, BASE = -1.75, R = 2.7, H = 3;
  const pulse = pulseAt(f);
  const coins = useMemo(() => {
    const r = rng(64);
    return Array.from({ length: N }, () => { const a = r() * TAU, d = Math.sqrt(r()) * R, top = H * (1 - d / R) ** 0.85; return { x: Math.cos(a) * d, z: Math.sin(a) * d, y: BASE + top * (0.45 + 0.55 * r()), tx: (r() - 0.5) * 1.3, tz: (r() - 0.5) * 1.3, w: r() * TAU, tone: r() }; }).sort((p, q) => p.y - q.y);
  }, []);
  const FALL = 17;
  return (
    <>
      <Rig pos={[Math.sin(f / 80) * 2, 1.5, 9.3]} look={[0, 0, 0]} />
      <Studio intensity={0.75} /><Key scene={scene} pulse={pulse} />
      <Swarm n={N} tint={(i) => (coins[i].tone < 0.72 ? scene.accent : coins[i].tone < 0.88 ? scene.fg : alt(scene))} put={(o, i) => {
        // The first third is already on the floor, so the scene never opens on an empty frame.
        const c = coins[i], land = (i / N - 0.3) * 120, left = Math.max(0, land - f);
        if (left > FALL) { o.scale.setScalar(0.001); return; }
        const u = left / FALL;
        o.position.set(c.x, c.y + u * 9, c.z); o.rotation.set(c.tx + u * 9, c.w, c.tz + u * 6);
      }}><cylinderGeometry args={[0.24, 0.24, 0.075, 22]} /><meshStandardMaterial metalness={0.75} roughness={0.24} /></Swarm>
      <Glow color={scene.fg} size={9} opacity={0.14 + pulse * 0.06} position={[0, 0.8, -4]} />
    </>
  );
}

const TOWER = 6.6;
/** All tokens on A4: the stack next to as many Artemis II rockets as it takes to match it. */
function Paper({ stage, scene, f }: Props) {
  const stackM = num(stage.data.stackM, 1), unitM = num(stage.data.unitM, 98);
  const rockets = Math.min(12, Math.floor(stackM / unitM));
  const unit = rockets ? Math.min(TOWER, (unitM / stackM) * TOWER) : 0;
  const pulse = pulseAt(f), SHEETS = 150;
  const grow = ramp(f, -8, 4.6 * BEAT, Easing.out(Easing.cubic));
  const back = ramp(f, 1.5 * BEAT, 6 * BEAT);
  const jitter = useMemo(() => { const r = rng(42); return Array.from({ length: SHEETS }, () => [(r() - 0.5) * 0.16, (r() - 0.5) * 0.24, (r() - 0.5) * 0.12]); }, []);
  const top = grow * TOWER, x = rockets ? -0.85 : 0;
  const cloud = useMemo(() => { const r = rng(15); return Array.from({ length: 26 }, () => [(r() - 0.5) * 11, 2.6 + r() * 4, -3 - r() * 4, 0.4 + r() * 0.7]); }, []);
  return (
    <>
      <Rig pos={[lerp(2.6, 1.6, back) + Math.sin(f / 60) * 0.3, lerp(1.2, 3.2, back), lerp(8.5, 17.5, back)]} look={[0, lerp(top * 0.7, 1.7, back), 0]} />
      <Studio intensity={0.45} /><ambientLight intensity={0.35} /><directionalLight position={[5, 10, 8]} intensity={2} /><pointLight position={[-4, 4, 3]} intensity={60 + pulse * 40} color={scene.accent} distance={18} />
      <Glow color={scene.accent} size={14} opacity={0.28 + pulse * 0.05} position={[0, 4, -7]} />
      <Swarm n={SHEETS} tint={(i) => (i % 12 === 0 ? scene.accent : i % 2 ? '#F7F7F2' : '#DAD9D2')} put={(o, i) => {
        const s = TOWER / SHEETS, y = i * s;
        o.position.set(x + jitter[i][0], y + s / 2 + (y > top ? 40 : 0), jitter[i][2]); o.rotation.y = 0.35 + jitter[i][1]; o.scale.set(1.35, s * 0.82, 1.8);
      }}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial roughness={0.75} /></Swarm>
      {Array.from({ length: rockets }, (_, k) => { const p = pop(f - 1.5 * BEAT - k * (45 / rockets), 13, 130); return <group key={k} position={[1.35, k * unit + (1 - p) * -2, 0]} scale={unit * 0.94 * Math.min(1, Math.max(0.001, p))}><Rocket color="#F7F7F2" accent={scene.accent} /></group>; })}
      <Swarm n={cloud.length} put={(o, i) => { const [cx, cy, cz, s] = cloud[i]; o.position.set(cx + f / 160, cy, cz); o.scale.set(s * 1.7, s * 0.6, s); }}><sphereGeometry args={[1, 18, 12]} /><meshStandardMaterial color={mix(scene.bg, scene.fg, 0.35)} roughness={1} transparent opacity={0.35} /></Swarm>
      <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[5, 64]} /><meshStandardMaterial color={mix(scene.bg, scene.accent, 0.2)} roughness={0.5} metalness={0.4} /></mesh>
    </>
  );
}

/** Events: badges on lanyards. The starred ones were on stage. */
function Badges({ stage, scene, f }: Props) {
  const n = Math.max(1, Math.min(12, num(stage.data.count, 1))), hosted = num(stage.data.hosted);
  const pulse = pulseAt(f);
  const at: Vec[] = n === 1 ? [[0, 0.2, 1]] : n === 2 ? [[-0.85, 0.4, 0.8], [0.85, -0.1, 0.8]] : Array.from({ length: n }, (_, i) => { const row = Math.floor(i / 3), col = i % 3; return [(col - 1) * (1.2 + row * 0.42) + (row % 2) * 0.5, 0.45 + row * 0.42 + (col === 1 ? -0.4 : 0.1), 0.8 - row * 2]; });
  return (
    <>
      <Rig pos={[Math.sin(f / 46) * 0.9, 0.5, lerp(10.5, 8.6, ramp(f, 0, 6 * BEAT, Easing.out(Easing.cubic)))]} look={[0, 0.2, 0]} />
      <Studio intensity={0.5} /><Key scene={scene} pulse={pulse} />
      <fog attach="fog" args={[scene.bg, 9, 20]} />
      <Streaks color={scene.fg} travel={f * 0.05} speed={0.03} count={160} seed={23} />
      {at.map(([x, y, z], i) => {
        const p = pop(f - i * 3, 9, 80), top = 6.5, host = i < hosted;
        const drop = top - y + (1 - p) * -5;
        return (
          <group key={i} position={[x, top, z]} rotation={[0, 0, Math.sin(f / 15 + i * 1.3) * 0.045 + (1 - p) * 0.2]}>
            {[-0.07, 0.07].map((dx) => <mesh key={dx} position={[dx * 1.6, -drop / 2 + 0.36, 0]} rotation={[0, 0, dx * 0.25]}><boxGeometry args={[0.055, drop, 0.012]} /><meshStandardMaterial color={host ? scene.accent : alt(scene)} roughness={0.6} /></mesh>)}
            <group position={[0, -drop, 0]} rotation={[0, Math.sin(f / 26 + i * 2) * 0.5, 0]} scale={(host ? 1.35 : 1.15) + (host ? pulse * 0.06 : 0)}><BadgeMark color={markColor(scene)} accent={scene.accent} star={host} /></group>
          </group>
        );
      })}
    </>
  );
}

/** New connections: a network that keeps finding its nearest neighbor. */
function Network({ stage, scene, f }: Props) {
  const n = Math.max(4, Math.min(90, num(stage.data.count, 4)));
  const pulse = pulseAt(f);
  const { nodes, links } = useMemo(() => {
    const r = rng(33);
    const pts = Array.from({ length: n }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, s = Math.sqrt(1 - y * y), k = 1.75 + r() * 0.5; return new THREE.Vector3(Math.cos(a) * s * k, y * k, Math.sin(a) * s * k); });
    // Shuffled, so the network grows everywhere at once.
    const order = pts.map((p) => ({ p, k: r() })).sort((p, q) => p.k - q.k).map((o) => o.p);
    const pairs = order.flatMap((p, i) => order.slice(0, i).map((q, j) => ({ j, d: p.distanceTo(q) })).sort((u, v) => u.d - v.d).slice(0, 2).map(({ j }) => ({ i, j })));
    return { nodes: order, links: pairs };
  }, [n]);
  const born = (i: number) => pop(f - (i * 58) / n, 11, 130);
  const a = f / 70, up = new THREE.Vector3(0, 1, 0);
  return (
    <>
      <Rig pos={[Math.sin(a) * 9.6, 1.2, Math.cos(a) * 9.6]} look={[0, 0, 0]} />
      <Studio intensity={0.55} /><ambientLight intensity={0.5} /><directionalLight position={[5, 8, 6]} intensity={1.8} />
      <Swarm n={links.length} put={(o, k) => { const A = nodes[links[k].i], B = nodes[links[k].j], p = Math.min(1, born(links[k].i)); const end = B.clone().lerp(A, p); o.position.copy(B).add(end).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(up, A.clone().sub(B).normalize()); o.scale.set(1, Math.max(0.001, B.distanceTo(end)), 1); }}><cylinderGeometry args={[0.018, 0.018, 1, 6]} /><meshStandardMaterial color={mix(scene.bg, scene.fg, 0.55)} /></Swarm>
      <Swarm n={n} tint={(i) => (i === 0 ? scene.fg : i % 3 ? scene.accent : alt(scene))} put={(o, i) => { o.position.copy(nodes[i]); o.scale.setScalar(Math.max(0.001, born(i)) * (i === 0 ? 0.3 : 0.13 + (i % 4) * 0.025) * (1 + pulse * 0.12)); }}><sphereGeometry args={[1, 24, 16]} /><meshPhysicalMaterial metalness={0.2} roughness={0.25} clearcoat={0.8} /></Swarm>
    </>
  );
}

/** Closing party behind the summary card. */
function Party({ stage, scene, f }: Props) {
  const tools = (stage.data.tools as ToolId[]) ?? [];
  return (
    <>
      <Rig pos={[0, 0, 9]} look={[0, 0, 0]} />
      <Studio intensity={0.5} /><ambientLight intensity={0.6} /><directionalLight position={[4, 7, 8]} intensity={1.8} />
      <Confetti scene={scene} t={f + 60} n={210} />
      {tools.slice(0, 6).map((id, i) => { const p = pop(f - 10 - i * 4); return <group key={id} position={[(i - (Math.min(6, tools.length) - 1) / 2) * 0.72, 2.85 + Math.sin(f / 16 + i) * 0.08, 0]} rotation={[0, Math.sin(f / 24 + i) * 0.6, 0]} scale={0.52 * Math.max(0.001, p)}><ToolMark id={id} color={markColor(scene)} accent={scene.accent} /></group>; })}
    </>
  );
}

export const WORLDS = { branches: Branches, podium: Podium, tunnel: Tunnel, crates: Crates, band: Band, clock: Clock, echo: Echo, coins: Coins, paper: Paper, badges: Badges, network: Network, party: Party } satisfies Record<string, (p: Props) => JSX.Element>;
export const WORLD_PINS = { clock: clockPin };
