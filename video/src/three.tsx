// 3D illustrations. Everything is procedural and seeded: no models, no textures, no Math.random,
// so the same props always render the same frames. Logos come from simple-icons (CC0) where the
// brand is listed there; tools that asked to be removed (OpenAI, Luma, LinkedIn) get original emblems.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { spring, useCurrentFrame, useVideoConfig, useRemotionEnvironment } from 'remotion';
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { siClaude, siCursor, siGithub } from 'simple-icons';
import type { ArtBlock, Scene } from './types';
import { VectorArt, VectorDepth } from './VectorArt';

const BEAT = 15;
const pulseAt = (f: number) => Math.exp(-((f % BEAT) / BEAT) * 5);

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function useEnter(at: number, delay = 0, cfg = { damping: 14, stiffness: 110, mass: 0.8 }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return { p: spring({ frame: f - at * BEAT - delay, fps, config: cfg }), f };
}

/** Points the default camera; runs on every frame change. */
function Rig({ pos, look }: { pos: [number, number, number]; look: [number, number, number] }) {
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    camera.position.set(...pos);
    camera.lookAt(...look);
    camera.updateProjectionMatrix();
  }, [camera, pos[0], pos[1], pos[2], look[0], look[1], look[2]]);
  return null;
}

function Lights({ scene, pulse }: { scene: Scene; pulse: number }) {
  return (
    <>
      <ambientLight intensity={0.55} />
      <hemisphereLight args={[scene.fg, scene.bg, 0.6]} />
      <directionalLight position={[5, 9, 7]} intensity={2.4} />
      <pointLight position={[-6, 2, -4]} intensity={60 + pulse * 40} color={scene.accent} distance={30} />
      <pointLight position={[6, -3, 5]} intensity={25} color={scene.palette[1] ?? scene.accent} distance={25} />
    </>
  );
}

function Mat({ color, emissive, glow = 0, metal = 0.35, rough = 0.28, opacity = 1, wire = false }: { color: string; emissive?: string; glow?: number; metal?: number; rough?: number; opacity?: number; wire?: boolean }) {
  return (
    <meshPhysicalMaterial
      color={color} metalness={metal} roughness={rough} clearcoat={1} clearcoatRoughness={0.15}
      emissive={emissive ?? color} emissiveIntensity={glow} transparent={opacity < 1} opacity={opacity} wireframe={wire}
    />
  );
}

// ---------- tool marks ----------

const svgShapes = (path: string) => {
  const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${path}"/></svg>`);
  return data.paths.flatMap((p) => SVGLoader.createShapes(p));
};

function logoGeometry(path: string, depth = 3) {
  const g = new THREE.ExtrudeGeometry(svgShapes(path), { depth, bevelEnabled: true, bevelThickness: 0.6, bevelSize: 0.35, bevelSegments: 3, curveSegments: 10 });
  g.center();
  // SVG y points down: flip with a rotation (keeps triangle winding, so normals stay outward).
  g.rotateX(Math.PI);
  g.scale(1 / 24, 1 / 24, 1 / 24);
  return g;
}

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

const extrude = (shape: THREE.Shape, depth: number) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  g.center();
  return g;
};

function starShape(r: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  return s;
}

/** Neutral logos (GitHub, Cursor) read as solid shapes: white unless the background is very light. */
function markColor(scene: Scene) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(scene.bg.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6 ? scene.fg : '#F7F5FF';
}

export type ToolId = 'claude' | 'cursor' | 'github' | 'codex' | 'luma' | 'linkedin';
const ICONS: Partial<Record<ToolId, { path: string; hex: string }>> = { claude: siClaude, cursor: siCursor, github: siGithub };

/** A ~1 unit wide 3D mark for a tool. */
export function ToolMark({ id, color, accent }: { id: ToolId; color: string; accent: string }) {
  const icon = ICONS[id];
  const geo = useMemo(() => (icon ? logoGeometry(icon.path) : null), [icon]);
  const tint = icon && !['000000', '181717', '191919'].includes(icon.hex) ? `#${icon.hex}` : color;
  if (geo) return <mesh geometry={geo}><Mat color={tint} glow={0.12} /></mesh>;
  if (id === 'codex') return <TerminalMark color={color} accent={accent} />;
  if (id === 'luma') return <BadgeMark color={color} accent={accent} star={false} />;
  return <NetMark color={color} accent={accent} />;
}

