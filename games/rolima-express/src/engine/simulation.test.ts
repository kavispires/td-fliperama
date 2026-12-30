import { describe, expect, it } from 'vitest';
import { createAutopilot } from './autopilot';
import { friendIds, rolePerks } from './characters';
import {
  CAR_HALF_H,
  CHASE_PLUS_SEC,
  CHASE_START_SEC,
  COIN_LIFT,
  CRASH_SEC,
  FIXED_DT,
  GRAVITY,
  JUMP_VELOCITY,
  LEAN_BOOST,
  TURBO_LEAN_BOOST,
} from './constants';
import { LEVEL_IDS } from './levels';
import {
  cheatWin,
  createGame,
  distanceMeters,
  drainEvents,
  flamePhase,
  IDLE_INPUT,
  stepGame,
} from './simulation';
import { addPickup, createBuilder, flat, gap, type TrackBuilder } from './trackBuilder';
import type { FriendId, GameEvent, GameState, InputFrame, LevelId } from './types';

const GROUND = 250;
const JUMP: InputFrame = { ...IDLE_INPUT, jump: true };

/** A ride on a hand-built test track; the car is already rolling at cruise speed at x = 60. */
function sandbox(
  build: (b: TrackBuilder) => void,
  pair: [FriendId, FriendId] = ['kavis', 'bia'],
  equalStats = false,
) {
  const state = createGame({ mode: 'ride', levelId: 'timber_drop', pair, equalStats });
  const b = createBuilder(null, 150);
  b.y = GROUND;
  flat(b, 200);
  build(b);
  flat(b, 3000);
  state.track = b.track;
  state.car.x = 60;
  state.car.y = GROUND - CAR_HALF_H;
  state.car.speed = 150;
  state.phase = 'ride';
  drainEvents(state);
  return state;
}

function run(
  state: GameState,
  frames: number,
  input: InputFrame | ((frame: number) => InputFrame) = IDLE_INPUT,
) {
  const events: GameEvent[] = [];
  for (let frame = 0; frame < frames; frame++) {
    stepGame(state, typeof input === 'function' ? input(frame) : input);
    events.push(...drainEvents(state));
  }
  return events;
}

/** Peak rise (px) of a jump held for `holdFrames`. */
function jumpPeak(state: GameState, holdFrames: number): number {
  const startY = state.car.y;
  let top = startY;
  for (let frame = 0; frame < 90; frame++) {
    stepGame(state, frame < holdFrames ? JUMP : IDLE_INPUT);
    top = Math.min(top, state.car.y);
  }
  return startY - top;
}

function autopilotRun(levelId: LevelId, pair: [FriendId, FriendId] = ['bia', 'kavis'], maxSec = 200) {
  const state = createGame({ mode: 'ride', levelId, pair });
  const pilot = createAutopilot();
  const events: GameEvent[] = [];
  for (let frame = 0; frame < maxSec * 60 && !state.result; frame++) {
    stepGame(state, pilot(state));
    events.push(...drainEvents(state));
  }
  return { state, events, types: new Set(events.map((e) => e.type)) };
}

describe('lift hill', () => {
  it('clacks up the lift, then rides', () => {
    const state = createGame({ mode: 'ride', levelId: 'timber_drop', pair: ['bia', 'kavis'] });
    expect(state.phase).toBe('lift');
    const events = run(state, 70);
    expect(events.filter((e) => e.type === 'liftClack').length).toBeGreaterThan(4);
    expect(events.some((e) => e.type === 'liftDone')).toBe(true);
    expect(state.phase).toBe('ride');
  });
});

