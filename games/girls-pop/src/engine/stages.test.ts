import { describe, expect, it } from 'vitest';
import { circleRectContact } from './collision';
import { ARENA_BOTTOM, ARENA_LEFT, ARENA_RIGHT, ARENA_TOP, GRID_COLS, GRID_ROWS, TILE } from './constants';
import { balloonRadius } from './physics';
import { tileX, tileY } from './simulation';
import { STAGES } from './stages';
import type { StageDefinition } from './types';

const px = tileX;
const py = tileY;

/** Where a block starts: moving blocks begin `phase` of the way through their ping-pong cycle. */
function startOffset(b: StageDefinition['blocks'][number]): number {
  if (!b.move) return 0;
  return b.move.span * (0.5 - 0.5 * Math.cos(2 * Math.PI * (b.move.phase ?? 0)));
}

describe.each(STAGES.map((stage) => [stage.code, stage] as const))('stage %s', (_code, stage) => {
  const blocks = stage.blocks.map((b) => ({
    x: px(b.col + (b.move?.axis === 'x' ? startOffset(b) : 0)),
    y: py(b.row + (b.move?.axis === 'y' ? startOffset(b) : 0)),
    w: b.w * TILE,
    h: b.h * TILE,
  }));

  it('keeps every block and ladder on the grid', () => {
    for (const b of stage.blocks) {
      expect(b.col).toBeGreaterThanOrEqual(0);
      expect(b.row).toBeGreaterThanOrEqual(0);
      expect(b.col + b.w).toBeLessThanOrEqual(GRID_COLS);
      expect(b.row + b.h).toBeLessThanOrEqual(GRID_ROWS);
      if (b.hiddenPickup) expect(b.type).toBe('breakable');
      if (b.respawn !== undefined) expect(b.type).toBe('breakable');
    }
    for (const l of stage.ladders ?? []) {
      expect(l.col + 2).toBeLessThanOrEqual(GRID_COLS);
      expect(l.row + l.h).toBeLessThanOrEqual(GRID_ROWS);
    }
  });

  it('keeps moving blocks on the grid and over the head of anyone on the floor', () => {
    for (const b of stage.blocks) {
      if (!b.move) continue;
      expect(b.move.span).toBeGreaterThan(0);
      expect(b.move.speed).toBeGreaterThan(0);
      const right = b.col + b.w + (b.move.axis === 'x' ? b.move.span : 0);
      const bottom = b.row + b.h + (b.move.axis === 'y' ? b.move.span : 0);
      expect(right).toBeLessThanOrEqual(GRID_COLS);
      expect(bottom).toBeLessThanOrEqual(GRID_ROWS - 4);
    }
  });

  it('drops delayed balloons in somewhere along the ceiling', () => {
    for (const b of stage.balloons.filter((balloon) => balloon.delay)) {
      expect(b.delay).toBeGreaterThan(0);
      const r = balloonRadius(b.kind, b.tier);
      expect(px(b.col) - r).toBeGreaterThanOrEqual(ARENA_LEFT);
      expect(px(b.col) + r).toBeLessThanOrEqual(ARENA_RIGHT);
    }
  });

  it('spawns balloons inside the arena and clear of blocks', () => {
    for (const b of stage.balloons) {
      if (b.delay) continue;
      const r = balloonRadius(b.kind, b.tier);
      const x = px(b.col);
      const y = py(b.row);
      expect(x - r).toBeGreaterThanOrEqual(ARENA_LEFT);
      expect(x + r).toBeLessThanOrEqual(ARENA_RIGHT);
      expect(y - r).toBeGreaterThanOrEqual(ARENA_TOP);
      expect(y + r).toBeLessThanOrEqual(ARENA_BOTTOM);
      for (const block of blocks) expect(circleRectContact(x, y, r, block)).toBeNull();
    }
  });

  it('starts the player on the floor or a platform, outside any block', () => {
    const x = px(stage.playerSpawn.col);
    const y = py(stage.playerSpawn.row);
    const onFloor = y === ARENA_BOTTOM;
    const onBlock = blocks.some((b) => b.y === y && x > b.x && x < b.x + b.w);
    expect(onFloor || onBlock).toBe(true);
    for (const b of blocks)
      expect(x > b.x - 7 && x < b.x + b.w + 7 && y > b.y && y - 28 < b.y + b.h).toBe(false);
  });

  it('roots every ladder on a surface with a platform at the top', () => {
    for (const l of stage.ladders ?? []) {
      const top = py(l.row);
      const bottom = py(l.row + l.h);
      const left = px(l.col);
      const right = left + 2 * TILE;
      const touchesTop = blocks.some((b) => b.y === top && (b.x + b.w === left || b.x === right));
      expect(touchesTop).toBe(true);
      const rooted =
        bottom === ARENA_BOTTOM || blocks.some((b) => b.y === bottom && b.x < right && b.x + b.w > left);
      expect(rooted).toBe(true);
    }
  });
});

it('has thirty stages that together cover every mechanic', () => {
  expect(STAGES).toHaveLength(30);
  expect(new Set(STAGES.map((s) => s.code)).size).toBe(30);
  const types = new Set(STAGES.flatMap((s) => s.blocks.map((b) => b.type)));
  expect([...types].sort()).toEqual(['breakable', 'ice', 'invisible', 'solid']);
  expect(STAGES.some((s) => s.ladders?.length)).toBe(true);
  expect(STAGES.some((s) => s.iceFloor)).toBe(true);
  expect(STAGES.some((s) => s.balloons.some((b) => b.kind === 'hexagon'))).toBe(true);
  expect(STAGES.some((s) => s.blocks.some((b) => b.hiddenPickup === 'dynamite'))).toBe(true);
  const blocks = STAGES.flatMap((s) => s.blocks);
  const balloons = STAGES.flatMap((s) => s.balloons);
  expect(blocks.some((b) => b.respawn)).toBe(true);
  expect(blocks.some((b) => b.move?.axis === 'x')).toBe(true);
  expect(blocks.some((b) => b.move?.axis === 'y')).toBe(true);
  expect(blocks.some((b) => b.conveyor) && STAGES.some((s) => s.conveyorFloor)).toBe(true);
  expect(balloons.some((b) => b.armored && b.kind === 'hexagon')).toBe(true);
  expect(balloons.some((b) => b.delay)).toBe(true);
  expect(STAGES.some((s) => (s.gravityScale ?? 1) < 1)).toBe(true);
});

it('keeps the Classic Tour as it was, with only its codes renamed', () => {
  const classic = STAGES.filter((s) => s.tour === 'classic');
  expect(classic.map((s) => s.name)).toEqual([
    'Open Sky',
    'Floating Pillar',
    'Glass Ceiling',
    'Ladder Split',
    'Hidden Walls',
    'Hex Storm',
    'Frozen Lake',
    'Dynamite Trap',
    'Scaffolds',
    'Grand Finale',
  ]);
  for (const s of classic) {
    expect(s.blocks.every((b) => !b.move && !b.respawn && !b.conveyor)).toBe(true);
    expect(s.balloons.every((b) => !b.armored && !b.delay && !b.special)).toBe(true);
  }
});
