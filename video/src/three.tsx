// 3D marks, materials and the boxed illustration. Full-frame scenes live in stage.tsx and worlds.tsx. Everything is procedural and seeded: no external models or textures, no Math.random,
// so the same props always render the same frames. Logos come from simple-icons (CC0) where the
// brand is listed there; OpenAI provides the official Blossom. Luma and LinkedIn get original emblems.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { spring, useCurrentFrame, useVideoConfig, useRemotionEnvironment } from 'remotion';
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { siClaude, siCursor, siGithub } from 'simple-icons';
import type { ArtBlock, Scene } from './types';
import { passPrint } from './finishes';
import { blossom } from './blossom';
import { ReviewDesk } from './ReviewDesk';
import { VectorArt, VectorDepth } from './VectorArt';

export const BEAT = 15;
export const pulseAt = (f: number) => Math.exp(-((f % BEAT) / BEAT) * 5);

export function rng(seed: number) {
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
export function Rig({ pos, look }: { pos: [number, number, number]; look: [number, number, number] }) {
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    camera.position.set(...pos);
    camera.lookAt(...look);
    camera.updateProjectionMatrix();
  }, [camera, pos[0], pos[1], pos[2], look[0], look[1], look[2]]);
  return null;
}

export function Mat({ color, glow = 0, metal = 0.35, rough = 0.28 }: { color: string; glow?: number; metal?: number; rough?: number }) {
  return (
    <meshPhysicalMaterial
      color={color} metalness={metal} roughness={rough} clearcoat={1} clearcoatRoughness={0.15}
      emissive={color} emissiveIntensity={glow}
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

export function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

export const extrude = (shape: THREE.Shape, depth: number) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  g.center();
  return g;
};

export function starShape(r: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  return s;
}

export type ToolId = 'claude' | 'cursor' | 'github' | 'codex' | 'luma' | 'linkedin';
const ICONS: Partial<Record<ToolId, { path: string; hex: string }>> = { claude: siClaude, cursor: siCursor, github: siGithub };

/** A ~1 unit wide 3D mark for a tool. */
function ToolMark({ id, color, accent }: { id: ToolId; color: string; accent: string }) {
  const icon = ICONS[id];
  const geo = useMemo(() => (icon ? logoGeometry(icon.path) : null), [icon]);
  const tint = icon && !['000000', '181717', '191919'].includes(icon.hex) ? `#${icon.hex}` : color;
  if (geo) return <mesh geometry={geo}><Mat color={tint} glow={0.12} /></mesh>;
  if (id === 'codex') return <Blossom />;
  if (id === 'luma') return <BadgeMark accent={accent} star={false} />;
  return <NetMark color={color} accent={accent} />;
}

function Blossom() {
  const geometry = useMemo(() => {
    const mark = new THREE.ShapeGeometry(svgShapes(blossom), 18);
    mark.translate(-358, -358, 0);
    mark.rotateX(Math.PI);
    return mark.scale(1 / 716, 1 / 716, 1);
  }, []);
  return <mesh geometry={geometry}><meshBasicMaterial color="white" side={THREE.DoubleSide} /></mesh>;
}

export function BadgeMark({ accent, star }: { accent: string; star: boolean }) {
  const print = useMemo(() => passPrint(star, accent), [star, accent]);
  useEffect(() => () => print.dispose(), [print]);
  const body = useMemo(() => extrude(roundedRect(0.76, 1.04, 0.085), 0.06), []);
  const clip = useMemo(() => extrude(roundedRect(0.18, 0.17, 0.04), 0.075), []);
  const hologram = useMemo(() => extrude(starShape(0.095), 0.018), []);
  return (
    <group>
      <mesh geometry={body}><Mat color={star ? '#ffbd56' : '#e6deff'} rough={0.25} metal={0.26} /></mesh>
      <mesh position={[0, 0, 0.052]}>
        <planeGeometry args={[0.72, 0.99]} />
        <meshStandardMaterial map={print} roughness={0.38} metalness={0.05} emissiveMap={print} emissive="white" emissiveIntensity={0.3} />
      </mesh>
      <mesh geometry={clip} position={[0, 0.49, 0.07]}><Mat color="#bfcaff" metal={0.55} glow={0.16} /></mesh>
      <mesh position={[0, 0.5, 0.13]}><boxGeometry args={[0.105, 0.045, 0.01]} /><Mat color="#161531" /></mesh>
      <mesh geometry={hologram} position={[0.255, -0.14, 0.078]}>
        <Mat color={star ? '#fff9b0' : accent} glow={0.45} metal={0.4} />
      </mesh>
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

// Enamel keycaps. A polished lip, dark gasket and raised glyph stay distinct
// even on light themes. The source count controls the whole arrangement.
export function Keycap({ id, accent }: { id: ToolId; accent: string }) {
  const shell = useMemo(() => extrude(roundedRect(1.34, 1.34, 0.37), 0.29), []);
  const face = useMemo(() => extrude(roundedRect(1.22, 1.22, 0.32), 0.075), []);
  const light = id === 'claude' || id === 'linkedin';
  return (
    <group>
      <mesh geometry={shell}><Mat color={accent} metal={0.27} rough={0.24} glow={0.32} /></mesh>
      <mesh geometry={shell} scale={[0.985, 0.985, 0.61]} position={[0,0,0.095]}>
        <Mat color="#e0e6ff" metal={0.6} rough={0.18} glow={0.22} />
      </mesh>
      <mesh geometry={face} position={[0, 0, 0.18]}>
        <Mat color={light ? '#fff3de' : '#14152b'} metal={0.13} rough={0.32} glow={0.14} />
      </mesh>
      <group position={[0, 0, 0.29]} scale={id === 'codex' ? 1.38 : id === 'luma' ? 0.91 : 0.84}>
        <ToolMark id={id} color={light ? '#213482' : '#fcfaff'} accent={accent} />
      </group>
    </group>
  );
}

export function Rocket({ color, accent }: { color: string; accent: string }) {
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

const FADE = 'linear-gradient(to bottom, transparent 0, #000 9%, #000 86%, transparent 100%)';

// Probe once in the HTML player. Offline SVG illustrations use the same block data.
let supported: boolean | undefined;
export function useWebGL() {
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

/** Boxed illustration, for the review desk and for browsers without WebGL. Width is the whole frame; height comes from the script. */
export function Art({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const width = 1080; // Each art column uses the same camera framing in both orientations.
  const { p } = useEnter(b.at);
  const webgl = useWebGL();
  return (
    <div style={{ position: 'relative', height: b.height, margin: '0 -88px', opacity: Math.min(1, p * 2), maskImage: FADE, WebkitMaskImage: FADE }}>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse closest-side, ${scene.accent}38, transparent)` }} />
      {webgl && b.kind === 'review' ? <ThreeCanvas width={width} height={b.height} camera={{ fov: 42, position: [0, 0, 8] }} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }} style={{ position: 'absolute', inset: 0 }}>
        <ReviewDesk scene={scene} at={b.at} />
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