describe('jumping', () => {
  it('a held jump peaks near v²/2g and a tap is a short hop', () => {
    const expected = JUMP_VELOCITY ** 2 / (2 * GRAVITY);
    expect(
      jumpPeak(
        sandbox(() => {}),
        40,
      ),
    ).toBeCloseTo(expected, -1);
    expect(
      jumpPeak(
        sandbox(() => {}),
        1,
      ),
    ).toBeLessThan(expected * 0.5);
  });

  it('Acrobat jumps ~7% higher, unless Pure Skins (equalStats) is on', () => {
    const base = jumpPeak(
      sandbox(() => {}),
      40,
    );
    expect(
      jumpPeak(
        sandbox(() => {}, ['bia', 'kavis']),
        40,
      ) / base,
    ).toBeCloseTo(1.07, 1);
    expect(
      jumpPeak(
        sandbox(() => {}, ['bia', 'kavis'], true),
        40,
      ),
    ).toBeCloseTo(base, 3);
  });

  it('allows coyote time after rolling off a lip, but not after', () => {
    // The lip is at x = 200; the car reaches it after ~0.93 s.
    const late = (frames: number) => {
      const state = sandbox((b) => gap(b, 400));
      run(state, 57);
      expect(state.car.surface).toBe('air');
      return run(state, 1 + frames, (frame) => (frame === frames ? JUMP : IDLE_INPUT)).some(
        (e) => e.type === 'jump',
      );
    };
    expect(late(3)).toBe(true);
    expect(late(10)).toBe(false);
  });

  it('buffers a press made just before landing', () => {
    const state = sandbox(() => {});
    run(state, 30, (frame) => (frame < 30 ? JUMP : IDLE_INPUT));
    // Release, then press again ~5 frames before touching down.
    let landedAt = -1;
    let jumpedAt = -1;
    for (let frame = 0; frame < 60; frame++) {
      const nearGround = state.car.vy > 0 && GROUND - CAR_HALF_H - state.car.y < 18;
      stepGame(state, nearGround ? JUMP : IDLE_INPUT);
      for (const e of drainEvents(state)) {
        if (e.type === 'land' && landedAt < 0) landedAt = frame;
        if (e.type === 'jump' && jumpedAt < 0) jumpedAt = frame;
      }
    }
    expect(landedAt).toBeGreaterThan(0);
    expect(jumpedAt).toBeGreaterThanOrEqual(landedAt);
    expect(jumpedAt - landedAt).toBeLessThanOrEqual(1);
  });

  it('falls into a pit when nothing is pressed, crashes for 2 s, then goes back to the lift', () => {
    const state = sandbox((b) => gap(b, 400));
    let events: GameEvent[] = [];
    for (let frame = 0; frame < 300 && state.phase !== 'crashed'; frame++) events = run(state, 1);
    expect(events.find((e) => e.type === 'fail')).toEqual({ type: 'fail', cause: 'pit' });
    const crashFrames = Math.round(CRASH_SEC / FIXED_DT);
    run(state, crashFrames - 2);
    expect(state.phase).toBe('crashed');
    run(state, 2);
    expect(state.phase).toBe('lift');
  });
});

