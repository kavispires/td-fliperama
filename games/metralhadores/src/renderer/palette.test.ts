import { describe, expect, it } from 'vitest';
import { dominantColors } from './palette';

function pixels(...runs: [number, [number, number, number, number]][]): Uint8ClampedArray {
  return new Uint8ClampedArray(runs.flatMap(([n, rgba]) => Array.from({ length: n }, () => rgba).flat()));
}

describe('dominantColors', () => {
  it('returns the body colors, most common first', () => {
    const data = pixels([10, [200, 40, 40, 255]], [30, [40, 160, 60, 255]]);
    expect(dominantColors(data)).toEqual(['#28a03c', '#c82828']);
  });

  it('skips transparent pixels and the dark outline', () => {
    const data = pixels([50, [0, 0, 0, 0]], [50, [17, 24, 39, 255]], [5, [250, 200, 20, 255]]);
    expect(dominantColors(data)).toEqual(['#fac814']);
  });

  it('caps the palette size', () => {
    const data = pixels([4, [255, 0, 0, 255]], [3, [0, 255, 0, 255]], [2, [0, 0, 255, 255]]);
    expect(dominantColors(data, 2)).toHaveLength(2);
  });
});
