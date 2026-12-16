import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { spring, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Scene } from './types';

const ink = '#171935', enamel = '#fff1d9', cobalt = '#5445e8', mango = '#ffa52f';
const led = '#7bffda';
type Point = [number, number, number];

function Shell({ size: [w, h, d], pos, color, r, glow = 0 }: {
  size: Point; pos: Point; color: string; r: number; glow?: number;
}) {
  const geo = useMemo(() => new RoundedBoxGeometry(w, h, d, 3, r), [w, h, d, r]);
  return <mesh geometry={geo} position={pos}>
    <meshStandardMaterial color={color} roughness={0.28} metalness={0.08} emissive={color} emissiveIntensity={glow} />
  </mesh>;
}

// A schematic diff, never the user's source code. The phosphor stripes and
// curved glass are part of the monitor and follow its movement.
function MonitorGlass() {
  const glass = useMemo(() => new RoundedBoxGeometry(2.55, 1.81, 0.36, 4, 0.18), []);
  const screen = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 368;
    const c = canvas.getContext('2d')!;
    const gradient = c.createLinearGradient(0, 0, 320, 368);
    gradient.addColorStop(0, '#435879');
    gradient.addColorStop(0.45, '#162643');
    gradient.addColorStop(1, '#08162a');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 512, 368);
    const stroke = (x: number, y: number, w: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x, y, w, 13, 6);
      c.fill();
    };
    const coral = '#ff7f84', white = '#d5e4ff';
    stroke(60, 60, 82, '#ada2ff');
    stroke(158, 60, 160, white);
    [coral, led, led].forEach((color, i) => {
      const y = 120 + i * 52;
      c.fillStyle = i ? '#1c524f' : '#552a46';
      c.fillRect(34, y - 16, 442, 46);
      stroke(59, y, 32, color);
      if (i > 0) {
        c.fillStyle = color;
        c.fillRect(69, y - 10, 12, 33);
      }
      stroke(120, y, [119, 78, 151][i], color);
      stroke([255, 214, 287][i], y, [64, 100, 48][i], white);
    });
    stroke(60, 288, 58, '#ada2ff');
    stroke(134, 288, 95, white);
    c.fillStyle = '#02072230';
    for (let y = 0; y < 368; y += 6) c.fillRect(0, y, 512, 2);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, []);
  useEffect(() => () => screen.dispose(), [screen]);
  return <mesh position={[0, 0.22, 1.04]} geometry={glass}><meshBasicMaterial map={screen} /></mesh>;
}

function Keyboard() {
  const keys = useRef<THREE.InstancedMesh>(null);
  const cap = useMemo(() => new RoundedBoxGeometry(0.231, 0.15, 0.2, 1, 0.035), []);
  useLayoutEffect(() => {
    const mesh = keys.current!;
    for (let i = 0; i < mesh.count; i++) {
      const col = i % 10, row = Math.floor(i / 10);
      mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation((col - 4.5) * 0.26, 0.13, (row - 1) * 0.233));
      mesh.setColorAt(i, new THREE.Color(i === 19 ? mango : col === 0 || col === 9 ? cobalt : enamel));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);
  return <group position={[0, -1.43, 1.61]} rotation={[0.32, 0, 0]}>
    <Shell pos={[0, 0, 0]} size={[2.87, 0.19, 0.88]} color={ink} r={0.08} />
    <instancedMesh ref={keys} args={[cap, undefined, 30]}><meshStandardMaterial roughness={0.43} /></instancedMesh>
  </group>;
}

function Computer({ done }: { done: number }) {
  return <group position={[-1.89, -0.02, -0.58]} rotation={[0.04, 0.29, 0]}>
    <Shell pos={[0, -1.44, 0]} size={[2.76, 0.32, 1.68]} color={ink} r={0.12} />
    <Shell pos={[0, 0, -0.35]} size={[3.18, 2.8, 1.77]} color={cobalt} r={0.32} />
    {[0, 1, 2, 3].map(i => (
      <Shell key={i} pos={[-1.58, 0.3, -0.54 + 0.18 * i]} size={[0.05, 1.05, 0.086]} r={0.02} color={ink} />
    ))}
    <Shell pos={[0, 0, 0.56]} size={[3.3, 2.93, 0.94]} color={enamel} r={0.28} />
    <Shell pos={[0, 0.22, 0.95]} size={[2.81, 2.1, 0.39]} color={ink} r={0.19} />
    <MonitorGlass />
    <Shell pos={[0.64, -1.08, 1.03]} size={[1.26, 0.105, 0.075]} color={ink} r={0.04} />
    <Shell pos={[-1.02, -1.08, 1.03]} size={[0.45, 0.19, 0.1]} color={mango} r={0.05} />
    <Shell pos={[-0.62, -1.08, 1.03]} size={[0.11, 0.11, 0.07]} color={led} r={0.03} glow={done} />
    <group position={[0.72, 0.15, 1.27]} scale={done} rotation={[0, 0, (1 - done) * 0.4]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.42, 0.46, 0.11, 36]} /><meshBasicMaterial color="#50ef96" />
      </mesh>
      <group position={[-0.14, -0.048, 0.07]} rotation={[0, 0, -0.77]}>
        <Shell pos={[0, 0, 0]} size={[0.29, 0.11, 0.06]} color={ink} r={0.03} />
      </group>
      <group position={[0.09, 0.032, 0.07]} rotation={[0, 0, 0.86]}>
        <Shell pos={[0, 0, 0]} size={[0.5, 0.11, 0.06]} color={ink} r={0.03} />
      </group>
    </group>
    <Keyboard />
  </group>;
}

