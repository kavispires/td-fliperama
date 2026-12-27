import { describe, expect, it } from 'vitest';
import {
  ARENA_BOTTOM,
  ARENA_TOP,
  CONVEYOR_SPEED,
  DROP_WARNING_TIME,
  FIXED_DT,
  STAGE_CLEAR_TIME,
  TIERS,
} from './constants';
import { createBalloon, stepBalloon } from './physics';
import { createInitialState, drainEvents, EMPTY_INPUT, stepSimulation } from './simulation';
import { isTourFinale, localIndex, panicThemesFor, STAGES, TOUR_IDS, TOURS, tourOf } from './stages';
import type { Balloon, Block, GameState, InputState, PendingBalloon } from './types';

const input = (overrides: Partial<InputState> = {}): InputState => ({ ...EMPTY_INPUT, ...overrides });
const run = (state: GameState, ticks: number, inp: InputState = EMPTY_INPUT) => {
  for (let i = 0; i < ticks; i++) stepSimulation(state, inp);
};
const ticksFor = (seconds: number) => Math.ceil(seconds / FIXED_DT) + 1;

/** An empty, playing Tour arena; a parked balloon in a sealed corner box keeps the stage from clearing. */
function arena(): { state: GameState; parked: Balloon } {
  const state = createInitialState({ mode: 'tour', seed: 'tours' });
  state.balloons = [];
  state.blocks = [];
  state.ladders = [];
  state.phase = 'playing';
  state.player.x = 100;
  state.player.y = ARENA_BOTTOM;
  addBlock(state, { x: 336, y: 0, w: 4, h: 56 });
  addBlock(state, { x: 336, y: 52, w: 48, h: 4 });
  const parked = addBalloon(state, { tier: 3, x: 358, y: 30 });
  drainEvents(state);
  return { state, parked };
}

function addBalloon(state: GameState, overrides: Partial<Parameters<typeof createBalloon>[0]> = {}): Balloon {
  state.nextId += 1;
  const balloon = createBalloon({
    id: state.nextId,
    kind: 'standard',
    tier: 1,
    color: 'red',
    x: 200,
    y: 120,
    dirX: 1,
    ...overrides,
  });
  state.balloons.push(balloon);
  return balloon;
}

function addBlock(state: GameState, block: Partial<Block> & Pick<Block, 'x' | 'y' | 'w' | 'h'>): Block {
  state.nextId += 1;
  const full: Block = { id: state.nextId, type: 'solid', hp: 1, maxHp: 1, revealed: true, ...block };
  state.blocks.push(full);
  return full;
}

function pending(overrides: Partial<PendingBalloon> = {}): PendingBalloon {
  return {
    kind: 'standard',
    tier: 2,
    color: 'blue',
    special: 'none',
    armored: false,
    x: 150,
    dirX: 1,
    timer: 3,
    warned: false,
    ...overrides,
  };
}

const fire = (state: GameState) => stepSimulation(state, input({ firePressed: true, fireHeld: true }));

describe('tours', () => {
  it('splits 30 stages into three Tours of ten, coded 1-01 … 3-10', () => {
    expect(STAGES).toHaveLength(30);
    for (const [t, id] of TOUR_IDS.entries()) {
      const stages = STAGES.filter((s) => s.tour === id);
      expect(stages.map((s) => s.code)).toEqual(
        Array.from({ length: 10 }, (_, i) => `${t + 1}-${String(i + 1).padStart(2, '0')}`),
      );
      expect(STAGES.indexOf(stages[0])).toBe(TOURS[id].start);
    }
    expect(tourOf(10)).toBe('encore');
    expect(localIndex(23)).toBe(3);
    expect([9, 19, 29].every(isTourFinale)).toBe(true);
  });

  it('clearing a Tour finale wins that Tour instead of rolling into the next one', () => {
    for (const finale of [9, 19, 29]) {
      const state = createInitialState({ mode: 'tour', seed: 'x', stageIndex: finale });
      state.balloons = [];
      state.pendingBalloons = [];
      state.phase = 'playing';
      run(state, 1 + ticksFor(STAGE_CLEAR_TIME));
      expect(state.phase).toBe('victory');
      expect(state.stageIndex).toBe(finale);
    }
  });

  it('starts each Tour fresh: 3 lives and the single harpoon', () => {
    const state = createInitialState({ mode: 'tour', seed: 'x', stageIndex: TOURS.superstar.start });
    expect(state.lives).toBe(3);
    expect(state.player.weapon).toBe('single');
    expect(state.theme).toBe(STAGES[20].theme);
  });

  it("adds a Tour's backdrops to Panic once it's unlocked", () => {
    expect(panicThemesFor([])).toEqual(TOURS.classic.themes);
    expect(panicThemesFor(['classic', 'encore'])).toEqual([...TOURS.classic.themes, ...TOURS.encore.themes]);
    const state = createInitialState({ mode: 'panic', seed: 'x', panicThemes: panicThemesFor(TOUR_IDS) });
    expect(state.panicThemes).toHaveLength(11);
  });
});