describe('lean and roles', () => {
  it('leaning forward speeds up (Turbo +10%), leaning back brakes', () => {
    const forward = sandbox(() => {}, ['kavis', 'bia']);
    run(forward, 120, { ...IDLE_INPUT, lean: 1 });
    expect(forward.car.speed).toBeCloseTo(150 * LEAN_BOOST * TURBO_LEAN_BOOST, 0);
    const pure = sandbox(() => {}, ['kavis', 'bia'], true);
    run(pure, 120, { ...IDLE_INPUT, lean: 1 });
    expect(pure.car.speed).toBeCloseTo(150 * LEAN_BOOST, 0);
    const brake = sandbox(() => {});
    run(brake, 120, { ...IDLE_INPUT, lean: -1 });
    expect(brake.car.speed).toBeCloseTo(120, 0);
  });

  it('swaps seats on press with a short cooldown', () => {
    const state = sandbox(() => {}, ['kavis', 'bia']);
    const swap = { ...IDLE_INPUT, swap: true };
    const events = run(state, 4, (frame) => (frame % 2 === 0 ? swap : IDLE_INPUT));
    expect(events.filter((e) => e.type === 'swap')).toHaveLength(1);
    expect(state.seats).toMatchObject({ front: 'bia', back: 'kavis' });
    run(state, 20);
    run(state, 1, swap);
    expect(state.seats.front).toBe('kavis');
  });

  it('gives each role its perk and neutral perks with equalStats', () => {
    expect(rolePerks('heavy').smashesBarrels).toBe(true);
    expect(rolePerks('glamour').magnetBonus).toBeGreaterThan(0);
    expect(rolePerks('heavy', true)).toEqual(rolePerks('acrobat', true));
  });

  it('Glamour front seat pulls in coins from farther away', () => {
    const coinAbove = (b: TrackBuilder) =>
      addPickup(b, { kind: 'coin', x: 260, y: GROUND - CAR_HALF_H - 30 });
    const plain = sandbox(coinAbove, ['kavis', 'bia']);
    expect(run(plain, 90).some((e) => e.type === 'coin')).toBe(false);
    const glamour = sandbox(coinAbove, ['flaviane', 'bia']);
    expect(run(glamour, 90).some((e) => e.type === 'coin')).toBe(true);
  });
});

describe('buddy system', () => {
  const barrelAhead = (b: TrackBuilder) => {
    b.track.barrels.push({
      id: 999,
      spawnX: 320,
      x: 320,
      y: GROUND - 9,
      spin: 0,
      active: false,
      done: false,
    });
  };

  it('a hit knocks the front rider out and the back rider takes over', () => {
    const state = sandbox(barrelAhead, ['kavis', 'bia']);
    const events = run(state, 120);
    expect(events.some((e) => e.type === 'buddyLost' && e.riderId === 'kavis')).toBe(true);
    expect(state.seats).toMatchObject({ front: 'bia', back: null, lost: 'kavis' });
    expect(state.parachute?.riderId).toBe('kavis');
  });

  it('Heavy in front smashes small barrels safely', () => {
    const state = sandbox(barrelAhead, ['marcelo', 'bia']);
    const events = run(state, 120);
    expect(events.some((e) => e.type === 'barrelSmash')).toBe(true);
    expect(events.some((e) => e.type === 'hit')).toBe(false);
  });

  it('a Buddy Barrel brings the lost friend back', () => {
    const state = sandbox((b) => {
      barrelAhead(b);
      addPickup(b, { kind: 'buddy', x: 560, y: GROUND - CAR_HALF_H });
    });
    const events = run(state, 240);
    expect(events.some((e) => e.type === 'buddyBack')).toBe(true);
    expect(state.seats.back).not.toBeNull();
  });

  it('100 coins grant a shield that absorbs the next hit', () => {
    const state = sandbox((b) => {
      addPickup(b, { kind: 'coin', x: 240, y: GROUND - COIN_LIFT });
      barrelAhead(b);
    });
    state.coins = 99;
    const events = run(state, 120);
    expect(events.some((e) => e.type === 'coinBonus' && e.reward === 'shield')).toBe(true);
    expect(events.some((e) => e.type === 'shieldBreak')).toBe(true);
    expect(state.seats.back).not.toBeNull();
    expect(state.shield).toBe(false);
  });
});

