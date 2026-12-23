// Full-frame 3D: the scene's number becomes a place and the camera moves through it. Text goes on top,
// over a scrim. Same rules as three.tsx: procedural, seeded, same props = same frames.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { ThreeCanvas } from '@remotion/three';
import { Easing, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { BEAT, Keycap, Mat, Rig, pulseAt, rng, type ToolId } from './three';
import { FOV, FRAME, Glow, Key, Streaks, Studio, Window, lerp, mix, project, ramp, type Camera, type Offset, type Vec } from './kit';
import { medal, type Design } from './medal';
import { WORLDS, WORLD_PINS } from './worlds';
import type { Scene, Stage as StageSpec } from './types';

// ---------- opening ----------

/** Resting places in the top half of a 9:16 frame, by number of tools. */
const SPOTS: Record<number, { size: number; at: [number, number][] }> = {
  1: { size: 2.4, at: [[0, 1.6]] },
  2: { size: 1.7, at: [[-0.9, 2.1], [0.95, 1]] },
  3: { size: 1.4, at: [[-1.05, 2.3], [1.05, 2], [-0.1, 0.75]] },
  4: { size: 1.25, at: [[-1.05, 2.4], [1.05, 2.2], [-1, 0.85], [1.05, 0.65]] },
  5: { size: 1.08, at: [[-1.25, 2.5], [1.25, 2.4], [0, 1.5], [-1.25, 0.5], [1.25, 0.45]] },
  6: { size: 0.86, at: [[-1.2, 2.65], [1.1, 2.55], [-1, 1.5], [1.25, 1.4], [-1.2, 0.35], [1.1, 0.25]] },
};

function Arrival({ stage, scene, f }: { stage: StageSpec; scene: Scene; f: number }) {
  const tools = ((stage.data.tools as ToolId[]) ?? []).slice(0, 6);
  const spots = SPOTS[tools.length];
  const pulse = pulseAt(f);
  const travel = f * 0.08 + 34 * (1 - Math.exp(-f / 20));
  const speed = 0.08 + 1.7 * Math.exp(-f / 20);
  return (
    <>
      <Rig pos={[Math.sin(f / 70) * 0.35, 0.1, 9]} look={[0, 0, 0]} />
      <Studio />
      <Key scene={scene} pulse={pulse} />
      <Streaks color={scene.fg} travel={travel} speed={speed} />
      <Glow color={scene.accent} size={13} opacity={0.22 + pulse * 0.06} position={[0, 1.7, -6]} />
      {tools.map((id, i) => {
        // Already in flight on frame 0, so the poster frame is never empty.
        const p = spring({ frame: f + 9 - i * 5, fps: 30, config: { damping: 13, stiffness: 55 } });
        const [x, y] = spots.at[i];
        const swirl = (1 - p) * 2.4, c = Math.cos(swirl), s = Math.sin(swirl);
        const bob = Math.sin(f / 20 + i * 1.7) * 0.1;
        return (
          <group key={id} position={[(x * c - y * s) * lerp(2.2, 1, p), (x * s + y * c) + bob, lerp(-46, 0, p)]}
            rotation={[Math.sin(f / 34 + i) * 0.18, Math.sin(f / 38 + i * 1.3) * 0.5 + (1 - p) * 5, 0]} scale={spots.size * 0.8 * (1 + pulse * 0.04)}>
            <Keycap id={id} accent={scene.palette[i % scene.palette.length] ?? scene.accent} />
          </group>
        );
      })}
    </>
  );
}

// ---------- city ----------

const GAP = 3.6;
const TALL = 7.2;
const monthAt = (i: number): [number, number] => [i % 2 ? 2.15 : -2.15, -i * GAP];

/** Pure function of the frame, so the HTML label can be projected with the very same camera. */
function cityCamera(f: number, stage: StageSpec): Camera {
  const [x, z] = monthAt(stage.data.hi as number);
  const side = Math.sign(x);
  const fly = ramp(f, -12, 5.6 * BEAT, Easing.bezier(0.35, 0.1, 0.25, 1));
  const orbit = Math.max(0, f - 4 * BEAT) / 30;
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.2, 0.9, z + 38), new THREE.Vector3(-0.3 * side, 1.6, z + 31),
    new THREE.Vector3(-0.9 * side, 4.6, z + 25), new THREE.Vector3(-3 * side, 7.6, z + 17.5),
  ]);
  const p = path.getPoint(fly);
  const turn = ramp(f, 1.5 * BEAT, 5.6 * BEAT);
  return {
    pos: [p.x - side * orbit * 0.32, p.y + orbit * 0.1, p.z],
    look: [lerp(0, x, turn), lerp(2.4, TALL * 0.74, ramp(f, 0, 4 * BEAT)), lerp(z + 4, z, turn)],
  };
}

