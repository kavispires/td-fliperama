import { describe, expect, it } from 'vitest';
import { createAutopilot } from './autopilot';
import { friendIds, riderPerks, roleOf, rolePerks, SECRET_RIDER } from './characters';
import {
  CAR_HALF_H,
  CAR_HALF_W,
  CAR_SEATS,
  CHASE_PLUS_SEC,
  CHASE_START_SEC,
  COIN_LIFT,
  CRASH_SEC,
  ENEMY_HALF_H,
  FIXED_DT,
  GRAVITY,
  JUMP_VELOCITY,
  LEAN_BOOST,
  LIFT_LONG_SEC,
  LIFT_SEC,
  MAGNET_REACH,
  PICKUP_RADIUS,
  PX_PER_METER,
  TURBO_LEAN_BOOST,
} from './constants';
import { LEVEL_IDS } from './levels';
import {
  beatClock,
  cheatWin,
  continueRun,
  createGame,
  distanceMeters,
  drainEvents,
  flamePhase,
  IDLE_INPUT,
  stepGame,
} from './simulation';
import { emptyStats, mergeStats, tallyEvent } from './stats';
import { addEnemy, addPickup, createBuilder, flat, gap, type TrackBuilder } from './trackBuilder';
import type { FriendId, GameEvent, GameState, InputFrame, LevelId } from './types';

const GROUND = 250;
const LIFT_FRAMES = Math.ceil(LIFT_LONG_SEC / FIXED_DT) + 2;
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

function autopilotRun(levelId: LevelId, pair: [FriendId, FriendId] = ['alessia', 'kavis'], maxSec = 200) {
  const state = createGame({ mode: 'ride', levelId, pair });
  const pilot = createAutopilot();
  const events: GameEvent[] = [];
  for (let frame = 0; frame < maxSec * 60 && !state.result; frame++) {
    stepGame(state, pilot(state));
    events.push(...drainEvents(state));
  }
  return { state, events, types: new Set(events.map((e) => e.type)) };
}

describe('spring cruisers', () => {
  it('never bounce the car into a pit: the launch eases to land short of the gap', () => {
    let lip = 0;
    const state = sandbox((b) => {
      const ex = b.x + 40;
      flat(b, 140);
      addEnemy(b, 'spring_cruiser', ex);
      lip = b.x;
      gap(b, 110);
    });
    const spring = state.track.enemies[0];
    spring.activated = true;
    spring.speedFactor = 0;
    Object.assign(state.car, {
      x: spring.x,
      y: spring.y - ENEMY_HALF_H - CAR_HALF_H - 2,
      vy: 120,
      surface: 'air',
    });
    const events: GameEvent[] = [];
    for (let f = 0; f < 240 && !events.some((e) => e.type === 'land' || e.type === 'fail'); f++) {
      stepGame(state, IDLE_INPUT);
      events.push(...drainEvents(state));
    }
    expect(events.some((e) => e.type === 'stomp' && e.enemy === 'spring_cruiser')).toBe(true);
    expect(events.some((e) => e.type === 'fail')).toBe(false);
    expect(state.car.x).toBeLessThan(lip);
  });
});

