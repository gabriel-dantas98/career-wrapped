// 3D illustrations. Everything is procedural and seeded: no external models or textures, no Math.random,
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
import { gem, passPrint } from './finishes';
import { blossom } from './blossom';
import { ReviewDesk } from './ReviewDesk';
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

function Mat({ color, glow = 0, metal = 0.35, rough = 0.28 }: { color: string; glow?: number; metal?: number; rough?: number }) {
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

type ToolId = 'claude' | 'cursor' | 'github' | 'codex' | 'luma' | 'linkedin';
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

function BadgeMark({ accent, star }: { accent: string; star: boolean }) {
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
function Keycap({ id, accent }: { id: ToolId; accent: string }) {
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

function Totems({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const { p, f } = useEnter(b.at);
  const tools = (b.data.tools as ToolId[]) ?? [];
  const n = tools.length;
  const pulse = pulseAt(f);
  const size = n === 1 ? 1.98 : n === 2 ? 1.56 : n === 3 ? 1.23 : 1.05;
  const rows = n > 3 ? 2 : 1;
  return (
    <>
      <Rig pos={[Math.sin(f / 85) * 0.42, 0.22, 9 - p]} look={[0, 0, 0]} />
      <Lights scene={scene} pulse={pulse} />
      <Warp scene={scene} count={110} speed={0.085} />
      <group rotation={[0.23, -0.24, Math.sin(f / 58) * 0.12 + 0.15]}>
        {[2.36, 2.54].map((r, i) => (
          <mesh key={r} scale={[1.34, 0.78, 1]} position={[0, 0, -1.2]}>
            <torusGeometry args={[r, i ? 0.008 : 0.018, 6, 100]} />
            <meshBasicMaterial color={scene.fg} transparent opacity={i ? 0.18 : 0.4} />
          </mesh>
        ))}
      </group>
      {tools.map((id, i) => {
        const e = spring({ frame: f - b.at * BEAT - i * 5, fps: 30, config: { damping: 14, stiffness: 95 } });
        const top = Math.ceil(n / rows);
        const row = i < top ? 0 : 1;
        const col = i - row * top - ((row ? n - top : top) - 1) / 2;
        const x = col * size * 1.68 + (rows === 2 && n === 4 ? row * 0.46 - 0.23 : 0);
        const y = (rows === 2 ? (0.5 - row) * 1.88 : n === 1 ? 0 : i % 2 ? -0.35 : 0.23) + Math.sin(f / 24 + i * 1.7) * 0.105;
        return (
          <group key={id} position={[x, y - 0.8 * (1 - e), 0.32 * Math.cos(i + f / 41)]}
            rotation={[0.14 + Math.cos(f / 33 + i) * 0.15, (1 - e) * 1.5 + 0.36 * Math.sin(f / 38 + i * 1.7), (i % 2 ? -0.14 : 0.14) + 0.08 * Math.sin(f / 40 + i)]}
            scale={size * e * (1 + pulse * 0.016)}>
            <Keycap id={id} accent={scene.palette[i % scene.palette.length] ?? scene.accent} />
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
  const ang = 0.63 + Math.sin(f / 70) * 0.27;
  // A small architectural model. Bands wrap all four sides so the floors
  // remain visible as the camera arcs around the buildings.
  const podium = useMemo(() => extrude(roundedRect(7.6, 5.8, 0.52), 0.26), []);
  const block = useMemo(() => extrude(roundedRect(1.24, 1.24, 0.14), 0.96), []);
  const tint = '#' + new THREE.Color(scene.palette[1]).lerp(new THREE.Color(scene.fg), 0.12).getHexString();
  return (
    <>
      <Rig pos={[Math.sin(ang) * 13.1, 7.8, Math.cos(ang) * 13.1]} look={[0, 1.3, 0]} />
      <Lights scene={scene} pulse={pulse} />
      <fog attach="fog" args={[scene.bg, 13, 29]} />
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <mesh geometry={podium} position={[0, 0, -0.3]}><Mat color={scene.accent} glow={0.32} /></mesh>
        <mesh geometry={podium} position={[0, 0, -0.15]}><Mat color={scene.palette[2]} rough={0.4} /></mesh>
      </group>
      {values.map((v, i) => {
        const e = spring({ frame: f - b.at * BEAT - i * 3, fps: 30, config: { damping: 15, stiffness: 80 } });
        const h = (v / max) * 4.9 * e;
        const isHi = i === hi;
        return (
          <group key={i} position={[(i % 4 - 1.5) * 1.78, 0, (Math.floor(i / 4) - 1) * 1.78]} rotation={[-Math.PI / 2, 0, 0]}>
            <mesh geometry={block} scale={[1.15, 1.15, 0.08]}><Mat color={scene.bg} metal={0.1} /></mesh>
            {h > 0 && <>
              <mesh geometry={block} scale={[1, 1, h]} position={[0, 0, h / 2]}>
                <Mat color={isHi ? scene.accent : tint} glow={isHi ? 0.32 + pulse * 0.2 : 0.05} metal={0.22} />
              </mesh>
              {Array.from({ length: Math.floor(h / 0.36) }, (_, k) => (
                <mesh key={k} position={[0, 0, h - 0.2 - k * 0.36]} scale={[1.03, 1.03, 0.074]} geometry={block}>
                  <meshBasicMaterial color={isHi ? scene.fg : scene.bg} />
                </mesh>
              ))}
              <mesh geometry={block} position={[0, 0, h]} scale={[0.76, 0.76, 0.07]}>
                <Mat color={isHi ? scene.fg : scene.palette[2]} glow={isHi ? 0.55 : 0.1} />
              </mesh>
            </>}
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
  const count = Math.min(12, Math.floor(stackM / unitM));
  const H = 5.85;
  const unitH = (unitM / stackM) * H;
  const grow = spring({ frame: f - b.at * BEAT, fps: 30, config: { damping: 26, stiffness: 22, mass: 1.4 } });
  const sheets = 54;
  const offsets = useMemo(() => {
    const r = rng(42);
    return Array.from({ length: sheets }, () => [(r() - 0.5) * 0.13, (r() - 0.5) * 0.16]);
  }, []);
  const page = useMemo(() => extrude(roundedRect(1.8, 2.5, 0.11), 0.048), []);
  const plinth = useMemo(() => extrude(roundedRect(5.9, 3.9, 0.52), 0.22), []);
  const shown = Math.round(sheets * grow);
  const x = count ? -1.12 : 0;
  const pulse = pulseAt(f);
  return (
    <>
      <Rig pos={[3.35 + Math.sin(f / 66) * 0.9, 5.5 + grow, 11.7]} look={[0, 2.5, 0]} />
      <Lights scene={scene} pulse={pulse} />
      <mesh geometry={plinth} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.14, 0]}>
        <Mat color={scene.palette[2]} rough={0.32} />
      </mesh>
      {Array.from({ length: shown }, (_, i) => {
        const divider = i % 9 === 0;
        const drift = Math.sin(i * 0.19 - f / 32);
        return (
          <group key={i} position={[x + offsets[i][0] + drift * 0.1, (i + 0.5) * (H / sheets), 0]}
            rotation={[0, offsets[i][1] + drift * 0.23, 0]}>
            <mesh geometry={page} rotation={[-Math.PI / 2, 0, 0]} scale={divider ? [1.1, 1.08, 1.25] : 1}>
              <Mat color={divider ? scene.accent : '#F7F7F2'} rough={0.65} metal={0} glow={divider ? 0.32 : 0.08} />
            </mesh>
            {i === shown - 1 && [1.2, 0.85, 1.1].map((w, j) => (
              <mesh key={j} position={[w / 2 - 0.65, 0.06, -0.7 + j * 0.22]}>
                <boxGeometry args={[w, 0.012, 0.085]} /><meshBasicMaterial color={scene.palette[2]} />
              </mesh>
            ))}
          </group>
        );
      })}
      {Array.from({ length: count }, (_, k) => {
        const e = spring({ frame: f - b.at * BEAT - 30 - k * 7, fps: 30, config: { damping: 14, stiffness: 120 } });
        return (
          <group key={k} position={[1.58, k * unitH, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} scale={e}>
              <torusGeometry args={[0.79, 0.044, 6, 40]} /><Mat color={scene.accent} glow={0.32 + pulse * 0.3} />
            </mesh>
            <group scale={unitH * e / 1.08}>
              <Rocket color={scene.fg} accent={scene.accent} />
            </group>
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
  const angle = Math.PI * 2 / hours.length;
  const arch = useMemo(() => extrude(roundedRect(0.46, 0.62, 0.13), 0.96), []);
  // Clock face with a single hand pointing to the measured peak. Keep that
  // column on the far side so it never occludes the dial.
  const sweep = spring({ frame: f - b.at * BEAT - 12, fps: 30, config: { damping: 16, stiffness: 46 } });
  return (
    <>
      <Rig pos={[0, 7.2, 9.05]} look={[0, 0.62, 0]} />
      <Lights scene={scene} pulse={pulse} />
      <group rotation={[0, peak * angle + 0.44 + 0.36 * Math.sin(f / 65), 0]}>
        <mesh position={[0, -0.19, 0]}>
          <cylinderGeometry args={[3.53, 3.38, 0.38, 80]} /><Mat color={scene.palette[2]} metal={0.32} />
        </mesh>
        <mesh position={[0, 0, 0]}><cylinderGeometry args={[3.44, 3.44, 0.06, 80]} /><Mat color={scene.bg} /></mesh>
        {[1.85, 3.47].map(r => (
          <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
            <torusGeometry args={[r, 0.035, 6, 80]} /><Mat color={scene.accent} glow={0.28} />
          </mesh>
        ))}
        {hours.map((v, i) => {
          const e = spring({ frame: f - b.at * BEAT - i * 1.5, fps: 30, config: { damping: 14, stiffness: 100 } });
          const h = (v / max) * 2.15 * e;
          const isPeak = i === peak;
          const night = i >= 22 || i <= 3;
          const quarter = i % 6 === 0;
          return (
            <group key={i} rotation={[0, -i * angle, 0]}>
              <mesh position={[0, 0.06, -2.08]}>
                <boxGeometry args={[quarter ? 0.11 : 0.06, 0.04, quarter ? 0.26 : 0.12]} />
                <meshBasicMaterial color={isPeak ? scene.accent : scene.fg} />
              </mesh>
              {h > 0 && (
                <mesh geometry={arch} position={[0, 0.03 + h / 2, -2.77]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1, h]}>
                  <Mat color={isPeak ? scene.accent : night ? scene.palette[2] : scene.fg} metal={0.16}
                    glow={isPeak ? 0.52 + pulse * 0.36 : night ? 0.15 : 0.04} />
                </mesh>
              )}
            </group>
          );
        })}
        <group rotation={[0, -peak * angle + (1 - sweep) * Math.PI * 2, 0]} scale={p}>
          <mesh position={[0, 0.2, -0.72]}><boxGeometry args={[0.155, 0.09, 1.92]} /><Mat color={scene.accent} glow={0.5} /></mesh>
          <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.38, 0.46, 0.24, 40]} /><Mat color={scene.fg} /></mesh>
          <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.23, 0.27, 0.11, 32]} /><Mat color={scene.accent} glow={0.35} /></mesh>
        </group>
      </group>
    </>
  );
}

function Badges({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const { f } = useEnter(b.at);
  const n = Math.min(15, b.data.count as number);
  const rows = Math.ceil(n / 5);
  const size = rows === 1 ? (n < 4 ? 2.6 : 2.08) : rows === 2 ? 1.58 : 1.16;
  return (
    <>
      <Rig pos={[Math.sin(f / 70) * 0.6, 0.3, 7.4]} look={[0, 0, 0]} />
      <Lights scene={scene} pulse={pulseAt(f)} />
      {Array.from({ length: n }, (_, i) => {
        const row = Math.floor(i / 5), columns = Math.min(5, n - row * 5);
        const col = i % 5 - (columns - 1) / 2;
        const host = i < (b.data.hosted as number);
        const e = spring({ frame: f - b.at * BEAT - i * 3, fps: 30, config: { damping: 12, stiffness: 95 } });
        const swing = Math.sin(f / 23 + i * 1.3) * 0.11;
        const x = col * size * 1.12;
        const y = ((rows - 1) / 2 - row) * size * 1.34 - 0.19 + Math.sin(f / 25 + i) * 0.095;
        const accent = scene.palette[(i + 1) % scene.palette.length] ?? scene.accent;
        return (
          <group key={i} position={[x, y + 4 * (1 - e), host ? 0.32 : -0.12]}
            rotation={[0.06, Math.sin(f / 32 + i) * 0.29, swing + col * 0.073]} scale={size}>
            {row === 0 && [-1,1].map(sign => (
              <mesh key={sign} rotation={[0,0,-sign * 0.21]} position={[sign * 0.22, 1.51, -0.04]}>
                <boxGeometry args={[0.12, 2.05, 0.032]} />
                <Mat color={host ? '#ff9350' : accent} glow={0.27} metal={0.12} />
              </mesh>
            ))}
            <BadgeMark accent={accent} star={host} />
          </group>
        );
      })}
    </>
  );
}

function Crystal({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const { p, f } = useEnter(b.at, 0, { damping: 14, stiffness: 68, mass: 1 });
  const tools = (b.data.tools as ToolId[]) ?? [];
  const pulse = pulseAt(f);
  const { geometry, texture } = useMemo(() => gem(scene.accent, scene.palette[2] ?? scene.fg), [scene.accent, scene.palette]);
  useEffect(() => () => { geometry.dispose(); texture.dispose(); }, [geometry, texture]);
  const roll = (1 - Math.exp(-f / 32)) * Math.PI * 2;
  return (
    <>
      <Rig pos={[0, 0.4, 6.8]} look={[0, 0, 0]} />
      <Lights scene={scene} pulse={pulse} />
      <Warp scene={scene} speed={0.09} count={130} seed={11} />
      <group rotation={[0, 0, 0.22 + Math.sin(f / 48) * 0.12]} scale={p}>
        {[2.64, 2.97].map((r,i) => (
          <mesh key={r} rotation={[1.18 + i * 0.08, 0, 0]}>
            <torusGeometry args={[r, i ? 0.01 : 0.019, 6, 112]} />
            <meshBasicMaterial color={i ? scene.accent : '#ffde9e'} transparent opacity={i ? 0.6 : 0.84} />
          </mesh>
        ))}
        {tools.map((id, i) => {
          const a = f / 78 + (i / tools.length) * Math.PI * 2;
          return (
            <group key={id} position={[Math.cos(a) * 2.7, Math.sin(a) * 0.99, Math.sin(a) * 2.51]}
              rotation={[0, -0.24 * Math.cos(a), -0.16]} scale={0.39}>
              <Keycap id={id} accent={scene.palette[i % scene.palette.length] ?? scene.accent} />
            </group>
          );
        })}
      </group>
      <group rotation={[roll + 0.22 * Math.sin(f / 54), roll + f / 105, 0.18]} scale={p * (1 + pulse * 0.018)}>
        <mesh geometry={geometry}>
          <meshPhysicalMaterial map={texture} emissiveMap={texture} emissive="white" emissiveIntensity={0.18}
            roughness={0.24} metalness={0.22} clearcoat={1} clearcoatRoughness={0.12} flatShading />
        </mesh>
      </group>
    </>
  );
}

// A floating plotter. The pen pivots at the shoulder, so its trail lands on
// the editor's moving cursor even while the panels are tilting.
function Plotter({ scene, t, cursor }: { scene: Scene; t: number; cursor: THREE.Vector3 }) {
  const shell = useMemo(() => extrude(roundedRect(1.53, 1.09, 0.41), 0.69), []);
  const glass = useMemo(() => extrude(roundedRect(1.26, 0.77, 0.32), 0.12), []);
  const pulse = pulseAt(Math.max(0, t));
  const blink = Math.max(0.08, Math.min(1, Math.abs(t % 83 - 60) / 3));
  const ink = '#162039', ceramic = '#F5F8FF', light = '#78FFEE';
  const at = new THREE.Vector3(2.68 + Math.cos(t / 31) * 0.09, Math.sin(t / 14) * 0.11, 1.02);
  const shoulder = new THREE.Vector3(-0.38, -0.45, 0.14);
  const aim = cursor.clone().sub(at).sub(shoulder);
  const length = aim.length();
  const joint = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim.normalize());
  const enter = spring({ frame: t + 7, fps: 30, config: { damping: 16, stiffness: 110 } });
  return (
    <group position={at} scale={enter}>
      <group position={[0, 0.34, 0]} rotation={[0.10 - cursor.y * 0.12, -0.56 + Math.sin(t / 19) * 0.15, 0.06 * Math.sin(t / 12)]}>
        <mesh geometry={shell}><Mat color={ceramic} metal={0.1} glow={0.18} /></mesh>
        <mesh geometry={glass} position={[0, 0, 0.4]}><Mat color="#070F28" rough={0.12} /></mesh>
        {[-1, 1].map(side => (
          <group key={side}>
            <mesh position={[side * 0.23 - 0.08, 0.03 + cursor.y * 0.045, 0.48]} scale={[1, blink, 1]}>
              <capsuleGeometry args={[0.074, 0.18, 5, 12]} /><meshBasicMaterial color={light} />
            </mesh>
            <mesh position={[side * 0.79, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.26, 0.26, 0.15, 24]} /><Mat color={ink} />
            </mesh>
            <mesh position={[side * 0.875, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.16, 0.04, 8, 24]} /><Mat color={scene.accent} glow={0.75} />
            </mesh>
          </group>
        ))}
        <group position={[0.4, 0.49, 0]} rotation={[0, 0, -0.35 + Math.sin(t / 7) * 0.15]}>
          <mesh position={[0, 0.14, 0]}><cylinderGeometry args={[0.03, 0.03, 0.32, 8]} /><Mat color={ink} /></mesh>
          <mesh position={[0, 0.32, 0]}><sphereGeometry args={[0.10, 16, 10]} /><Mat color="#FF8C37" glow={0.7 + pulse} /></mesh>
        </group>
      </group>
      <mesh position={[0, -0.45, 0]}><cylinderGeometry args={[0.43, 0.30, 0.54, 24]} /><Mat color={ceramic} metal={0.08} /></mesh>
      <mesh position={[0, -0.78, 0]}><cylinderGeometry args={[0.3, 0.24, 0.15, 24]} /><Mat color={ink} /></mesh>
      {[0, 1].map(i => (
        <mesh key={i} position={[0, -0.89 - i * (0.14 + pulse * 0.06), 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.21 - i * 0.08, 0.033, 6, 22]} /><meshBasicMaterial color={light} />
        </mesh>
      ))}
      <group position={[0.42, -0.37, 0]} rotation={[0, 0, 0.48 + Math.cos(t / 11) * 0.22]}>
        <mesh><sphereGeometry args={[0.15, 16, 10]} /><Mat color={ink} /></mesh>
        <mesh position={[0, -0.27, 0]}><capsuleGeometry args={[0.135, 0.2, 4, 12]} /><Mat color={ceramic} /></mesh>
      </group>
      <group position={shoulder} quaternion={joint}>
        <mesh><sphereGeometry args={[0.18, 16, 12]} /><Mat color={ink} /></mesh>
        <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.11, 0.16, 0.47, 16]} /><Mat color={ceramic} /></mesh>
        <mesh position={[0, 0.64, 0]}><cylinderGeometry args={[0.068, 0.12, 0.15, 16]} /><Mat color={scene.accent} glow={0.6} /></mesh>
        {t > 10 && Array.from({ length: 9 }, (_, i) => (
          <mesh key={i} position={[0, 0.72 + (length - 0.72) * (i + (t % 4) / 4) / 9, 0]}>
            <boxGeometry args={[0.032, 0.09, 0.032]} /><meshBasicMaterial color={light} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Slabs({ b, scene }: { b: ArtBlock; scene: Scene }) {
  const { f } = useEnter(b.at);
  const panel = useMemo(() => extrude(roundedRect(3.55, 2.52, 0.2), 0.11), []);
  const line = useMemo(() => extrude(roundedRect(0.96, 0.065, 0.032), 0.008), []);
  // Three code editors in a loose fan. Each line has its own pair of syntax
  // colors and reveals left to right, anchored to the indentation column.
  const editors = useMemo(() => {
    const r = rng(5);
    return [-1, 1, 0].map(side => ({
      side,
      rows: [0, 1, 1, 2, 1, 0, 0].map(indent => ({
        indent, first: 0.34 + r() * 0.64, second: 0.5 + r() * 0.62,
      })),
    }));
  }, []);
  return (
    <>
      <Rig pos={[Math.sin(f / 72) * 0.8, 0.3, 6.8]} look={[0, 0, 0]} />
      <Lights scene={scene} pulse={pulseAt(f)} />
      {editors.map(({ side, rows }, i) => {
        const t = f - b.at * BEAT - i * 6;
        const e = 0.89 * spring({ frame: t, fps: 30, config: { damping: 15, stiffness: 80 } });
        const wave = Math.sin(f / 28 + i * 2);
        const position = new THREE.Vector3(-1.25 + side * 2.48, 0.16 * wave + (side ? 0.23 : -0.15), side ? -1.15 : 0.58);
        const rotation = new THREE.Euler(-0.16 + wave * 0.1, -side * 0.45 + Math.sin(f / 50) * 0.25, -side * 0.16 + wave * 0.05);
        const active = Math.floor(Math.max(0, t) / 9) % rows.length;
        const revealAt = (j: number) => Math.min(1, Math.max(0, (t - j * (side ? 3 : 9)) / 9));
        const row = rows[active];
        const cursor = new THREE.Vector3(-1.44 + row.indent * 0.24 + (row.first + row.second + 0.24) * revealAt(active),
          0.5 - active * 0.23, 0.2).multiplyScalar(e).applyEuler(rotation).add(position);
        return (
          <group key={side}>
            {side === 0 && <Plotter scene={scene} t={t} cursor={cursor} />}
            <group scale={e} position={position} rotation={rotation}>
              <mesh geometry={panel}><Mat color={side ? scene.palette[2] : scene.accent} glow={0.18} /></mesh>
              <mesh geometry={panel} position={[0, 0, 0.052]} scale={[0.94, 0.92, 1]}><Mat color={scene.bg} metal={0.05} rough={0.42} /></mesh>
              {[scene.accent, scene.fg, scene.palette[2]].map((col, j) => (
                <mesh key={j} position={[-1.4 + j * 0.23, 0.9, 0.14]}>
                  <sphereGeometry args={[0.075, 12, 8]} /><Mat color={col} glow={0.4} />
                </mesh>
              ))}
              {rows.map(({ first, second, indent }, j) => {
                const reveal = revealAt(j);
                if (!reveal) return null;
                const scan = active === j;
                return (
                  <group key={j} position={[-1.44 + indent * 0.24, 0.5 - j * 0.23, 0.166]} scale={[reveal, 1, 1]}>
                    <mesh geometry={line} scale={[first, 1, 1]} position={[first / 2, 0, 0]}>
                      <meshBasicMaterial color={j % 3 ? scene.accent : scene.palette[2]} />
                    </mesh>
                    <mesh geometry={line} scale={[second, 1, 1]} position={[first + 0.12 + second / 2, 0, 0]}>
                      <meshBasicMaterial color={scene.fg} />
                    </mesh>
                    {scan && <mesh position={[first + second + 0.24, 0, 0]}>
                      <boxGeometry args={[0.045, 0.18, 0.04]} /><meshBasicMaterial color={scene.accent} />
                    </mesh>}
                  </group>
                );
              })}
            </group>
          </group>
        );
      })}
    </>
  );
}

function Review({ b, scene }: { b: ArtBlock; scene: Scene }) {
  return <ReviewDesk scene={scene} at={b.at} />;
}

const ARTS = { review: Review, totems: Totems, city: City, tower: Tower, ring: Ring, badges: Badges, crystal: Crystal, slabs: Slabs } as const;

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
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse closest-side, ${scene.accent}38, transparent)` }} />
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