describe('checkpoint', () => {
  it('respawns with the snapshot and resets later pickups (no farming)', () => {
    const state = createGame({ mode: 'ride', levelId: 'timber_drop', pair: ['bia', 'kavis'] });
    const pilot = createAutopilot();
    while (!state.checkpoint) stepGame(state, pilot(state));
    const snapshot = state.checkpoint;
    if (!snapshot) throw new Error('no checkpoint');
    const cx = snapshot.x;
    while (state.coins < snapshot.coins + 5) stepGame(state, pilot(state));
    const later = state.track.pickups.filter((p) => p.taken && p.x > cx).map((p) => p.id);
    expect(later.length).toBeGreaterThan(0);
    // Plunge into the void.
    state.car.surface = 'air';
    state.car.y = state.track.deathY + 40;
    stepGame(state);
    expect(state.phase).toBe('crashed');
    while (state.phase === 'crashed') stepGame(state);
    expect(state.coins).toBe(snapshot.coins);
    expect(state.car.x).toBe(cx);
    expect(state.phase).toBe('respawn');
    for (const id of later) expect(state.track.pickups.find((p) => p.id === id)?.taken).toBe(false);
    for (const id of snapshot.takenIds)
      expect(state.track.pickups.find((p) => p.id === id)?.taken).toBe(true);
    drainEvents(state);
    let stompCoins = 0;
    while (!state.result) {
      stepGame(state, pilot(state));
      for (const e of drainEvents(state)) if (e.type === 'stomp') stompCoins += e.coins;
    }
    const stocked = state.track.pickups.filter((p) => p.kind === 'coin' && !p.popped).length;
    expect(state.result?.coins).toBeLessThanOrEqual(stocked + stompCoins);
  });
});

describe('gimmicks', () => {
  it('chase: the countdown drains, + barrels add time, and reaching 0 means caught', () => {
    const state = createGame({ mode: 'ride', levelId: 'ghost_train', pair: ['bia', 'kavis'] });
    expect(state.chase).toMatchObject({ villain: 'yvolanda', timer: CHASE_START_SEC });
    run(state, 70 + 60);
    expect(state.chase?.timer).toBeLessThan(CHASE_START_SEC);
    if (state.chase) state.chase.timer = 0.05;
    const events = run(state, 5);
    expect(events).toContainEqual({ type: 'fail', cause: 'caught' });
    run(state, Math.round(CRASH_SEC / FIXED_DT));
    expect(state.chase?.timer).toBe(CHASE_START_SEC);
    expect(CHASE_PLUS_SEC).toBeGreaterThan(0);
  });

  it('flame vents cycle idle → telegraph → erupt', () => {
    const vent = { id: 1, x: 0, y: 0, offset: 0 };
    expect(flamePhase(vent, 0).phase).toBe('idle');
    expect(flamePhase(vent, 2.6).phase).toBe('telegraph');
    expect(flamePhase(vent, 3.5).phase).toBe('erupt');
    expect(flamePhase(vent, 4.0).phase).toBe('idle');
  });

  it('race: 6 carts (5 rival pairs) that never include the player pair', () => {
    const state = createGame({ mode: 'ride', levelId: 'jungle_derby', pair: ['bia', 'kavis'] });
    expect(state.rivals).toHaveLength(5);
    for (const rival of state.rivals) {
      expect(rival.pair).not.toContain('bia');
      expect(rival.pair).not.toContain('kavis');
      expect(friendIds('classic')).toEqual(expect.arrayContaining([...rival.pair]));
    }
    expect(state.rank).toBe(6);
  });

  it('dark rides flag the renderer', () => {
    expect(createGame({ mode: 'ride', levelId: 'blackout_express', pair: ['bia', 'kavis'] }).dark).toBe(true);
    expect(createGame({ mode: 'ride', levelId: 'timber_drop', pair: ['bia', 'kavis'] }).dark).toBe(false);
  });
});

