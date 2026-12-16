import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { renderer } from '../video/src/medal-render';
import type { Design } from '../video/src/medal';
import { recording } from '../examples/recording.mjs';

const kinds: Design['kind'][] = ['moon', 'lyre', 'shield', 'compass', 'prism', 'quill'];
const frames: Design['badge'][] = ['round', 'hex', 'shield', 'star'];
const moon: Design = recording.scenes.at(-1).blocks[0].avatar;

describe('3D class insignia without a GPU', () => {
  beforeAll(() => {
    vi.stubGlobal('ImageData', class {
      data: Uint8ClampedArray;
      constructor(width: number, height: number) {
        this.data = new Uint8ClampedArray(width * height * 4);
      }
    });
  });
  afterAll(() => vi.unstubAllGlobals());

  it('renders a distinct solid with transparent margins for each object and case', () => {
    const seen = new Set<string>();
    for (const kind of kinds) for (const badge of frames) {
      const { data } = renderer({ ...moon, badge, kind }, 96)(94);
      seen.add(createHash('sha256').update(data).digest('hex'));
      const alpha = data.filter((_, i) => i % 4 === 3);
      expect(alpha.filter(a => a === 255).length).toBeGreaterThan(3000);
      expect(alpha.some((a,i) => a && (i < 96 || i >= 95*96 || i%96 === 0 || i%96 === 95))).toBe(false);
    }
    expect(seen.size).toBe(24);
  }, 30000);

  it('moves deterministically, with an inlay that changes when the client changes the drawing', () => {
    const draw = renderer(moon, 192);
    const still = Buffer.from(draw(94).data);
    expect(still.equals(Buffer.from(draw(35).data))).toBe(false);
    expect(still.equals(Buffer.from(draw(94).data))).toBe(true);
    const other = renderer({ ...moon, emblem: Array(7).fill('#..#..#') }, 192)(94).data;
    const diff = still.filter((b,i) => b !== other[i]).length;
    expect(diff).toBeGreaterThan(50);
    expect(diff).toBeLessThan(still.length * .05);
  });
});
