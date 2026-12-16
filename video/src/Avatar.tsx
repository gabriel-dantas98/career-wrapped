import { useLayoutEffect, useMemo, useRef } from 'react';
import type { Design } from './medal';
import { renderer } from './medal-render';

// Supersampling keeps the engraved lines smooth in the small card and PNG.
export function Avatar({ design, frame, size = 240 }: { design: Design; frame: number; size?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const surface = useMemo(() => {
    const buffer = document.createElement('canvas');
    buffer.width = buffer.height = size * 2;
    return { buffer, draw: renderer(design, buffer.width) };
  }, [design, size]);
  useLayoutEffect(() => {
    const ctx = canvas.current!.getContext('2d')!;
    surface.buffer.getContext('2d')!.putImageData(surface.draw(frame), 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(surface.buffer, 0, 0, size, size);
  }, [surface, frame, size]);
  return <canvas ref={canvas} aria-hidden="true" width={size} height={size}
    style={{ display: 'block', width: '100%', height: 'auto' }}/>;
}

export function downloadBadge(design: Design) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  canvas.getContext('2d')!.putImageData(renderer(design, canvas.width)(94), 0, 0);
  canvas.toBlob(blob => {
    if (!blob) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'career-wrapped-badge.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
}