describe('autopilot', () => {
  const featured: Record<LevelId, GameEvent['type'][]> = {
    timber_drop: ['stomp', 'enemyWake'],
    twin_rails: ['upperLand', 'dropThrough'],
    gate_crasher: ['gateOpen'],
    canopy_bounce: ['stomp'],
    blast_off_vines: ['cannonEnter', 'cannonFire'],
    jungle_derby: ['rankChange', 'cannonFire'],
    blackout_express: ['flare'],
    clocktower_swing: ['land'],
    ghost_train: ['chaseTime'],
    crumble_bridge: ['crumble'],
    dynamite_run: ['tntBlast'],
    rush_hour: ['stomp', 'toss'],
    glacier_glide: ['updraft'],
    avalanche_drop: ['snowball'],
    frostbite_derby: ['switchFlip', 'rankChange'],
    sky_hangar: ['ceilingLatch', 'ceilingDrop'],
    eruption_line: ['flameTelegraph', 'flameErupt'],
    piston_works: ['upperLand'],
    flaviane_express: ['boost', 'glassSmash'],
    disco_flip: ['beat', 'upperLand'],
    boss_bombardment: ['reticle', 'crateDrop'],
  };

  it.each(LEVEL_IDS.map((id) => [id]))('clears %s and meets its gimmicks', (id) => {
    const { state, types } = autopilotRun(id);
    expect(state.result?.kind).toBe('ride');
    if (state.result?.kind !== 'ride') return;
    expect(state.result.cleared).toBe(true);
    expect(state.result.timeSec).toBeLessThan(90);
    expect(state.phase).toBe('finished');
    for (const type of [...featured[id], 'powerStart' as const]) expect(types.has(type)).toBe(true);
    if (id === 'timber_drop') {
      expect(state.result.deaths).toBe(0);
      expect(state.result.letters).toHaveLength(5);
    }
  });
});

describe('cheatWin', () => {
  it('finishes the ride in first place through the normal results flow', () => {
    const state = createGame({ mode: 'ride', levelId: 'jungle_derby', pair: ['bia', 'kavis'] });
    expect(cheatWin(state)).toBe(true);
    expect(state.result).toMatchObject({ kind: 'ride', cleared: true, rank: 1, firstPlace: true });
    expect(drainEvents(state).some((e) => e.type === 'finish')).toBe(true);
    expect(cheatWin(state)).toBe(false);
  });

  it('does nothing in Endless', () => {
    expect(cheatWin(createGame({ mode: 'endless', pair: ['bia', 'kavis'], seed: 1 }))).toBe(false);
  });
});

describe('endless', () => {
  function endlessRun(seed: number, frames: number) {
    const state = createGame({ mode: 'endless', pair: ['bia', 'kavis'], seed });
    const pilot = createAutopilot();
    for (let frame = 0; frame < frames && !state.result; frame++) stepGame(state, pilot(state));
    return state;
  }

  it('streams the same track and score for the same seed', () => {
    const a = endlessRun(42, 60 * 40);
    const b = endlessRun(42, 60 * 40);
    expect(distanceMeters(a)).toBe(distanceMeters(b));
    expect(a.endless?.chunksBuilt).toBe(b.endless?.chunksBuilt);
    expect(a.track.segments).toEqual(b.track.segments);
    expect(a.coins).toBe(b.coins);
    const c = endlessRun(7, 60 * 40);
    expect(c.track.segments).not.toEqual(a.track.segments);
  });

  it('keeps track built ahead, prunes behind and ramps speed', () => {
    const state = endlessRun(3, 60 * 40);
    expect(distanceMeters(state)).toBeGreaterThan(100);
    expect(state.track.length - state.car.x).toBeGreaterThan(330);
    expect(state.track.segments[0].x0).toBeGreaterThan(0);
    expect(state.baseSpeed).toBeGreaterThan(150);
  });

  it('ends the run on a fall with the distance as the score', () => {
    const state = createGame({ mode: 'endless', pair: ['bia', 'kavis'], seed: 5 });
    run(state, 90);
    state.car.surface = 'air';
    state.car.y = state.track.deathY + 40;
    const meters = distanceMeters(state);
    run(state, 1);
    expect(state.phase).toBe('crashed');
    expect(state.result).toBeNull();
    const events = run(state, Math.round(CRASH_SEC / FIXED_DT));
    expect(state.phase).toBe('over');
    expect(state.result).toMatchObject({ kind: 'endless', distanceM: meters });
    expect(events.some((e) => e.type === 'finish')).toBe(true);
  });
});
