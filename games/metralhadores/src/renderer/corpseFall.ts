/** Remains of a mutant killed in the air drop to the floor with this pull (px/s²), then bounce once. */
export const CORPSE_GRAVITY = 1500;
export const CORPSE_BOUNCE = 0.25;

/**
 * Where remains are `t` seconds after the burst: falling from where the mutant died (`from`) to the `floor`,
 * then one small bounce. Remains already at (or below) the floor just lie there.
 */
export function fallenY(from: number, floor: number, t: number): number {
  const drop = floor - from;
  if (drop <= 0) return floor;
  const fall = Math.sqrt((2 * drop) / CORPSE_GRAVITY);
  if (t < fall) return from + 0.5 * CORPSE_GRAVITY * t * t;
  const up = CORPSE_GRAVITY * fall * CORPSE_BOUNCE;
  const b = t - fall;
  return Math.min(floor, floor - (up * b - 0.5 * CORPSE_GRAVITY * b * b));
}