function TerminalMark({ color, accent }: { color: string; accent: string }) {
  const body = useMemo(() => extrude(roundedRect(1.1, 0.82, 0.14), 0.18), []);
  const chevron = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.32, 0.18); s.lineTo(-0.08, 0); s.lineTo(-0.32, -0.18); s.lineTo(-0.24, -0.24); s.lineTo(0.04, 0); s.lineTo(-0.24, 0.24);
    return extrude(s, 0.08);
  }, []);
  return (
    <group>
      <mesh geometry={body}><Mat color={color} metal={0.2} /></mesh>
      <mesh geometry={chevron} position={[0, -0.02, 0.14]}><Mat color={accent} glow={0.8} /></mesh>
      <mesh position={[0.22, -0.2, 0.14]}><boxGeometry args={[0.26, 0.07, 0.07]} /><Mat color={accent} glow={0.8} /></mesh>
      <mesh position={[0, 0.33, 0.1]}><boxGeometry args={[1.02, 0.05, 0.02]} /><Mat color={accent} glow={0.3} /></mesh>
    </group>
  );
}

function BadgeMark({ color, accent, star }: { color: string; accent: string; star: boolean }) {
  const card = useMemo(() => {
    const s = roundedRect(0.7, 0.95, 0.08);
    const hole = roundedRect(0.18, 0.05, 0.02);
    s.holes.push(new THREE.Path(hole.getPoints().map((p) => new THREE.Vector2(p.x, p.y + 0.38))));
    return extrude(s, 0.04);
  }, []);
  const starGeo = useMemo(() => extrude(starShape(0.16), 0.05), []);
  return (
    <group>
      <mesh geometry={card}><Mat color={star ? accent : color} metal={0.1} rough={0.35} /></mesh>
      <mesh position={[0, 0.12, 0.04]}><boxGeometry args={[0.5, 0.26, 0.02]} /><Mat color={star ? color : accent} glow={0.25} /></mesh>
      <mesh position={[0, -0.18, 0.04]}><boxGeometry args={[0.42, 0.05, 0.02]} /><Mat color={star ? color : accent} /></mesh>
      <mesh position={[0, -0.28, 0.04]}><boxGeometry args={[0.3, 0.05, 0.02]} /><Mat color={star ? color : accent} /></mesh>
      {star ? <mesh geometry={starGeo} position={[0.2, 0.32, 0.06]}><Mat color={color} glow={0.9} /></mesh> : null}
    </group>
  );
}

function NetMark({ color, accent }: { color: string; accent: string }) {
  const nodes: [number, number, number][] = [[0, 0.35, 0], [-0.38, -0.2, 0.1], [0.38, -0.2, -0.1], [0, -0.05, 0.25]];
  const links = [[0, 1], [0, 2], [1, 2], [0, 3], [1, 3], [2, 3]];
  return (
    <group>
      {nodes.map((n, i) => <mesh key={i} position={n}><sphereGeometry args={[0.13, 24, 16]} /><Mat color={i === 3 ? accent : color} glow={i === 3 ? 0.6 : 0.1} /></mesh>)}
      {links.map(([a, b], i) => {
        const va = new THREE.Vector3(...nodes[a]), vb = new THREE.Vector3(...nodes[b]);
        const mid = va.clone().add(vb).multiplyScalar(0.5);
        const len = va.distanceTo(vb);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
        return <mesh key={i} position={mid} quaternion={q}><cylinderGeometry args={[0.025, 0.025, len, 8]} /><Mat color={color} /></mesh>;
      })}
    </group>
  );
}

// ---------- scenes ----------

