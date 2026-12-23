// The case and its insert share one coordinate system. The centre of the
// coloured dial is z = 0, with the camera looking down the positive Z axis.
import * as T from 'three';
import { classIcon } from './ClassIcon';
import type { Block } from './types';

export type Design = NonNullable<Extract<Block, { t: 'card' }>['avatar']>;
const metal = (name: string) => new T.MeshBasicMaterial({ name });
const silver = metal('silver'), gold = metal('gold'), black = metal('onyx');
const enamel = metal('enamel'), sapphire = metal('gem');

function contour(style: Design['badge']) {
  const shape = new T.Shape();
  if (style === 'round') shape.absarc(0, 0, 1, 0, Math.PI * 2, false);
  else if (style === 'shield') {
    shape.moveTo(0, 1);
    for (const k of [1, -1]) {
      const half = new T.Shape();
      half.moveTo(0, 1);
      half.bezierCurveTo(.32, .84, .7, .81, .91, .8);
      half.bezierCurveTo(.92, .2, 1, -.62, 0, -1.05);
      const pts = half.getPoints(24);
      for (const p of k < 0 ? pts.reverse().slice(1) : pts.slice(1)) shape.lineTo(k*p.x, p.y);
    }
  } else {
    const n = style === 'star' ? 16 : 6;
    const pts = Array.from({ length:n }, (_, i) => {
      const a = i * 2 * Math.PI / n;
      const r = n === 16 && i % 2 ? .86 : 1;
      return new T.Vector2(Math.sin(a) * r, Math.cos(a) * r);
    });
    pts.forEach((p, i) => {
      const enter = p.clone().lerp(pts[(i+n-1)%n], .12);
      const leave = p.clone().lerp(pts[(i+1)%n], .12);
      if (!i) shape.moveTo(enter.x, enter.y);
      else shape.lineTo(enter.x, enter.y);
      shape.quadraticCurveTo(p.x, p.y, leave.x, leave.y);
    });
    shape.closePath();
  }
  return shape;
}

export function medal(design: Design) {
  const assembly = new T.Group();
  const shape = contour(design.badge);
  function layer(outline: T.Shape, radius: number, base: number, top: number, bevel: number, material: T.Material) {
    const geo = new T.ExtrudeGeometry(outline, {
      depth: top - base, bevelSize: bevel / radius, bevelThickness: bevel,
      bevelSegments: 5, curveSegments: 32, bevelEnabled: true,
    });
    const mesh = new T.Mesh(geo, material);
    mesh.position.z = base;
    mesh.scale.set(radius, radius, 1);
    assembly.add(mesh);
    return mesh;
  }
  // Rounded steel shoulders, recessed dark waist and a narrow gold fillet.
  layer(shape, 1.28, -.32, -.28, .048, silver);
  layer(shape, 1.28, -.27, -.16, .023, black);
  layer(shape, 1.27, -.15, -.093, .075, silver);
  layer(shape, 1.19, -.06, -.042, .035, black);
  layer(shape, 1.145, -.04, -.03, .027, gold);
  layer(shape, 1.10, -.022, -.018, .018, enamel);
  const points = shape.getSpacedPoints(96);
  // The fluting follows the real perimeter even on the non-circular cases.
  const tooth = new T.BoxGeometry(.019,.023,.105);
  for (const p of points.slice(0, -1)) {
    const m = new T.Mesh(tooth, silver);
    m.position.set(p.x * 1.31, p.y * 1.31, -.214);
    assembly.add(m);
  }
  const icon = classIcon(design.kind);
  icon.position.set(0, .125, .012);
  icon.scale.setScalar(design.badge === 'star' ? .77 : .82);
  assembly.add(icon);

  // The client's drawing is inlaid into the bottom of the case.
  const pos = design.badge === 'round' ? -.995 : -.95;
  const disc = contour('round');
  for (const m of [
    layer(disc, .293, -.08, .035, .034, black),
    layer(disc, .262, .035, .084, .029, gold),
    layer(disc, .224, .092, .11, .012, black),
  ]) m.position.y = pos;
  const inlay = metal('lightgold');
  const tile = new T.BoxGeometry(.044,.044,.013);
  design.emblem.forEach((row,y) => [...row].forEach((ch,x) => {
    if (ch !== '#') return;
    const cell = new T.Mesh(tile, inlay);
    cell.position.set((x-3)*.046, pos+(3-y)*.046, .127);
    assembly.add(cell);
  }));
  for (const side of [-1, 1]) {
    const jewel = new T.Mesh(new T.OctahedronGeometry(.081), sapphire);
    jewel.position.set(side * (design.badge === 'round' || design.badge === 'star' ? 1.187 : 1.04), 0, .012);
    jewel.scale.y = 1.58;
    assembly.add(jewel);
  }
  assembly.updateMatrixWorld(true);
  return assembly;
}
