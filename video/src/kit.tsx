// Building blocks shared by the full-frame stages.
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useThree } from '@react-three/fiber';
import { Easing, interpolate } from 'remotion';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { rng } from './three';
import type { Scene } from './types';

/** Stages are framed for this portrait canvas; landscape looks at a wider window of the same picture. */
export const FRAME = { width: 1080, height: 1920 };
/** Top left corner of the window, in portrait pixels, and its magnification. */
export type Offset = { x: number; y: number; zoom: number };

export type Vec = [number, number, number];
export const FOV = 50;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix = (a: string, b: string, t: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
export const ramp = (f: number, from: number, to: number, easing = Easing.inOut(Easing.cubic)) =>
  interpolate(f, [from, to], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing });

/** Studio reflections, generated on the GPU: this is what makes metal and glass read as such. */
export function Studio({ intensity = 0.6 }: { intensity?: number }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = intensity;
    return () => { scene.environment = null; target.dispose(); pmrem.dispose(); };
  }, [gl, scene, intensity]);
  return null;
}

/** Soft additive halo. Stands in for bloom without a post-processing pass. */
export function Glow({ color, size, opacity, position = [0, 0, 0] }: { color: string; size: number; opacity: number; position?: Vec }) {
  const map = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  return <sprite position={position} scale={[size, size, 1]}><spriteMaterial map={map} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></sprite>;
}

/** Star streaks. `travel` is the distance flown so far and `speed` its rate, which sets the streak length. */
export function Streaks({ color, travel, speed, count = 420, seed = 7 }: { color: string; travel: number; speed: number; count?: number; seed?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const stars = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: count }, () => { const a = r() * Math.PI * 2, d = 2.4 + r() * 11; return [Math.cos(a) * d, Math.sin(a) * d, r() * 60, 0.5 + r()]; });
  }, [count, seed]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    stars.forEach(([x, y, z0, s], i) => {
      m.makeScale(0.018 * s, 0.018 * s, 0.03 + speed * 2.4 * s);
      m.setPosition(x, y, -50 + ((z0 + travel * s) % 60));
      ref.current!.setMatrixAt(i, m);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [stars, travel, speed]);
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color={color} transparent opacity={0.8} fog={false} /></instancedMesh>;
}

export const Key = ({ scene, pulse }: { scene: Scene; pulse: number }) => (
  <>
    <directionalLight position={[4, 7, 8]} intensity={2.2} />
    <pointLight position={[-5, 2, 3]} intensity={70 + pulse * 50} color={scene.accent} distance={30} />
    <pointLight position={[5, -2, 2]} intensity={60} color={scene.palette[1] ?? scene.accent} distance={30} />
  </>
);

/** Many copies of one shape in a single draw call. `put` places copy i on every frame. */
export function Swarm({ n, put, tint, children }: { n: number; put: (o: THREE.Object3D, i: number) => void; tint?: (i: number) => string; children: ReactNode }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color(), mesh = ref.current!;
    for (let i = 0; i < n; i++) {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
      put(o, i); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      if (tint) mesh.setColorAt(i, c.set(tint(i)));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return <instancedMesh key={n} ref={ref} args={[undefined, undefined, n]} frustumCulled={false}>{children}</instancedMesh>;
}

export type Camera = { pos: Vec; look: Vec };
/** Slides the window over the portrait picture, so the subject lands beside the text. */
export function Window({ offset }: { offset: Offset }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera & { manual?: boolean };
  const { width, height } = useThree((s) => s.size);
  useLayoutEffect(() => {
    camera.manual = true;
    camera.setViewOffset(FRAME.width, FRAME.height, offset.x, offset.y, width / offset.zoom, height / offset.zoom);
  });
  return null;
}

/** Where a 3D point lands on the frame, in pixels, for HTML labels. */
export function project(at: Vec, { pos, look }: Camera, offset: Offset) {
  const { width, height } = FRAME;
  const cam = new THREE.PerspectiveCamera(FOV, width / height, 0.1, 200);
  cam.position.set(...pos); cam.lookAt(...look); cam.updateMatrixWorld();
  const p = new THREE.Vector3(...at).project(cam);
  return { left: (((p.x + 1) / 2) * width - offset.x) * offset.zoom, top: (((1 - p.y) / 2) * height - offset.y) * offset.zoom };
}
