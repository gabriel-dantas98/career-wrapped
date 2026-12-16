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

// Map each face's outward-wound triangle into its own cell of a single atlas.
export function gem(accent: string, secondary: string) {
  const geometry = new THREE.IcosahedronGeometry(1.66, 0);
  const { ctx, texture } = surface(1280, 1024);
  const numbers = [12, 4, 17, 8, 11, 2, 19, 6, 14, 3, 9, 18, 7, 13, 1, 16, 5, 20, 10, 15];
  const uv = geometry.getAttribute('uv');
  const triangle = [[128, 16], [4, 231], [252, 231]];
  for (let i = 0; i < 20; i++) {
    const x = (i % 5) * 256, y = Math.floor(i / 5) * 256;
    ctx.save();
    ctx.translate(x, y);
    const color = new THREE.Color(i % 3 ? accent : secondary);
    const gradient = ctx.createLinearGradient(40, 0, 180, 224);
    gradient.addColorStop(0, color.clone().lerp(new THREE.Color('#ffffff'), 0.42).getStyle());
    gradient.addColorStop(0.38, color.getStyle());
    gradient.addColorStop(1, color.clone().multiplyScalar(0.13).getStyle());
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    ctx.beginPath();
    triangle.forEach(([u, v], j) => {
      uv.setXY(i * 3 + j, (x + u) / 1280, 1 - (y + v) / 1024);
      ctx.lineTo(u, v);
    });
    ctx.closePath();
    ctx.strokeStyle = '#fff2cc';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = '#100d2f';
    ctx.beginPath();
    ctx.moveTo(128, 43); ctx.lineTo(29, 217); ctx.lineTo(227, 217); ctx.closePath();
    ctx.globalAlpha = 0.65;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fffbeb';
    ctx.font = 'bold 72px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(numbers[i]), 128, 187);
    ctx.restore();
  }
  return { geometry, texture };
}