function Reviewer({ t, done, reach }: { t: number; done: number; reach: number }) {
  const blink = Math.max(0.09, Math.min(1, Math.abs((t + 26) % 68 - 3) / 3));
  const breath = Math.sin(t / 13);
  const glance = 0.11 * (done - 1);
  const grin = useMemo(() => new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.16, 0.01, 0), new THREE.Vector3(0, -0.075, 0), new THREE.Vector3(0.16, 0.01, 0),
  ]), []);
  return <group position={[2.01, 0, -0.15]} rotation={[0, -0.24, 0]}>
    {[-1, 1].map(side => (
      <group key={side} position={[side * 0.41, -1.36, 0.08]} rotation={[0, side * 0.13, 0]}>
        <Shell size={[0.71, 0.41, 1]} pos={[0, 0, 0]} r={0.18} color={ink} />
        <Shell size={[0.73, 0.29, 1.04]} pos={[0, 0.105, 0]} r={0.14} color={cobalt} />
      </group>
    ))}
    <Shell size={[1.51, 1.2, 1.09]} pos={[0, -0.63, 0]} r={0.34} color={enamel} />
    <Shell size={[0.99, 0.47, 0.13]} pos={[0, -0.65, 0.545]} r={0.065} color={cobalt} />
    {[0, 1, 2].map(i => (
      <Shell key={i} size={[0.09, 0.2, 0.05]} pos={[-0.31 + i * 0.15, -0.65, 0.61]} r={0.02} color={ink} />
    ))}
    <mesh position={[0.27, -0.65, 0.61]}><sphereGeometry args={[0.12, 16, 10]} /><meshBasicMaterial color={done > 0.5 ? led : mango} /></mesh>
    <group position={[0.85, -0.65, 0]} rotation={[0, 0, 0.27 + 0.06 * breath]}>
      <Shell size={[0.48, 0.84, 0.59]} pos={[0, 0, 0]} r={0.22} color={mango} />
      <Shell size={[0.52, 0.42, 0.68]} pos={[0, -0.38, 0.05]} r={0.19} color={ink} />
    </group>
    <group position={[-0.68, -0.49, 0.09]} rotation={[0, 0, 0.95 - reach * 1.42 + 0.075 * breath]}>
      <Shell size={[0.94, 0.4, 0.5]} pos={[-0.39, 0, 0]} r={0.19} color={mango} />
      <Shell size={[0.5, 0.59, 0.65]} pos={[-0.92, 0, 0]} r={0.21} color={ink} />
      <Shell size={[0.54, 0.21, 0.29]} pos={[-1.23, 0.145, 0.02]} r={0.1} color={ink} />
    </group>
    <group position={[0, 0.67 + 0.045 * breath, 0]} rotation={[0.06 * breath, 0.35 * done - 0.22, 0.13 - 0.22 * done]}>
      <Shell size={[2.38, 1.57, 1.52]} pos={[0, 0, 0]} r={0.43} color={mango} />
      <Shell size={[2.09, 1.28, 0.69]} pos={[0, 0, 0.52]} r={0.34} color={ink} />
      {[-1, 1].map(side => (
        <group key={side}>
          <group position={[1.17 * side, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <mesh><cylinderGeometry args={[0.39, 0.39, 0.28, 32]} /><meshStandardMaterial color={cobalt} /></mesh>
            <mesh position={[0, -side * 0.14, 0]}><cylinderGeometry args={[0.22, 0.22, 0.06, 32]} /><meshStandardMaterial color={enamel} /></mesh>
          </group>
          <mesh position={[0.42 * side + glance, 0.075, 0.87]} scale={[0.14, 0.25 * blink, 0.062]}>
            <sphereGeometry args={[1, 20, 12]} /><meshBasicMaterial color={led} />
          </mesh>
        </group>
      ))}
      <mesh position={[glance, -0.16, 0.88]}><tubeGeometry args={[grin, 12, 0.034, 6, false]} /><meshBasicMaterial color={led} /></mesh>
      <group position={[0.53, 0.68, 0]} rotation={[0, 0, -0.33 + 0.09 * breath]}>
        <mesh position={[0, 0.27, 0]}><cylinderGeometry args={[0.046, 0.068, 0.59, 12]} /><meshStandardMaterial color={ink} /></mesh>
        <mesh position={[0, 0.56, 0]}><sphereGeometry args={[0.16, 18, 12]} /><meshStandardMaterial color={cobalt} /></mesh>
      </group>
    </group>
  </group>;
}

export function ReviewDesk({ scene, at }: { scene: Scene; at: number }) {
  const t = useCurrentFrame() - at * 15;
  const { fps } = useVideoConfig();
  const enter = (delay: number) => spring({ frame: t - delay, fps, config: { damping: 14, stiffness: 112 } });
  const rise = enter(0);
  const done = enter(38);
  return <>
    <hemisphereLight args={['#fffaff', '#b1b0ec', 1.65]} />
    <directionalLight position={[4, 7, 5]} intensity={2.05} />
    <pointLight position={[-3, 3, 4]} intensity={22} color="#e5f5ff" />
    <pointLight position={[2, 3, -3]} intensity={45} color={scene.accent} />
    <group position={[0, (rise - 1) * 3.6, 0]} rotation={[0.06, 0.045 * Math.sin(t / 41), 0]} scale={rise}>
      <Shell size={[8.26, 0.32, 3.94]} pos={[0, -1.74, -0.34]} r={0.16} color={ink} />
      <Shell size={[8.18, 0.11, 3.89]} pos={[0, -1.59, -0.34]} r={0.055} color={cobalt} />
      <Computer done={done} />
      <Reviewer t={t} done={done} reach={enter(17)} />
    </group>
  </>;
}
