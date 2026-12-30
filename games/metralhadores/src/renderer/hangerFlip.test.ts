import { describe, expect, it } from 'vitest';
import { FLOOR_Y, HANGER_Y } from '../engine/constants';
import { hangerFlip } from './hangerFlip';

describe('hangerFlip', () => {
  it('hangs upside down, turns over mid-drop and lands upright', () => {
    expect(hangerFlip({ b: 0, y: HANGER_Y })).toBe(-1);
    expect(hangerFlip({ b: 1, y: HANGER_Y })).toBeCloseTo(-1);
    const mid = hangerFlip({ b: 1, y: (HANGER_Y + FLOOR_Y) / 2 });
    expect(mid).toBeGreaterThan(-1);
    expect(mid).toBeLessThan(1);
    expect(hangerFlip({ b: 1, y: FLOOR_Y - 20 })).toBeCloseTo(1);
    expect(hangerFlip({ b: 1, y: FLOOR_Y })).toBeCloseTo(1);
  });
});