function Warp({ scene, count = 260, speed = 0.18, seed = 7 }: { scene: Scene; count?: number; speed?: number; seed?: number }) {
  const f = useCurrentFrame();
  const ref = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => { const r = rng(seed); return Array.from({ length: count }, () => [(r() - 0.5) * 22, (r() - 0.5) * 30, r() * 40, 0.4 + r()]); }, [count, seed]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    seeds.forEach(([x, y, z0, s], i) => {
      const z = -40 + ((z0 + f * speed * s) % 40);
      m.makeScale(0.025 * s, 0.025 * s, 0.025 * s + speed * 1.2); m.setPosition(x, y, z);
      ref.current!.setMatrixAt(i, m);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [f, seeds, speed]);
  return <instancedMesh ref={ref} args={[undefined, undefined, count]}><sphereGeometry args={[1, 6, 6]} /><meshBasicMaterial color={scene.fg} transparent opacity={0.55} /></instancedMesh>;
}

function Totems({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const { p, f } = useEnter(b.at);
  const tools = (b.data.tools as ToolId[]) ?? [];
  const n = tools.length;
  const pulse = pulseAt(f);
  return (
    <>
      <Rig pos={[Math.sin(f / 90) * 0.6, 0.3, 8.6 - p * 1.1]} look={[0, 0, 0.6]} />
      <Lights scene={scene} pulse={pulse} />
      <fog attach="fog" args={[scene.bg, 6, 16]} />
      <Warp scene={scene} />
      {tools.map((id, i) => {
        const e = spring({ frame: f - b.at * BEAT - i * 6, fps: 30, config: { damping: 12, stiffness: 100 } });
        const a = n === 1 ? 0 : (i / (n - 1) - 0.5) * Math.PI * 0.9;
        const r = n > 4 ? 2.2 : 2;
        const x = Math.sin(a) * r, z = -Math.cos(a) * r * 0.9 + 1.5;
        const y = Math.sin(f / 18 + i * 1.7) * 0.18 + (i % 2 ? -0.45 : 0.45);
        const s = (n > 4 ? 1.05 : 1.35) * e * (1 + pulse * 0.05);
        return (
          <group key={id} position={[x, y, z]} rotation={[0.15 * Math.sin(f / 40 + i), -a * 0.7 + Math.sin(f / 50 + i) * 0.35, 0]} scale={s}>
            <ToolMark id={id} color={markColor(scene)} accent={scene.palette[i % scene.palette.length] ?? scene.accent} />
          </group>
        );
      })}
    </>
  );
}

function City({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const { f } = useEnter(b.at);
  const values = b.data.values as number[];
  const hi = b.data.hi as number;
  const max = Math.max(...values, 1);
  const pulse = pulseAt(f);
  const ang = 0.75 + f / 260;
  return (
    <>
      <Rig pos={[Math.sin(ang) * 11, 7.5, Math.cos(ang) * 11]} look={[0, 1.6, 0]} />
      <Lights scene={scene} pulse={pulse} />
      <fog attach="fog" args={[scene.bg, 10, 26]} />
      <gridHelper args={[30, 30, scene.accent, scene.fg]} position={[0, 0, 0]} material-opacity={0.18} material-transparent />
      {values.map((v, i) => {
        const e = spring({ frame: f - b.at * BEAT - i * 3, fps: 30, config: { damping: 13, stiffness: 80 } });
        const h = Math.max(0.08, (v / max) * 5.5 * e);
        const col = i % 4, row = Math.floor(i / 4);
        const x = (col - 1.5) * 1.9, z = (row - 1) * 1.9;
        const isHi = i === hi;
        return (
          <group key={i} position={[x, h / 2, z]}>
            <mesh><boxGeometry args={[1.2, h, 1.2]} /><Mat color={isHi ? scene.accent : scene.palette[1] ?? scene.fg} glow={isHi ? 0.35 + pulse * 0.5 : 0.05} metal={0.5} rough={0.22} /></mesh>
            {Array.from({ length: Math.floor(h / 0.5) }, (_, k) => (
              <mesh key={k} position={[0, -h / 2 + 0.35 + k * 0.5, 0.61]}><boxGeometry args={[0.9, 0.08, 0.02]} /><meshBasicMaterial color={scene.fg} transparent opacity={0.35} /></mesh>
            ))}
          </group>
        );
      })}
    </>
  );
}

function Rocket({ color, accent }: { color: string; accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.09, 0.09, 0.9, 20]} /><Mat color={color} metal={0.15} /></mesh>
      <mesh position={[0, 0.98, 0]}><coneGeometry args={[0.09, 0.16, 20]} /><Mat color={color} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.13, 0.36, 0]}>
          <mesh><cylinderGeometry args={[0.04, 0.04, 0.72, 14]} /><Mat color={color} /></mesh>
          <mesh position={[0, 0.41, 0]}><coneGeometry args={[0.04, 0.1, 14]} /><Mat color={color} /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.62, 0]}><cylinderGeometry args={[0.092, 0.092, 0.08, 20]} /><Mat color={accent} glow={0.5} /></mesh>
    </group>
  );
}