function City({ stage, scene, f }: { stage: StageSpec; scene: Scene; f: number }) {
  const values = stage.data.values as number[];
  const hi = stage.data.hi as number;
  const max = Math.max(...values, 1);
  const pulse = pulseAt(f);
  const cam = cityCamera(f, stage);
  const wall = mix(scene.bg, scene.palette[1] ?? scene.accent, 0.42);
  const heights = values.map((v, i) => Math.max(0.12, (v / max) * TALL * spring({ frame: f - i * 2, fps: 30, config: { damping: 15, stiffness: 60 } })));

  // Skyline around the avenue: low, dark, only there to give scale.
  const blocks = useMemo(() => {
    const r = rng(12);
    return Array.from({ length: 220 }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      return { x: side * (4.6 + r() * 15), z: 34 - r() * 96, w: 1 + r() * 1.3, h: 0.4 + r() * r() * 3.6 };
    });
  }, []);
  const skyline = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    blocks.forEach((b, i) => { m.makeScale(b.w, b.h, b.w); m.setPosition(b.x, b.h / 2, b.z); skyline.current!.setMatrixAt(i, m); });
    skyline.current!.instanceMatrix.needsUpdate = true;
  }, [blocks]);

  return (
    <>
      <Rig pos={cam.pos} look={cam.look} />
      <Studio intensity={0.35} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[-6, 12, 10]} intensity={1.8} />
      <pointLight position={[monthAt(hi)[0] * 0.2, 3, monthAt(hi)[1] + 4]} intensity={(70 + pulse * 50) * ramp(f, 2 * BEAT, 6 * BEAT)} color={scene.accent} distance={18} />
      <fog attach="fog" args={[scene.bg, 12, 46]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, -10]}><planeGeometry args={[120, 160]} /><meshStandardMaterial color={mix(scene.bg, '#000000', 0.25)} metalness={0.7} roughness={0.42} /></mesh>
      <instancedMesh ref={skyline} args={[undefined, undefined, blocks.length]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color={mix(scene.bg, scene.palette[1] ?? scene.accent, 0.16)} roughness={0.7} metalness={0.2} /></instancedMesh>
      {/* Lane marks run toward the camera on the beat. */}
      {Array.from({ length: 34 }, (_, k) => (
        <mesh key={k} position={[0, 0.01, 34 - k * 2.6 + ((f * 0.05) % 2.6)]}><boxGeometry args={[0.07, 0.01, 1.1]} /><meshBasicMaterial color={scene.accent} transparent opacity={0.45 + pulse * 0.4} /></mesh>
      ))}
      {values.map((_, i) => {
        const [x, z] = monthAt(i);
        const isHi = i === hi;
        return (
          <group key={i} position={[x, 0, z]}>
            <mesh position={[0, heights[i] / 2, 0]}><boxGeometry args={[1.7, heights[i], 1.7]} /><Mat color={isHi ? scene.accent : wall} glow={isHi ? 0.22 + pulse * 0.2 : 0.02} metal={0.55} rough={0.25} /></mesh>
            <mesh position={[0, heights[i] + 0.03, 0]}><boxGeometry args={[1.78, 0.06, 1.78]} /><meshBasicMaterial color={isHi ? scene.fg : scene.accent} transparent opacity={isHi ? 1 : 0.55} /></mesh>
          </group>
        );
      })}
      <Windows scene={scene} heights={heights} hi={hi} />
      <Glow color={scene.accent} size={13} opacity={0.3 * ramp(f, 3 * BEAT, 6 * BEAT) + pulse * 0.05} position={[monthAt(hi)[0], TALL * 0.6, monthAt(hi)[1] - 1.6]} />
    </>
  );
}

