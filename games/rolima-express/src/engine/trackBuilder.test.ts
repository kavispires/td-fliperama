import { describe, expect, it } from 'vitest';
import { GRAVITY, JUMP_VELOCITY } from './constants';
import {
  createBuilder,
  flat,
  gap,
  groundSlopeAt,
  groundYAt,
  hill,
  jumpLandTime,
  jumpOffset,
  ramp,
  segmentAt,
} from './trackBuilder';

function sampleTrack() {
  const b = createBuilder(null, 150);
  b.y = 250;
  flat(b, 100);
  ramp(b, 100, -40);
  hill(b, 200, 40, 20);
  gap(b, 60, 10);
  flat(b, 100);
  return b.track;
}

describe('ground sampling', () => {
  it('finds segments by x and reads flat, ramp and hill heights', () => {
    const track = sampleTrack();
    expect(segmentAt(track.segments, 50)?.kind).toBe('flat');
    expect(segmentAt(track.segments, 150)?.kind).toBe('ramp');
    expect(segmentAt(track.segments, 999)).toBeNull();
    expect(groundYAt(track, 50)).toBe(250);
    expect(groundYAt(track, 150)).toBeCloseTo(230);
    expect(groundYAt(track, 200)).toBeCloseTo(210);
    // Hill midpoint: halfway eased height minus the full bump.
    expect(groundYAt(track, 300)).toBeCloseTo(230 - 20);
    expect(groundYAt(track, 399.999)).toBeCloseTo(250, 2);
  });

  it('returns null over gaps and the landing height after them', () => {
    const track = sampleTrack();
    expect(groundYAt(track, 430)).toBeNull();
    expect(groundYAt(track, 470)).toBe(260);
  });

  it('measures slope (y down: climbing is negative)', () => {
    const track = sampleTrack();
    expect(groundSlopeAt(track, 50)).toBe(0);
    expect(groundSlopeAt(track, 150)).toBeCloseTo(-0.4);
  });

  it('predicts the full-jump arc', () => {
    const apex = -JUMP_VELOCITY / GRAVITY;
    expect(jumpOffset(apex)).toBeCloseTo(-(JUMP_VELOCITY ** 2) / (2 * GRAVITY));
    expect(jumpLandTime(0)).toBeCloseTo(2 * apex);
    expect(jumpOffset(jumpLandTime(30))).toBeCloseTo(30);
  });
});
