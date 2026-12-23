// 3D marks and materials. Everything is procedural and seeded: no models, no textures, no Math.random,
// so the same props always render the same frames. Logos come from simple-icons (CC0) where the
// brand is listed there; tools that asked to be removed (OpenAI, Luma, LinkedIn) get original emblems.
import { useLayoutEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { siClaude, siCursor, siGithub } from 'simple-icons';
import type { Scene } from './types';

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

export function Mat({ color, emissive, glow = 0, metal = 0.35, rough = 0.28, opacity = 1, wire = false }: { color: string; emissive?: string; glow?: number; metal?: number; rough?: number; opacity?: number; wire?: boolean }) {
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

/** Neutral logos (GitHub, Cursor) read as solid shapes: white unless the background is very light. */
export function markColor(scene: Scene) {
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

export function BadgeMark({ color, accent, star }: { color: string; accent: string; star: boolean }) {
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