describe('placed special balloons', () => {
  it('loads clock, star and armored balloons from the stage, and holds delayed ones back', () => {
    const index = STAGES.findIndex((s) => s.balloons.some((b) => b.delay));
    const state = createInitialState({ mode: 'tour', seed: 'x', stageIndex: index });
    const stage = STAGES[index];
    expect(state.balloons).toHaveLength(stage.balloons.filter((b) => !b.delay).length);
    expect(state.pendingBalloons).toHaveLength(stage.balloons.filter((b) => b.delay).length);
    const specials = STAGES.flatMap((s) => s.balloons.map((b) => b.special ?? 'none'));
    expect(specials).toContain('clock');
    expect(specials).toContain('star');
    const clockStage = STAGES.findIndex((s) => s.balloons.some((b) => b.special === 'clock' && !b.delay));
    const withClock = createInitialState({ mode: 'tour', seed: 'x', stageIndex: clockStage });
    expect(withClock.balloons.some((b) => b.special === 'clock')).toBe(true);
  });
});

describe('regenerating glass', () => {
  function glassOverhead(state: GameState): Block {
    return addBlock(state, {
      x: 90,
      y: 100,
      w: 24,
      h: 8,
      type: 'breakable',
      respawn: 2,
      hiddenPickup: 'fruit',
    });
  }

  it('grows back after its delay, and its prize drops only once', () => {
    const { state } = arena();
    const glass = glassOverhead(state);
    fire(state);
    run(state, 30);
    expect(state.blocks).not.toContain(glass);
    expect(state.brokenBlocks).toHaveLength(1);
    expect(state.pickups.filter((p) => p.type === 'fruit')).toHaveLength(1);
    state.player.x = 40;
    run(state, ticksFor(2));
    expect(state.blocks).toContain(glass);
    expect(glass.hp).toBe(glass.maxHp);
    expect(glass.hiddenPickup).toBeUndefined();
  });

  it('waits while a balloon or the player is inside, so nothing gets trapped', () => {
    const { state } = arena();
    const glass = glassOverhead(state);
    fire(state);
    run(state, 30);
    state.player.x = 40;
    const stuck = addBalloon(state, { tier: 3, x: 100, y: 104 });
    stuck.vx = 0;
    stuck.vy = 0;
    state.freezeTimer = 99;
    run(state, ticksFor(3));
    expect(state.blocks).not.toContain(glass);
    state.balloons = state.balloons.filter((b) => b !== stuck);
    run(state, 2);
    expect(state.blocks).toContain(glass);
  });
});

describe('moving blocks', () => {
  function platform(state: GameState, axis: 'x' | 'y'): Block {
    return addBlock(state, {
      x: 80,
      y: 160,
      w: 40,
      h: 8,
      move: { originX: 80, originY: 160, axis, span: 48, period: 4, phase: 0 },
    });
  }

  it('carries a player standing on a sliding platform', () => {
    const { state } = arena();
    const block = platform(state, 'x');
    state.player.y = 160;
    run(state, 60);
    expect(block.x).toBeGreaterThan(80);
    expect(state.player.x - block.x).toBeCloseTo(20, 0);
    expect(state.player.y).toBe(160);
  });

  it('lifts and lowers a player on a vertical lift without dropping her', () => {
    const { state } = arena();
    const block = platform(state, 'y');
    state.player.y = 160;
    for (let i = 0; i < 240; i++) {
      stepSimulation(state, EMPTY_INPUT);
      expect(state.player.y).toBeCloseTo(block.y, 5);
    }
  });

  it('stops harpoons and bounces balloons where it is now', () => {
    const { state } = arena();
    const block = platform(state, 'x');
    state.stageTime = 2;
    run(state, 1);
    expect(block.x).toBeCloseTo(128, 0);
    state.player.x = block.x + 20;
    fire(state);
    run(state, 30);
    expect(state.projectiles).toHaveLength(0);
    expect(state.blocks).toContain(block);
  });
});

