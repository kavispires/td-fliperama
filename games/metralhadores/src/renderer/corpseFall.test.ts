import { describe, expect, it } from 'vitest';
import { CORPSE_GRAVITY, fallenY } from './corpseFall';

describe('falling remains', () => {
  it('drops from where a flier died, lands on the floor, bounces once and settles', () => {
    const from = 100;
    const floor = 244;
    const land = Math.sqrt((2 * (floor - from)) / CORPSE_GRAVITY);
    expect(fallenY(from, floor, 0)).toBe(from);
    expect(fallenY(from, floor, land / 2)).toBeGreaterThan(from);
    expect(fallenY(from, floor, land / 2)).toBeLessThan(floor);
    expect(fallenY(from, floor, land + 0.05)).toBeLessThan(floor);
    expect(fallenY(from, floor, land + 1)).toBe(floor);
  });

  it('leaves ground mutants (already at the floor) where they lie', () => {
    expect(fallenY(250, 244, 0)).toBe(244);
  });
});