function Tower({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const { f } = useEnter(b.at);
  const stackM = b.data.stackM as number;
  const unitM = b.data.unitM as number;
  const count = Math.max(1, Math.min(12, Math.floor(stackM / unitM)));
  const H = 6;
  const unitH = (unitM / stackM) * H;
  const grow = spring({ frame: f - b.at * BEAT, fps: 30, config: { damping: 30, stiffness: 18, mass: 1.4 } });
  const sheets = 90;
  const r = useMemo(() => rng(42), []);
  const jitter = useMemo(() => Array.from({ length: sheets }, () => [(r() - 0.5) * 0.08, (r() - 0.5) * 0.2]), [r]);
  const shown = Math.floor(sheets * grow);
  const camY = 1 + grow * H * 0.55;
  const pulse = pulseAt(f);
  return (
    <>
      <Rig pos={[5.2 + Math.sin(f / 80) * 0.6, camY, 7.5]} look={[0.4, camY - 0.6, 0]} />
      <Lights scene={scene} pulse={pulse} />
      <fog attach="fog" args={[scene.bg, 9, 22]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[6, 48]} /><Mat color={scene.palette[1] ?? scene.fg} opacity={0.25} /></mesh>
      {Array.from({ length: shown }, (_, i) => (
        <mesh key={i} position={[-0.9 + jitter[i][0], (i + 0.5) * (H / sheets), 0]} rotation={[0, jitter[i][1], 0]}>
          <boxGeometry args={[1.1, (H / sheets) * 0.86, 1.55]} />
          <Mat color={i % 9 === 0 ? scene.accent : '#F7F7F2'} rough={0.7} metal={0} glow={i === shown - 1 ? 0.4 * pulse : 0} />
        </mesh>
      ))}
      {Array.from({ length: count }, (_, k) => {
        const e = spring({ frame: f - b.at * BEAT - 30 - k * 7, fps: 30, config: { damping: 12, stiffness: 120 } });
        return (
          <group key={k} position={[1.3, k * unitH, 0]} scale={[unitH * e, unitH * e, unitH * e]}>
            <Rocket color={scene.fg} accent={scene.accent} />
          </group>
        );
      })}
    </>
  );
}

function Ring({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const { p, f } = useEnter(b.at);
  const hours = b.data.hours as number[];
  const peak = b.data.peak as number;
  const max = Math.max(...hours, 1);
  const pulse = pulseAt(f);
  return (
    <>
      <Rig pos={[0, 5.5, 7.2]} look={[0, 0, 0]} />
      <Lights scene={scene} pulse={pulse} />
      <fog attach="fog" args={[scene.bg, 8, 20]} />
      <group rotation={[0, -f / 120, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[2.05, 2.15, 96]} /><meshBasicMaterial color={scene.accent} side={THREE.DoubleSide} /></mesh>
        {hours.map((v, i) => {
          const a = (i / 24) * Math.PI * 2;
          const e = spring({ frame: f - b.at * BEAT - i * 1.5, fps: 30, config: { damping: 12, stiffness: 100 } });
          const h = Math.max(0.05, (v / max) * 2.6 * e);
          const isPeak = i === peak;
          const night = i >= 22 || i <= 5;
          return (
            <mesh key={i} position={[Math.sin(a) * 2.6, h / 2, -Math.cos(a) * 2.6]} rotation={[0, -a, 0]}>
              <boxGeometry args={[0.32, h, 0.32]} />
              <Mat color={isPeak ? scene.accent : night ? scene.palette[2] ?? scene.fg : scene.fg} glow={isPeak ? 0.6 + pulse * 0.6 : night ? 0.15 : 0.02} />
            </mesh>
          );
        })}
        <mesh position={[0, 0.9 * p, 0]}><sphereGeometry args={[0.7 * p, 48, 32]} /><Mat color={scene.palette[2] ?? scene.fg} glow={0.5} rough={0.6} metal={0} /></mesh>
      </group>
    </>
  );
}

function Badges({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const { f } = useEnter(b.at);
  const total = b.data.count as number;
  const hosted = b.data.hosted as number;
  const n = Math.min(15, total);
  const pulse = pulseAt(f);
  return (
    <>
      <Rig pos={[Math.sin(f / 70) * 0.7, 0.9, 7.4]} look={[0, 0.4, -1]} />
      <Lights scene={scene} pulse={pulse} />
      <fog attach="fog" args={[scene.bg, 5, 15]} />
      {Array.from({ length: n }, (_, i) => {
        const row = Math.floor(i / 5), col = i % 5;
        const isHost = i < hosted;
        const e = spring({ frame: f - b.at * BEAT - i * 3, fps: 30, config: { damping: 9, stiffness: 90 } });
        const swing = Math.sin(f / 14 + i * 1.3) * 0.18 * (1 - row * 0.2);
        const x = (col - 2) * 1.4 + (row % 2) * 0.55, z = -row * 1.8 + 0.8, top = 4.2;
        const y = 1.6 - row * 1.25 - (1 - e) * 4;
        return (
          <group key={i} position={[x, top, z]} rotation={[0, Math.sin(f / 30 + i) * 0.4, swing]}>
            <mesh position={[0, (y - top) / 2 + 0.5, 0]}><cylinderGeometry args={[0.012, 0.012, top - y, 6]} /><Mat color={isHost ? scene.accent : scene.fg} /></mesh>
            <group position={[0, y - top, 0]} scale={isHost ? 1.15 + pulse * 0.05 : 1}>
              <BadgeMark color={scene.fg} accent={scene.accent} star={isHost} />
            </group>
          </group>
        );
      })}
    </>
  );
}

function Crystal({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const { p, f } = useEnter(b.at, 0, { damping: 10, stiffness: 60, mass: 1 });
  const tools = (b.data.tools as ToolId[]) ?? [];
  const pulse = pulseAt(f);
  return (
    <>
      <Rig pos={[0, 0.4, 6.8]} look={[0, 0, 0]} />
      <Lights scene={scene} pulse={pulse} />
      <fog attach="fog" args={[scene.bg, 6, 16]} />
      <Warp scene={scene} speed={0.08} count={180} seed={11} />
      <group rotation={[f / 90, f / 60, 0]} scale={p * (1 + pulse * 0.04)}>
        <mesh><icosahedronGeometry args={[1.35, 0]} /><meshPhysicalMaterial color={scene.accent} metalness={0.1} roughness={0.05} transmission={0.22} thickness={1.2} clearcoat={1} flatShading emissive={scene.accent} emissiveIntensity={0.15 + pulse * 0.25} /></mesh>
        <mesh scale={1.02}><icosahedronGeometry args={[1.35, 0]} /><meshBasicMaterial color={scene.fg} wireframe transparent opacity={0.85} /></mesh>
        <mesh><sphereGeometry args={[0.55, 32, 24]} /><meshBasicMaterial color={scene.palette[1] ?? scene.fg} /></mesh>
      </group>
      {tools.map((id, i) => {
        const a = f / 45 + (i / tools.length) * Math.PI * 2;
        return (
          <group key={id} position={[Math.cos(a) * 2.7, Math.sin(a * 2) * 0.5, Math.sin(a) * 2.7]} scale={0.55 * p} rotation={[0, -a, 0]}>
            <ToolMark id={id} color={markColor(scene)} accent={scene.palette[i % scene.palette.length] ?? scene.accent} />
          </group>
        );
      })}
    </>
  );
}

function Slabs({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const { f } = useEnter(b.at);
  const ref = useRef<THREE.InstancedMesh>(null);
  const pages = 26, lines = 9;
  const layout = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: pages }, () => ({ x: (r() - 0.5) * 5.5, y: (r() - 0.5) * 3.6, z0: r() * 30, rot: (r() - 0.5) * 0.6, widths: Array.from({ length: lines }, () => 0.3 + r() * 0.9), indent: Array.from({ length: lines }, () => Math.floor(r() * 3) * 0.14) }));
  }, []);
  const color = useMemo(() => new THREE.Color(), []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
    let k = 0;
    layout.forEach((pg, i) => {
      // Pages fly through the camera: lines crossing the frame edge are the tunnel effect, not a crop.
      const z = -26 + ((pg.z0 + f * 0.12) % 30);
      q.setFromEuler(new THREE.Euler(0, pg.rot, 0));
      pg.widths.forEach((w, j) => {
        s.set(w, 0.07, 0.04);
        v.set(pg.x - 0.6 + pg.indent[j] + w / 2, pg.y + 0.4 - j * 0.12, z);
        m.compose(v, q, s);
        ref.current!.setMatrixAt(k, m);
        ref.current!.setColorAt(k, color.set(j === 0 ? scene.accent : (i + j) % 5 === 0 ? (scene.palette[2] ?? scene.fg) : scene.fg));
        k++;
      });
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
  }, [f, layout, color, scene]);
  return (
    <>
      <Rig pos={[0, 0, 4.5]} look={[0, 0, -10]} />
      <Lights scene={scene} pulse={pulseAt(f)} />
      <fog attach="fog" args={[scene.bg, 3, 24]} />
      <instancedMesh ref={ref} args={[undefined, undefined, pages * lines]}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial emissive="#ffffff" emissiveIntensity={0.08} roughness={0.4} /></instancedMesh>
    </>
  );
}

const ARTS = { totems: Totems, city: City, tower: Tower, ring: Ring, badges: Badges, crystal: Crystal, slabs: Slabs } as const;

const FADE = 'linear-gradient(to bottom, transparent 0, #000 9%, #000 86%, transparent 100%)';

// Probe once in the HTML player. Offline SVG illustrations use the same block data.
let supported: boolean | undefined;
function useWebGL() {
  const { isPlayer } = useRemotionEnvironment();
  if (!isPlayer) return true;
  if (supported === undefined) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      supported = !!gl;
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      supported = false;
    }
  }
  return supported;
}

/** Full-bleed 3D block. Width is the whole frame; height comes from the script. */
export function Art({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const width = 1080; // Each art column uses the same camera framing in both orientations.
  const Comp = ARTS[b.kind];
  const { p } = useEnter(b.at);
  const webgl = useWebGL();
  return (
    <div style={{ position: 'relative', height: b.height, margin: '0 -88px', opacity: Math.min(1, p * 2), maskImage: FADE, WebkitMaskImage: FADE }}>
      {webgl ? <ThreeCanvas width={width} height={b.height} camera={{ fov: 42, position: [0, 0, 8] }} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }} style={{ position: 'absolute', inset: 0 }}>
        <Comp b={b} scene={scene} />
      </ThreeCanvas> : <VectorArt b={b} scene={scene} />}
    </div>
  );
}

/** Background depth layer: a slow star/particle field behind the whole scene. */
export function Depth({ scene }: { scene: Scene }) {
  const { width, height } = useVideoConfig();
  if (!useWebGL()) return <VectorDepth scene={scene}/>;
  return (
    <ThreeCanvas width={width} height={height} camera={{ fov: 60, position: [0, 0, 6] }} gl={{ alpha: true, antialias: false }} style={{ position: 'absolute', inset: 0, opacity: 0.5 }}>
      <Warp scene={scene} count={180} speed={0.05} seed={3} />
    </ThreeCanvas>
  );
}