describe('conveyors', () => {
  it('a conveyor floor pushes a standing player', () => {
    const { state } = arena();
    state.conveyorFloor = 1;
    run(state, 60);
    expect(state.player.x).toBeCloseTo(100 + CONVEYOR_SPEED * 60 * FIXED_DT, 0);
  });

  it('a conveyor block pushes left while she stands on it, and walking against it is slower', () => {
    const { state } = arena();
    addBlock(state, { x: 40, y: 160, w: 160, h: 8, conveyor: -1 });
    state.player.y = 160;
    run(state, 30);
    expect(state.player.x).toBeLessThan(100);
    const x = state.player.x;
    run(state, 30, input({ right: true }));
    expect(state.player.x - x).toBeLessThan(115 * 0.5);
    expect(state.player.x - x).toBeGreaterThan(0);
  });
});

describe('armored balloons', () => {
  it('the first hit only cracks the armor (a hop, no split, no points); the second pops it', () => {
    const { state } = arena();
    state.freezeTimer = 99;
    const balloon = addBalloon(state, { tier: 1, x: 101, y: 200, armored: true });
    fire(state);
    run(state, 2);
    expect(drainEvents(state).some((e) => e.type === 'armor_break')).toBe(true);
    expect(balloon.armored).toBe(false);
    expect(balloon.vy).toBeLessThan(0);
    expect(state.balloons).toContain(balloon);
    expect(state.score).toBe(0);
    run(state, 20);
    fire(state);
    run(state, 2);
    expect(state.balloons).not.toContain(balloon);
    expect(state.score).toBeGreaterThan(0);
  });

  it('dynamite cracks armor without wasting the wave on everyone else', () => {
    const { state } = arena();
    const armored = addBalloon(state, { tier: 0, x: 120, y: 80, armored: true });
    addBalloon(state, { tier: 0, x: 260, y: 80 });
    state.dynamiteWaves = 3;
    state.dynamiteTimer = 0;
    run(state, 1);
    expect(armored.armored).toBe(false);
    expect(state.balloons).toContain(armored);
    expect(state.balloons.filter((b) => b.tier === 1)).toHaveLength(2);
    expect(state.dynamiteWaves).toBe(2);
  });
});

describe('delayed drop-ins', () => {
  it('warns 1.5 s ahead, then drops in from above the ceiling', () => {
    const { state } = arena();
    addBalloon(state, { tier: 0, x: 250, y: 100 });
    state.pendingBalloons = [pending({ timer: 3 })];
    run(state, ticksFor(3 - DROP_WARNING_TIME));
    expect(drainEvents(state).some((e) => e.type === 'drop_warning')).toBe(true);
    expect(state.pendingBalloons).toHaveLength(1);
    run(state, ticksFor(DROP_WARNING_TIME));
    expect(state.pendingBalloons).toHaveLength(0);
    const dropped = state.balloons.find((b) => b.color === 'blue');
    expect(dropped?.enteringArena).toBe(true);
    expect(dropped && dropped.y < ARENA_TOP + 10).toBe(true);
  });

  it('with nothing left to pop, the next wave comes within a second and keeps its spacing', () => {
    const { state } = arena();
    state.balloons = [];
    state.pendingBalloons = [pending({ timer: 20 }), pending({ timer: 30 })];
    run(state, 1);
    expect(state.pendingBalloons[0].timer).toBeLessThanOrEqual(1);
    expect(state.pendingBalloons[1].timer - state.pendingBalloons[0].timer).toBeCloseTo(10, 5);
  });

  it("the stage isn't clear while balloons are still waiting to drop in", () => {
    const { state } = arena();
    state.balloons = [];
    state.pendingBalloons = [pending({ timer: 5 })];
    run(state, 10);
    expect(state.phase).toBe('playing');
  });
});

describe('low gravity', () => {
  it('reaches the same bounce height, but takes longer', () => {
    const bounce = (scale: number) => {
      const balloon = createBalloon({
        id: 1,
        kind: 'standard',
        tier: 1,
        color: 'red',
        x: 100,
        y: 0,
        dirX: 1,
      });
      balloon.y = ARENA_BOTTOM - balloon.radius;
      balloon.vy = -TIERS[1].bounceVy * Math.sqrt(scale);
      let top = balloon.y;
      let t = 0;
      while (balloon.vy < 0) {
        stepBalloon(balloon, [], FIXED_DT, [], scale);
        top = Math.min(top, balloon.y);
        t += FIXED_DT;
      }
      return { height: ARENA_BOTTOM - balloon.radius - top, t };
    };
    const normal = bounce(1);
    const floaty = bounce(0.68);
    expect(floaty.height).toBeCloseTo(normal.height, -0.5);
    expect(floaty.t).toBeGreaterThan(normal.t * 1.15);
  });
});