const COLS = 4, ROWS = 14;
/** Lit windows on the two faces the camera sees, switched on as each tower grows past them. */
function Windows({ scene, heights, hi }: { scene: Scene; heights: number[]; hi: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const total = heights.length * 2 * COLS * ROWS;
  const lit = useMemo(() => { const r = rng(31); return Array.from({ length: total }, () => r()); }, [total]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), color = new THREE.Color();
    const dim = new THREE.Color(mix(scene.bg, scene.fg, 0.22)), on = new THREE.Color(mix(scene.fg, scene.accent, 0.25)), onHi = new THREE.Color(scene.fg);
    let k = 0;
    heights.forEach((h, i) => {
      const [x, z] = monthAt(i);
      const inner = -Math.sign(x);
      for (let face = 0; face < 2; face++) for (let c = 0; c < COLS; c++) for (let row = 0; row < ROWS; row++) {
        const y = 0.35 + row * 0.5, off = (c - (COLS - 1) / 2) * 0.38;
        const show = y + 0.25 < h ? 1 : 0;
        if (face === 0) { m.makeScale(0.22 * show, 0.27 * show, 0.02); m.setPosition(x + off, y, z + 0.86); }
        else { m.makeScale(0.02, 0.27 * show, 0.22 * show); m.setPosition(x + inner * 0.86, y, z + off); }
        ref.current!.setMatrixAt(k, m);
        ref.current!.setColorAt(k, color.copy(lit[k] < (i === hi ? 0.85 : 0.5) ? (i === hi ? onHi : on) : dim));
        k++;
      }
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
  }, [heights, hi, lit, scene]);
  return <instancedMesh ref={ref} args={[undefined, undefined, total]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial /></instancedMesh>;
}

const cityPin = (f: number, stage: StageSpec) => { const [x, z] = monthAt(stage.data.hi as number); return { at: [x, TALL + 0.35, z] as Vec, cam: cityCamera(f, stage) }; };

/** HTML label stuck to a point of the 3D world. */
function Pin({ stage, scene, f, offset }: { stage: StageSpec; scene: Scene; f: number; offset: Offset }) {
  const find = PINS[stage.kind];
  if (!find || !stage.label) return null;
  const { at, cam } = find(f, stage);
  const { left, top } = project(at, cam, offset);
  const p = spring({ frame: f - (stage.labelAt ?? 5) * BEAT, fps: 30, config: { damping: 11, stiffness: 130 } });
  return (
    <div style={{ position: 'absolute', left, top, transform: `translate(-50%, -100%) scale(${p})`, transformOrigin: 'bottom center', background: scene.fg, color: scene.bg, borderRadius: 22, padding: '14px 28px', fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 46, whiteSpace: 'nowrap' }}>
      {stage.label}
      <i style={{ position: 'absolute', left: '50%', bottom: -14, marginLeft: -16, borderLeft: '16px solid transparent', borderRight: '16px solid transparent', borderTop: `16px solid ${scene.fg}` }} />
    </div>
  );
}

// ---------- archetype ----------

const FINISH: Record<string, { color: string; roughness: number }> = {
  silver: { color: '#B3C3E1', roughness: 0.22 }, gold: { color: '#F1A94A', roughness: 0.2 },
  lightgold: { color: '#FFDE94', roughness: 0.3 }, onyx: { color: '#272B41', roughness: 0.35 },
};
function Medal({ design }: { design: Design }) {
  const model = useMemo(() => {
    const group = medal(design);
    const made = new Map<string, THREE.Material>();
    group.traverse((mesh) => {
      if (!(mesh instanceof THREE.Mesh)) return;
      const name = (mesh.material as THREE.Material).name;
      if (!made.has(name)) {
        const metal = FINISH[name];
        made.set(name, metal ? new THREE.MeshStandardMaterial({ ...metal, metalness: 0.85, emissive: metal.color, emissiveIntensity: 0.08 })
          : new THREE.MeshPhysicalMaterial({ color: design.color, metalness: 0.35, roughness: 0.15, clearcoat: 1, emissive: design.color, emissiveIntensity: name === 'gem' ? 0.5 : 0.12 }));
      }
      mesh.material = made.get(name)!;
    });
    return group;
  }, [design]);
  return <primitive object={model} />;
}

function Reveal({ stage, scene, f }: { stage: StageSpec; scene: Scene; f: number }) {
  const tools = (stage.data.tools as ToolId[]) ?? [];
  const [hush, hit] = scene.break ?? [4, 6];
  const t = f - hit * BEAT; // frames since the crystal broke
  const broken = t >= 0;
  const pulse = pulseAt(f);
  const gather = ramp(f, 0, hush * BEAT, Easing.in(Easing.cubic));
  const squeeze = ramp(f, hush * BEAT, hit * BEAT, Easing.in(Easing.quad));
  const enter = spring({ frame: f + 6, fps: 30, config: { damping: 14, stiffness: 70 } });
  const after = spring({ frame: t, fps: 30, config: { damping: 11, stiffness: 70 } });
  const tremble = squeeze * 0.05;
  const Y = 1.6;

  const shards = useMemo(() => {
    const r = rng(77);
    // 20 big facets, each cut in 4 coplanar shards: whole it reads as a gem, broken it has enough pieces.
    const src = new THREE.IcosahedronGeometry(1.6, 0).getAttribute('position');
    const cuts = Array.from({ length: src.count / 3 }, (_, i) => {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(src, i * 3 + k));
      const ab = a.clone().lerp(b, 0.5), bc = b.clone().lerp(c, 0.5), ca = c.clone().lerp(a, 0.5);
      return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]];
    }).flat();
    return cuts.map((v, i) => {
      const c = v[0].clone().add(v[1]).add(v[2]).divideScalar(3);
      const tip = c.clone().multiplyScalar(0.72);
      const pts = [v[0], v[1], v[2], v[1], v[0], tip, v[2], v[1], tip, v[0], v[2], tip].map((p) => p.clone().sub(c));
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      geo.computeVertexNormals();
      const facet = Math.floor(i / 4);
      return { geo, tone: (facet * 7) % 5, c, dir: c.clone().normalize(), far: 2.6 + r() * 4.6, spin: [r() * 4 - 2, r() * 4 - 2, r() * 4 - 2] as Vec };
    });
  }, []);

  return (
    <>
      <Rig pos={[Math.sin(f / 60) * 0.4, 0.2, 9]} look={[0, 0, 0]} />
      <Studio intensity={0.5} />
      <Key scene={scene} pulse={broken ? pulse : 0} />
      <Streaks color={scene.fg} travel={broken ? 20 + t * 0.12 + 16 * (1 - Math.exp(-t / 10)) : f * 0.04} speed={broken ? 0.06 + 1.6 * Math.exp(-t / 10) : 0.04} count={260} seed={11} />
      <Glow color={scene.accent} position={[0, Y, -2.5]} size={broken ? 11 + 10 * Math.exp(-t / 9) : lerp(6, 3, squeeze)} opacity={broken ? 0.42 + 0.58 * Math.exp(-t / 9) + pulse * 0.08 : 0.18 + gather * 0.45} />

      {/* The crystal, whole and then in pieces: same shards, so the break is continuous. */}
      <group position={[Math.sin(f * 2.1) * tremble, Y + Math.cos(f * 2.7) * tremble, 0]} rotation={[f / 90, f / 60 + gather * 2.5, 0]} scale={broken ? 1 : enter * lerp(0.86 + gather * 0.14, 0.62, squeeze)}>
        {shards.map((s, i) => {
          const d = broken ? s.far * (1 - Math.exp(-t / 9)) + t * 0.012 : 0;
          const turn = broken ? 1 - Math.exp(-t / 22) + t * 0.006 : 0;
          return (
            <mesh key={i} geometry={s.geo} position={[s.c.x + s.dir.x * d, s.c.y + s.dir.y * d, s.c.z + s.dir.z * d]} rotation={[s.spin[0] * turn, s.spin[1] * turn, s.spin[2] * turn]} scale={broken ? lerp(0.62, 0.8, Math.min(1, t / 20)) : 1 - squeeze * 0.1}>
              <meshPhysicalMaterial color={s.tone === 0 ? scene.palette[1] ?? scene.accent : mix(scene.accent, scene.bg, s.tone * 0.13)} metalness={0.55} roughness={0.12} clearcoat={1} flatShading side={THREE.DoubleSide} emissive={scene.accent} emissiveIntensity={broken ? 0.1 : 0.04 + gather * 0.12 + squeeze * 0.5} />
            </mesh>
          );
        })}
      </group>

      {/* What was inside: the class medal, the same one that is printed on the summary card. */}
      {broken ? (
        <group position={[0, Y, 0.4]} scale={0.98 * after * (1 + pulse * 0.03)} rotation={[0.14 + 0.08 * Math.sin(t / 36), -0.4 * Math.cos(t / 36) - 5 * Math.exp(-t / 9), 0]}>
          <Medal design={stage.data.avatar as Design} />
        </group>
      ) : null}

      {/* Tools fall into the crystal, then come back in orbit. */}
      {tools.map((id, i) => {
        const base = (i / tools.length) * Math.PI * 2;
        const a = base + (broken ? f / 42 : f / 26 + gather * 3);
        const r = broken ? 1.95 * after : lerp(2.2, 0.2, gather);
        const s = broken ? 0.55 * after : enter * lerp(0.8, 0.05, ramp(f, hush * BEAT * 0.55, hush * BEAT));
        if (s < 0.01) return null;
        return (
          <group key={id} position={[Math.cos(a) * r * 0.85, Y + Math.sin(a) * r * (broken ? 0.3 : 0.5), Math.sin(a) * r * (broken ? 1 : 0.5)]} rotation={[0, Math.sin(f / 30 + i) * 0.5, 0]} scale={s * 0.8}>
            <Keycap id={id} accent={scene.palette[i % scene.palette.length] ?? scene.accent} />
          </group>
        );
      })}
    </>
  );
}