describe('lift hill', () => {
  it('clacks up the lift, then rides', () => {
    const state = createGame({ mode: 'ride', levelId: 'timber_drop', pair: ['bia', 'kavis'] });
    expect(state.phase).toBe('lift');
    const events = run(state, LIFT_FRAMES);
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

  it('with askOnDeath, waits in down after the crash until continueRun', () => {
    const state = sandbox((b) => gap(b, 400));
    state.askOnDeath = true;
    for (let frame = 0; frame < 300 && state.phase !== 'crashed'; frame++) run(state, 1);
    run(state, Math.round(CRASH_SEC / FIXED_DT) + 120);
    expect(state.phase).toBe('down');
    expect(state.lastFail).toBe('pit');
    expect(continueRun(state)).toBe(true);
    expect(state.phase).toBe('lift');
    expect(continueRun(state)).toBe(false);
  });
});

describe('lean and roles', () => {
  it('leaning forward speeds up (Turbo +10%), leaning back brakes', () => {
    const forward = sandbox(() => {}, ['didigo', 'bia']);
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

  it('gives every friend a distinct twist on their role, and Kafla all four powers', () => {
    const all = friendIds('extended');
    const looks = new Set(all.map((id) => JSON.stringify(riderPerks(id))));
    expect(looks.size).toBe(all.length);
    for (const id of all) {
      const base = rolePerks(roleOf(id));
      const mine = riderPerks(id);
      expect(mine).not.toEqual(base);
      expect(mine.smashesBarrels).toBe(base.smashesBarrels);
    }
    const kafla = riderPerks(SECRET_RIDER);
    expect(kafla.jumpPeakMult).toBeGreaterThan(1);
    expect(kafla.leanBoostMult).toBeGreaterThan(1);
    expect(kafla.smashesBarrels).toBe(true);
    expect(kafla.magnetBonus).toBeGreaterThan(0);
    expect(riderPerks('bia', true)).toEqual(riderPerks(SECRET_RIDER, true));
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

  it('the bailed driver ejects from the front seat', () => {
    const state = sandbox(barrelAhead, ['kavis', 'bia']);
    for (let frame = 0; frame < 120; frame++) {
      stepGame(state, IDLE_INPUT);
      const lost = drainEvents(state).find((e) => e.type === 'buddyLost');
      if (!lost) continue;
      expect(state.car.angle).toBe(0);
      expect(state.parachute).toMatchObject({
        x: lost.x + CAR_SEATS.front.x,
        y: lost.y + CAR_SEATS.front.y,
        age: 0,
      });
      return;
    }
    throw new Error('no bail-out');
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

  it('50 coins grant a shield that absorbs the next hit', () => {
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

describe('run stats', () => {
  const coinAt = (x: number) => (b: TrackBuilder) => addPickup(b, { kind: 'coin', x, y: GROUND - COIN_LIFT });

  it('maps events to the driver, and a bail-out to who bailed', () => {
    const run = {};
    tallyEvent(run, 'kavis', { type: 'coin', x: 0, y: 0, total: 1 });
    tallyEvent(run, 'kavis', { type: 'stomp', target: 'enemy', x: 0, y: 0, combo: 2, coins: 1, high: false });
    tallyEvent(run, 'kavis', { type: 'stomp', target: 'crate', x: 0, y: 0, combo: 0, coins: 1, high: false });
    tallyEvent(run, 'kavis', {
      type: 'stomp',
      target: 'bumper',
      x: 0,
      y: 0,
      combo: 0,
      coins: 0,
      high: false,
    });
    tallyEvent(run, 'kavis', {
      type: 'stomp',
      target: 'barrel',
      x: 0,
      y: 0,
      combo: 0,
      coins: 0,
      high: false,
    });
    tallyEvent(run, 'kavis', { type: 'fail', cause: 'caught' });
    tallyEvent(run, 'bia', { type: 'buddyLost', riderId: 'kavis', x: 0, y: 0 });
    tallyEvent(run, 'bia', {
      type: 'finish',
      result: { kind: 'endless', distanceM: 420, coins: 0, timeSec: 9 },
    });
    expect(run).toEqual({
      kavis: {
        ...emptyStats(),
        coins: 1,
        enemyStomps: 1,
        crateStomps: 1,
        bestChain: 3,
        barrelsSmashed: 1,
        caught: 1,
        bailOuts: 1,
      },
      bia: { ...emptyStats(), endlessBestM: 420 },
    });
  });

  it('credits whoever drives at the moment, swaps included', () => {
    const state = sandbox((b) => {
      coinAt(240)(b);
      coinAt(700)(b);
    });
    run(state, 300, (frame) => ({ ...IDLE_INPUT, swap: frame === 100 }));
    expect(state.runStats?.kavis?.coins).toBe(1);
    expect(state.runStats?.bia?.coins).toBe(1);
    expect(state.runStats?.kavis?.played).toBe(1);
    expect(state.runStats?.bia?.played).toBe(1);
  });

  it('accrues seat meters only while riding', () => {
    const lift = createGame({ mode: 'ride', levelId: 'timber_drop', pair: ['kavis', 'bia'] });
    run(lift, 30);
    expect(lift.phase).toBe('lift');
    expect(lift.runStats?.kavis).toMatchObject({ driverM: 0, copilotM: 0 });

    const state = sandbox(() => {});
    const startX = state.car.x;
    run(state, 60);
    const kavis = state.runStats?.kavis;
    const meters = (state.car.x - startX) / PX_PER_METER;
    expect(meters).toBeGreaterThan(5);
    expect(kavis?.driverM).toBeCloseTo(meters, 5);
    expect(state.runStats?.bia?.copilotM).toBeCloseTo(meters, 5);
    expect(state.runStats?.bia?.driverM).toBe(0);
    state.phase = 'respawn';
    state.phaseTime = 0;
    state.car.x += 100;
    run(state, 10);
    expect(state.runStats?.kavis?.driverM).toBeCloseTo(meters, 5);
  });

  it('tracks nothing when stats are off (the Demo)', () => {
    const state = createGame({
      mode: 'ride',
      levelId: 'timber_drop',
      pair: ['kavis', 'bia'],
      trackStats: false,
    });
    const pilot = createAutopilot();
    for (let frame = 0; frame < 600; frame++) stepGame(state, pilot(state));
    expect(state.runStats).toBeNull();
  });

  it('merges by summing counts and keeping bests', () => {
    const a = { kavis: { ...emptyStats(), coins: 3, bestChain: 4, endlessBestM: 100 } };
    const b = {
      kavis: { ...emptyStats(), coins: 2, bestChain: 2, endlessBestM: 300 },
      bia: { ...emptyStats(), jumps: 1 },
    };
    expect(mergeStats(a, b)).toEqual({
      kavis: { ...emptyStats(), coins: 5, bestChain: 4, endlessBestM: 300 },
      bia: { ...emptyStats(), jumps: 1 },
    });
    expect(a.kavis.coins).toBe(3);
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
    // Stomp coins over the whole run (the snapshot already includes the ones before the checkpoint).
    let stompCoins = 0;
    for (const e of drainEvents(state)) if (e.type === 'stomp') stompCoins += e.coins;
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
    run(state, LIFT_FRAMES + 60);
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
    tutorial: ['callout'],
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
    run(state, LIFT_FRAMES + 20);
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

function plunge(state: GameState) {
  state.car.surface = 'air';
  state.car.y = state.track.deathY + 40;
  stepGame(state);
  while (state.phase === 'crashed') stepGame(state);
}

describe('countdown lift', () => {
  it('counts 3-2-1-GO! up the long lift, GO! on the crest step, rivals holding until then', () => {
    const state = createGame({ mode: 'ride', levelId: 'jungle_derby', pair: ['bia', 'kavis'] });
    expect(state.car.x).toBe(state.track.liftStartX);
    expect(state.track.liftStartX).toBeLessThan(0);
    const rivalsAtStart = state.rivals.map((r) => r.x);
    const marks: { value: number; frame: number }[] = [];
    let doneFrame = -1;
    for (let frame = 1; frame <= LIFT_FRAMES; frame++) {
      stepGame(state);
      for (const e of drainEvents(state)) {
        if (e.type === 'countdown') marks.push({ value: e.value, frame });
        if (e.type === 'liftDone') doneFrame = frame;
      }
      if (doneFrame < 0) expect(state.rivals.map((r) => r.x)).toEqual(rivalsAtStart);
    }
    const total = LIFT_LONG_SEC / FIXED_DT;
    expect(marks).toEqual([
      { value: 3, frame: total / 4 },
      { value: 2, frame: total / 2 },
      { value: 1, frame: (total * 3) / 4 },
      { value: 0, frame: total },
    ]);
    expect(doneFrame).toBe(total);
    expect(state.car.x).toBeGreaterThan(state.track.liftEndX);
    expect(state.rivals.map((r) => r.x)).not.toEqual(rivalsAtStart);
  });

  it('Endless counts down too', () => {
    const state = createGame({ mode: 'endless', pair: ['bia', 'kavis'], seed: 3 });
    const values = run(state, LIFT_FRAMES).flatMap((e) => (e.type === 'countdown' ? [e.value] : []));
    expect(values).toEqual([3, 2, 1, 0]);
  });

  it('a respawn with no checkpoint takes the short lift without a countdown', () => {
    const state = createGame({ mode: 'ride', levelId: 'timber_drop', pair: ['bia', 'kavis'] });
    run(state, LIFT_FRAMES + 30);
    plunge(state);
    expect(state.phase).toBe('lift');
    expect(state.car.x).toBe(state.track.startX);
    const frames = Math.ceil(LIFT_SEC / FIXED_DT) + 1;
    const events = run(state, frames);
    expect(events.some((e) => e.type === 'countdown')).toBe(false);
    expect(events.some((e) => e.type === 'liftDone')).toBe(true);
    expect(state.phase).toBe('ride');
  });
});

describe('tutorial', () => {
  it('rides solo, announces its callouts in order and clears', () => {
    const state = createGame({ mode: 'ride', levelId: 'tutorial', pair: ['bia', null] });
    expect(state.seats.back).toBeNull();
    expect(state.rivals).toEqual([]);
    const pilot = createAutopilot();
    const callouts: string[] = [];
    for (let frame = 0; frame < 200 * 60 && !state.result; frame++) {
      stepGame(state, pilot(state));
      for (const e of drainEvents(state)) if (e.type === 'callout') callouts.push(e.id);
    }
    expect(callouts).toEqual(['coins', 'jump', 'letters', 'lean', 'mug']);
    const jumpX = state.track.callouts.find((c) => c.id === 'jump')?.x ?? 0;
    const firstGap = state.track.segments.find((s) => s.kind === 'gap')?.x0 ?? 0;
    expect(jumpX).toBeLessThan(firstGap);
    expect(state.result).toMatchObject({ kind: 'ride', levelId: 'tutorial', cleared: true });
  });

  it('a solo hit is a crash', () => {
    const state = sandbox(
      (b) => {
        addPickup(b, { kind: 'coin', x: 2000, y: 0 });
      },
      ['kavis', 'bia'],
    );
    state.seats.back = null;
    state.car.y = state.track.deathY + 40;
    state.car.surface = 'air';
    stepGame(state);
    expect(state.phase).toBe('crashed');
    expect(state.seats.back).toBeNull();
  });
});

describe('mystery box', () => {
  it('breaks on touch, survives a respawn and reaches the result', () => {
    const state = createGame({
      mode: 'ride',
      levelId: 'timber_drop',
      pair: ['bia', 'kavis'],
      boxFriend: 'mariana',
    });
    const box = state.track.pickups.find((p) => p.kind === 'mystery');
    expect(box).toMatchObject({ kind: 'mystery', friendId: 'mariana' });
    const pilot = createAutopilot();
    let broke: GameEvent | undefined;
    while (!broke && !state.result) {
      stepGame(state, pilot(state));
      broke = drainEvents(state).find((e) => e.type === 'boxBreak');
    }
    expect(broke).toMatchObject({ type: 'boxBreak', friendId: 'mariana' });
    expect(state.foundFriend).toBe('mariana');
    expect(state.seats.back).toBe('kavis');
    expect(box?.x).toBeGreaterThan(state.checkpoint?.x ?? Number.POSITIVE_INFINITY);
    plunge(state);
    expect(state.foundFriend).toBe('mariana');
    expect(box?.taken).toBe(true);
    for (let frame = 0; frame < 200 * 60 && !state.result; frame++) stepGame(state, pilot(state));
    expect(state.result).toMatchObject({ cleared: true, foundFriend: 'mariana' });
  });

  it('is a coin burst once its friend has joined, and absent without a box config', () => {
    const plain = createGame({ mode: 'ride', levelId: 'timber_drop', pair: ['bia', 'kavis'] });
    const coins = createGame({
      mode: 'ride',
      levelId: 'timber_drop',
      pair: ['bia', 'kavis'],
      boxCoins: true,
    });
    const count = (s: GameState) => s.track.pickups.filter((p) => p.kind === 'coin').length;
    expect(plain.track.pickups.some((p) => p.kind === 'mystery')).toBe(false);
    expect(coins.track.pickups.some((p) => p.kind === 'mystery')).toBe(false);
    expect(count(coins)).toBeGreaterThan(count(plain));
    expect(plain.result).toBeNull();
  });
});

describe('magnet', () => {
  it('pulls a coin in reach toward the car before collecting it on contact', () => {
    const coinX = 60 + CAR_HALF_W + PICKUP_RADIUS + MAGNET_REACH - 10;
    const coinY = GROUND - CAR_HALF_H;
    const state = sandbox((b) => {
      addPickup(b, { kind: 'coin', x: coinX, y: coinY });
    });
    state.track.pickups = state.track.pickups.filter((p) => p.kind !== 'coin' || p.x === coinX);
    state.power = { id: 'magnet', timer: 10, duration: 10 };
    const coin = state.track.pickups.find((p) => p.kind === 'coin');
    if (coin?.kind !== 'coin') throw new Error('no coin');
    stepGame(state);
    expect(coin.taken).toBe(false);
    expect(coin.pull).toBeDefined();
    const gaps: number[] = [];
    let frames = 0;
    while (!coin.taken && frames < 120) {
      gaps.push(Math.abs(coin.x - state.car.x));
      stepGame(state);
      frames++;
    }
    expect(coin.taken).toBe(true);
    expect(frames).toBeGreaterThan(2);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeLessThan(gaps[i - 1]);
    expect(state.coins).toBe(1);
  });
});

describe('beatClock', () => {
  it('counts in through the lift and runs on without a jump when the ride starts', () => {
    const state = createGame({ mode: 'ride', levelId: 'disco_flip', pair: ['bia', 'kavis'] });
    let prev = beatClock(state);
    expect(prev).toBeLessThan(0);
    for (let i = 0; i < LIFT_FRAMES + 30; i++) {
      stepGame(state);
      const clock = beatClock(state);
      expect(clock).not.toBeNull();
      expect((clock ?? 0) - (prev ?? 0)).toBeCloseTo(FIXED_DT, 6);
      prev = clock;
    }
    expect(state.phase).toBe('ride');
    expect(beatClock(state)).toBeCloseTo(state.time, 9);
  });
});
