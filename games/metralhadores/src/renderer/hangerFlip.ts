import { FLOOR_Y, HANGER_Y } from '../engine/constants';

/** Share of the drop spent turning over, so it lands already upright. */
const FLIP_SHARE = 0.8;

/**
 * Vertical scale for a ceiling hanger: upside down (-1) while it clings on, turning over as it drops and
 * upright (1) once near the floor. A vertical flip, not a rotation, so it keeps facing the same way.
 */
export function hangerFlip(e: { b: number; y: number }): number {
  if (e.b === 0) return -1;
  const progress = Math.min(1, Math.max(0, (e.y - HANGER_Y) / ((FLOOR_Y - HANGER_Y) * FLIP_SHARE)));
  const eased = 1 - (1 - progress) ** 2;
  return -Math.cos(Math.PI * eased);
}
