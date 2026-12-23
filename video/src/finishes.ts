// Artwork printed on the surface of the meshes. Generated locally at render
// time, so shading, foreshortening and occlusion follow the camera.
import * as THREE from 'three';

function surface(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { ctx: canvas.getContext('2d')!, texture };
}

export function passPrint(host: boolean, accent: string) {
  const { ctx, texture } = surface(320, 440);
  const ink = '#121329';
  const base = host ? '#ffcf60' : '#f4f5ff';
  const color = host ? '#ff704d' : accent;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 320, 440);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 320, 66);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 66, 320, 178);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(0, 66, 320, 178);
  ctx.translate(160, 155);
  for (let i = 0; i < 18; i++) {
    ctx.rotate(Math.PI / 9);
    ctx.fillStyle = i % 2 ? base : ink;
    ctx.fillRect(24, -7, 110, 14);
  }
  ctx.restore();
  ctx.fillStyle = ink;
  ctx.font = '900 55px sans-serif';
  ctx.fillText(host ? 'PALCO' : 'PASSE', 14, 305, 236);
  ctx.setLineDash([9, 7]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = ink;
  ctx.beginPath();
  ctx.moveTo(0, 329);
  ctx.lineTo(320, 329);
  ctx.stroke();
  for (let x = 17; x < 300; x += 7) ctx.fillRect(x, 348, (x * 7) % 5 + 1, 49);
  return texture;
}