const STAGES = { arrival: Arrival, avenue: City, reveal: Reveal, ...WORLDS };
const PINS: Partial<Record<StageSpec['kind'], (f: number, stage: StageSpec) => { at: Vec; cam: Camera }>> = { avenue: cityPin, ...WORLD_PINS };

/** Where each layout leaves room for the subject, as a window over the portrait picture. */
function windowOf(layout: Scene['layout'], kind: StageSpec['kind'], wide: boolean): Offset {
  if (!wide) return { x: 0, y: layout === 'cover' ? -260 : kind === 'badges' ? 70 : 0, zoom: 1 };
  const zoom = 0.85, middle = kind === 'paper' ? 820 : layout === 'cover' ? 1010 : layout === 'split' ? 930 : 640;
  return { x: FRAME.width / 2 - (layout === 'cover' ? 1410 : 470) / zoom, y: middle - 600 / zoom, zoom };
}

/** The scene's 3D. The text brings its own backing (Wrapped.tsx), so it never sits on bare 3D. */
export function Stage({ scene, stage }: { scene: Scene; stage: StageSpec }) {
  const { width, height } = useVideoConfig();
  const wide = width > height;
  const f = useCurrentFrame();
  const Comp = STAGES[stage.kind];
  const offset = windowOf(scene.layout, stage.kind, wide);
  const t = scene.break ? f - scene.break[1] * BEAT : -1;
  const shake = t >= 0 ? 26 * Math.exp(-t / 6) : 0;
  const flash = t >= 0 ? Math.exp(-t / 5) : 0;
  const header = wide ? 150 : 185;
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(90% 60% at ${wide ? '25% 50%' : '50% 34%'}, ${mix(scene.bg, scene.accent, 0.2)} 0%, ${scene.bg} 75%)` }} />
      <div style={{ position: 'absolute', inset: 0, transform: shake > 0.3 ? `translate(${Math.sin(t * 2.3) * shake}px, ${Math.cos(t * 3.1) * shake}px)` : undefined }}>
        <ThreeCanvas width={width} height={height} camera={{ fov: FOV, near: 0.1, far: 200, position: [0, 0, 9] }} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }} style={{ position: 'absolute', inset: 0 }}>
          <Window offset={offset} />
          <Comp stage={stage} scene={scene} f={f} />
        </ThreeCanvas>
        <Pin stage={stage} scene={scene} f={f} offset={offset} />
      </div>
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(to bottom, ${scene.bg} ${header}px, ${scene.bg}00 ${header + 130}px)` }} />
      {flash > 0.01 ? <div style={{ position: 'absolute', inset: 0, background: scene.fg, opacity: flash }} /> : null}
    </>
  );
}
