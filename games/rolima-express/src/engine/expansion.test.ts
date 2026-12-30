import { describe, expect, it } from 'vitest';
import {
  CAR_HALF_H,
  CRATE_FALL_VY,
  DROP_SNAP_VY,
  ENEMY_HALF_H,
  FLARE_SEC,
  NITRO_MULT,
  POWER_SEC,
  SLOW_MO_MULT,
  STOMP_COINS,
  TURBO_BURST_SEC,
  UPPER_CLEARANCE,
} from './constants';
import { createGame, drainEvents, IDLE_INPUT, stepGame } from './simulation';
import { THEME_IDS } from './themes';
import {
  addCannon,
  addEnemy,
  addPickup,
  addRail,
  addWall,
  beatAt,
  createBuilder,
  ENDLESS_CHUNKS_PER_PARK,
  flat,
  groundYAt,
  railSolid,
  type TrackBuilder,
} from './trackBuilder';
import type { Enemy, FriendId, GameEvent, GameState, InputFrame, PowerUpId } from './types';

const GROUND = 250;
const JUMP: InputFrame = { ...IDLE_INPUT, jump: true };
const DROP: InputFrame = { ...IDLE_INPUT, drop: true };

/** A ride on a hand-built flat test track; the car is already rolling at cruise speed at x = 60. */
function sandbox(build: (b: TrackBuilder) => void = () => {}, pair: [FriendId, FriendId] = ['bia', 'kavis']) {
  const state = createGame({ mode: 'ride', levelId: 'timber_drop', pair });
  const b = createBuilder(null, 150);
  b.y = GROUND;
  flat(b, 4000);
  build(b);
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
): GameEvent[] {
  const events: GameEvent[] = [];
  for (let frame = 0; frame < frames && state.phase === 'ride'; frame++) {
    stepGame(state, typeof input === 'function' ? input(frame) : input);
    events.push(...drainEvents(state));
  }
  return events;
}

const ofType = <T extends GameEvent['type']>(events: GameEvent[], type: T) =>
  events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

/** Puts the car just above `enemy`, falling onto it. */
function dropOnto(state: GameState, enemy: Enemy): void {
  const car = state.car;
  car.surface = 'air';
  car.railId = null;
  car.x = enemy.x;
  car.y = enemy.y - ENEMY_HALF_H - CAR_HALF_H + 1;
  car.vy = 150;
}

describe('enemies', () => {
  it('wake when they scroll near the view, then cruise forward', () => {
    const state = sandbox((b) => addEnemy(b, 'cruiser', 700));
    const enemy = state.track.enemies[0];
    run(state, 5);
    expect(enemy.activated).toBe(false);
    const events = run(state, 120);
    expect(ofType(events, 'enemyWake')).toHaveLength(1);
    expect(enemy.activated).toBe(true);
    expect(enemy.x).toBeGreaterThan(enemy.baseX);
  });

  it('stomps chain a combo (1 coin each) that resets on touching a rail', () => {
    const state = sandbox((b) => {
      for (let k = 0; k < 4; k++) addEnemy(b, 'cruiser', 200 + k * 60);
    });
    run(state, 2);
    const coins: number[] = [];
    for (const enemy of state.track.enemies) {
      dropOnto(state, enemy);
      const stomp = ofType(run(state, 2), 'stomp')[0];
      expect(stomp).toMatchObject({ target: 'enemy', enemy: 'cruiser' });
      coins.push(stomp.coins);
      expect(enemy.defeated).toBe(true);
      expect(enemy.tumble).not.toBeNull();
    }
    expect(coins).toEqual([STOMP_COINS, STOMP_COINS, STOMP_COINS, STOMP_COINS]);
    expect(state.car.stompCombo).toBe(4);
    run(state, 120);
    expect(state.car.surface).toBe('ground');
    expect(state.car.stompCombo).toBe(0);
    // Tumbled off after 1.6 s.
    for (const enemy of state.track.enemies) expect(enemy.tumble).toBeNull();
  });

  it('holding Jump bounces higher than a plain stomp; Turbo gets a stomp burst', () => {
    const bounce = (input: InputFrame) => {
      const state = sandbox((b) => addEnemy(b, 'cruiser', 200), ['kavis', 'bia']);
      run(state, 2);
      dropOnto(state, state.track.enemies[0]);
      const stomp = ofType(run(state, 2, input), 'stomp')[0];
      return { state, stomp };
    };
    const high = bounce(JUMP);
    const low = bounce(IDLE_INPUT);
    expect(high.stomp.high).toBe(true);
    expect(low.stomp.high).toBe(false);
    expect(high.state.car.vy).toBeLessThan(low.state.car.vy);
    expect(low.state.car.burstTimer).toBeCloseTo(TURBO_BURST_SEC, 1);
  });

  it('spiky enemies cannot be stomped', () => {
    const state = sandbox((b) => addEnemy(b, 'spiky', 200));
    run(state, 2);
    const spiky = state.track.enemies[0];
    dropOnto(state, spiky);
    const events = run(state, 2);
    expect(ofType(events, 'stomp')).toHaveLength(0);
    expect(ofType(events, 'hit')[0]?.cause).toBe('spiky');
    expect(spiky.defeated).toBe(false);
  });

  it('a respawn resets enemies past the checkpoint but not the ones before it', () => {
    const state = sandbox((b) => {
      addEnemy(b, 'cruiser', 200);
      addEnemy(b, 'cruiser', 900);
    });
    state.track.checkpointX = 400;
    const [before, after] = state.track.enemies;
    run(state, 2);
    dropOnto(state, before);
    run(state, 200);
    expect(before.defeated).toBe(true);
    expect(state.checkpoint).not.toBeNull();
    run(state, 60);
    expect(after.activated).toBe(true);
    dropOnto(state, after);
    run(state, 2);
    expect(after.defeated).toBe(true);
    state.car.surface = 'air';
    state.car.y = state.track.deathY + 40;
    stepGame(state, IDLE_INPUT);
    while (state.phase === 'crashed') stepGame(state, IDLE_INPUT);
    expect(before.defeated).toBe(true);
    expect(after).toMatchObject({ defeated: false, activated: false, x: after.baseX, tumble: null });
  });
});

describe('twin rails', () => {
  it('buffers a Drop pressed just before landing on the top lane, then snaps down', () => {
    const state = sandbox((b) =>
      addRail(b, 'upper', 100, 900, GROUND - UPPER_CLEARANCE, undefined, { lane: 'twin' }),
    );
    const car = state.car;
    car.x = 200;
    car.surface = 'air';
    car.vy = 120;
    car.y = GROUND - UPPER_CLEARANCE - CAR_HALF_H - 5;
    const events = run(state, 8, (frame) => (frame === 0 ? DROP : IDLE_INPUT));
    expect(ofType(events, 'upperLand')).toHaveLength(1);
    expect(ofType(events, 'dropThrough')).toHaveLength(1);
    expect(car.surface).toBe('air');
    expect(car.vy).toBeGreaterThanOrEqual(DROP_SNAP_VY);
    run(state, 30);
    expect(car.surface).toBe('ground');
  });

  it('a barricade on the lane costs a hit', () => {
    const state = sandbox((b) => addWall(b, 'barricade', 200, 34));
    const events = run(state, 90);
    expect(ofType(events, 'barricadeSmash')).toHaveLength(1);
    expect(ofType(events, 'hit')[0]?.cause).toBe('barricade');
  });
});

describe('power barrels', () => {
  const withPower = (power: PowerUpId, build: (b: TrackBuilder) => void = () => {}) =>
    sandbox((b) => {
      addPickup(b, { kind: 'power', power, x: 80, y: GROUND - CAR_HALF_H });
      build(b);
    });

  it.each(Object.keys(POWER_SEC) as PowerUpId[])('%s lasts its duration', (power) => {
    const state = withPower(power);
    const events = run(state, 3);
    expect(ofType(events, 'powerStart')[0]).toMatchObject({ power, duration: POWER_SEC[power] });
    expect(state.power?.id).toBe(power);
    const end = run(state, Math.ceil(POWER_SEC[power] * 60) + 2);
    expect(ofType(end, 'powerEnd')).toEqual([{ type: 'powerEnd', power }]);
    expect(state.power).toBeNull();
  });

  it('glitter mug smashes walls and enemies without a hit', () => {
    const state = withPower('glitter_mug', (b) => {
      addWall(b, 'barricade', 220, 34);
      addEnemy(b, 'spiky', 330);
    });
    const events = run(state, 280);
    expect(ofType(events, 'hit')).toHaveLength(0);
    expect(ofType(events, 'barricadeSmash')).toHaveLength(1);
    expect(ofType(events, 'enemySmash')).toHaveLength(1);
  });

  it('magnet pulls in coins well out of reach', () => {
    const coinAbove = (power: boolean) => {
      const state = sandbox((b) => {
        if (power) addPickup(b, { kind: 'power', power: 'magnet', x: 80, y: GROUND - CAR_HALF_H });
        addPickup(b, { kind: 'coin', x: 300, y: GROUND - CAR_HALF_H - 60 });
      });
      run(state, 150);
      return state.coins;
    };
    expect(coinAbove(false)).toBe(0);
    expect(coinAbove(true)).toBe(1);
  });

  it('nitro speeds the car up and smashes glass for free', () => {
    const state = withPower('nitro', (b) => addWall(b, 'glass', 400, 40));
    const events = run(state, 150);
    expect(state.car.speed).toBeGreaterThan(state.baseSpeed * NITRO_MULT * 0.95);
    expect(ofType(events, 'glassSmash')).toHaveLength(1);
    expect(ofType(events, 'hit')).toHaveLength(0);
  });

  it('slow-mo runs the world at ×0.65 while the timer runs in real time', () => {
    const state = withPower('slow_mo');
    run(state, 3);
    const t0 = state.time;
    const timer0 = state.power?.timer ?? 0;
    run(state, 60);
    expect(state.time - t0).toBeCloseTo(SLOW_MO_MULT, 2);
    expect(timer0 - (state.power?.timer ?? 0)).toBeCloseTo(1, 2);
  });

  it('balloon makes jumps float higher', () => {
    const peak = (balloon: boolean) => {
      const state = balloon ? withPower('balloon') : sandbox();
      run(state, 3);
      const y0 = state.car.y;
      let top = y0;
      run(state, 120, (frame) => {
        top = Math.min(top, state.car.y);
        return frame < 30 ? JUMP : IDLE_INPUT;
      });
      return y0 - top;
    };
    expect(peak(true)).toBeGreaterThan(peak(false) * 1.4);
  });
});

describe('set pieces', () => {
  it('an auto cannon loads the car and fires it along its angle', () => {
    const state = sandbox((b) =>
      addCannon(b, {
        x: 200,
        y: GROUND - CAR_HALF_H,
        mode: 'auto',
        angle: -0.7,
        sweep: 0,
        period: 1.8,
        power: 500,
      }),
    );
    const events = run(state, 90);
    expect(ofType(events, 'cannonEnter')).toHaveLength(1);
    const fire = ofType(events, 'cannonFire')[0];
    expect(fire.angle).toBeCloseTo(-0.7);
    expect(state.car.speed).toBeCloseTo(500 * Math.cos(-0.7));
  });

  it('a rotating cannon waits for a Jump press (or fires itself after 4 s)', () => {
    const cannon = (b: TrackBuilder) =>
      addCannon(b, {
        x: 200,
        y: GROUND - CAR_HALF_H,
        mode: 'rotate',
        angle: -0.6,
        sweep: 0.3,
        period: 1.8,
        power: 500,
      });
    const state = sandbox(cannon);
    let events = run(state, 120);
    expect(ofType(events, 'cannonEnter')).toHaveLength(1);
    expect(ofType(events, 'cannonFire')).toHaveLength(0);
    expect(state.car.surface).toBe('cannon');
    events = run(state, 2, JUMP);
    expect(ofType(events, 'cannonFire')).toHaveLength(1);

    const idle = sandbox(cannon);
    events = run(idle, 60 * 5);
    expect(ofType(events, 'cannonFire')).toHaveLength(1);
  });

  it('a flare barrel lights the dark for 4 s', () => {
    const state = sandbox((b) => addPickup(b, { kind: 'flare', x: 120, y: GROUND - CAR_HALF_H }));
    const events = run(state, 30);
    expect(ofType(events, 'flare')).toHaveLength(1);
    expect(state.flareTimer).toBeGreaterThan(FLARE_SEC - 0.5);
    run(state, 60 * 4);
    expect(state.flareTimer).toBe(0);
  });

  it('a pendulum bob in the way costs a hit', () => {
    const state = sandbox((b) =>
      b.track.pendulums.push({
        id: 999,
        pivotX: 220,
        pivotY: 120,
        length: GROUND - CAR_HALF_H - 120,
        amp: 0,
        period: 2,
        phase: 0,
        radius: 14,
        style: 'hammer',
      }),
    );
    expect(ofType(run(state, 90), 'hit')[0]?.cause).toBe('pendulum');
  });

  it('crumbling trestles shake on touch and drop away', () => {
    const state = createGame({ mode: 'ride', levelId: 'crumble_bridge', pair: ['bia', 'kavis'] });
    const crumble = state.track.crumbles[0];
    state.phase = 'ride';
    state.car.x = crumble.x0 - 30;
    state.car.y = (groundYAt(state.track, crumble.x0 - 30) ?? 0) - CAR_HALF_H;
    state.car.speed = 160;
    drainEvents(state);
    const events = run(state, 60);
    const phases = ofType(events, 'crumble')
      .filter((e) => e.crumbleId === crumble.id)
      .map((e) => e.phase);
    expect(phases).toEqual(['shake', 'fall']);
    expect(crumble.fallen).toBe(true);
    expect(groundYAt(state.track, (crumble.x0 + crumble.x1) / 2)).toBeNull();
  });

  it('a TNT plunger blows up its boulder wall; riding into a boulder costs a hit', () => {
    const blasted = sandbox((b) => {
      const wallId = addWall(b, 'boulder', 400, 60);
      addPickup(b, { kind: 'plunger', wallId, x: 150, y: GROUND - CAR_HALF_H });
    });
    let events = run(blasted, 150);
    expect(ofType(events, 'tntBlast')).toHaveLength(1);
    expect(ofType(events, 'hit')).toHaveLength(0);
    const blocked = sandbox((b) => addWall(b, 'boulder', 200, 60));
    events = run(blocked, 90);
    expect(ofType(events, 'hit')[0]?.cause).toBe('boulder');
  });

  it('holding Jump in an updraft rises; letting go falls', () => {
    const flight = (hold: boolean) => {
      const state = sandbox((b) =>
        b.track.updrafts.push({ id: 999, x0: 50, x1: 600, top: 90, bottom: GROUND }),
      );
      state.car.surface = 'air';
      state.car.y = 180;
      state.car.vy = 0;
      const events = run(state, 40, hold ? JUMP : IDLE_INPUT);
      return { y: state.car.y, events };
    };
    const held = flight(true);
    expect(held.y).toBeLessThan(180);
    expect(ofType(held.events, 'updraft')).toHaveLength(1);
    expect(flight(false).y).toBeGreaterThan(180);
  });

  it('the rolling snowball rubber-bands behind the car and costs a hit when it catches up', () => {
    const state = sandbox();
    state.snowball = { x: state.car.x - 400, y: GROUND - 34, radius: 34, speed: 150, spin: 0 };
    run(state, 2);
    expect(state.car.x - state.snowball.x).toBeLessThanOrEqual(171);
    const slow = sandbox();
    slow.snowball = { x: slow.car.x - 30, y: GROUND - 34, radius: 34, speed: 150, spin: 0 };
    const events = run(slow, 2);
    expect(ofType(events, 'snowball')[0]?.phase).toBe('hit');
    expect(ofType(events, 'hit')[0]?.cause).toBe('snowball');
  });

  it('track-switch arrows flip the junction, which lifts the car onto the upper rail', () => {
    const state = sandbox((b) => {
      const rail = addRail(b, 'upper', 300, 700, GROUND - 30, GROUND - 60, { lane: 'switch', fast: true });
      b.track.switches.push({ id: 998, x: 300, y: GROUND, railId: rail.id, up: false, initialUp: false });
      addPickup(b, { kind: 'arrow', dir: 'up', switchId: 998, x: 150, y: GROUND - CAR_HALF_H });
    });
    const events = run(state, 150);
    expect(ofType(events, 'switchFlip')).toEqual([{ type: 'switchFlip', switchId: 998, up: true }]);
    expect(state.car.surface).toBe('upper');
  });

  it('glass barriers break free while boosting, and hurt otherwise', () => {
    const plain = sandbox((b) => addWall(b, 'glass', 200, 40));
    let events = run(plain, 90);
    expect(ofType(events, 'glassSmash')).toHaveLength(1);
    expect(ofType(events, 'hit')[0]?.cause).toBe('glass');
    const boosted = sandbox((b) => addWall(b, 'glass', 200, 40));
    events = run(boosted, 90, () => {
      boosted.car.boostTimer = 0.5;
      return IDLE_INPUT;
    });
    expect(ofType(events, 'glassSmash')).toHaveLength(1);
    expect(ofType(events, 'hit')).toHaveLength(0);
  });

  it('beat rails pulse on a 4-beat bar and a ghost rail drops the car', () => {
    expect(beatAt(0)).toEqual({ beat: 0, bar: 0, solid: 'pink' });
    expect(beatAt(0.5).beat).toBe(1);
    expect(beatAt(1.99)).toMatchObject({ beat: 3, bar: 0, solid: 'pink' });
    expect(beatAt(2)).toEqual({ beat: 0, bar: 1, solid: 'cyan' });
    const pink = { id: 1, kind: 'upper' as const, x0: 0, x1: 10, y0: 0, y1: 0, beat: 'pink' as const };
    expect(railSolid(pink, 1)).toBe(true);
    expect(railSolid(pink, 2.5)).toBe(false);

    const state = sandbox((b) =>
      addRail(b, 'upper', 40, 2000, GROUND - UPPER_CLEARANCE, undefined, { beat: 'pink' }),
    );
    state.time = 1.5;
    state.car.surface = 'upper';
    state.car.railId = state.track.rails[0].id;
    state.car.y = GROUND - UPPER_CLEARANCE - CAR_HALF_H;
    const events = run(state, 70);
    const beats = ofType(events, 'beat');
    expect(beats.map((e) => e.beat).slice(0, 3)).toEqual([3, 0, 1]);
    expect(beats[1].solid).toBe('cyan');
    expect(state.car.surface).toBe('ground');
  });

  it('the air raid paints reticles, then drops crates that can be stomped', () => {
    const state = sandbox();
    state.track.raidZones.push({ x0: 0, x1: 3000 });
    const events = run(state, 60 * 4);
    expect(state.boss?.active).toBe(true);
    expect(ofType(events, 'reticle').length).toBeGreaterThan(0);
    expect(ofType(events, 'crateDrop').length).toBeGreaterThan(0);
    expect(CRATE_FALL_VY).toBeGreaterThan(0);
    const crate = state.crates.find((c) => c.landed && !c.done && c.x > state.car.x);
    if (crate) {
      state.car.surface = 'air';
      state.car.x = crate.x;
      state.car.y = crate.y - 11 - CAR_HALF_H - 3;
      state.car.vy = 150;
      const stomp = run(state, 1);
      expect(ofType(stomp, 'crateSmash')).toHaveLength(1);
    }
  });
});

describe('derby', () => {
  function finishWith(finishedRivals: number) {
    const state = createGame({ mode: 'ride', levelId: 'jungle_derby', pair: ['bia', 'kavis'] });
    expect(state.rivals).toHaveLength(5);
    const finishX = state.track.finishX ?? 0;
    state.phase = 'ride';
    state.car.x = finishX - 10;
    state.car.y = (groundYAt(state.track, finishX - 10) ?? 0) - CAR_HALF_H;
    state.rivals.forEach((rival, k) => {
      rival.x = k < finishedRivals ? finishX + 50 : finishX - 400;
      rival.finishTime = k < finishedRivals ? 1 : null;
    });
    run(state, 30);
    return state.result;
  }

  it('ranks 6 carts: Top 3 clears, 1st wins', () => {
    expect(finishWith(0)).toMatchObject({ rank: 1, cleared: true, firstPlace: true });
    expect(finishWith(2)).toMatchObject({ rank: 3, cleared: true, firstPlace: false });
    expect(finishWith(3)).toMatchObject({ rank: 4, cleared: false });
    expect(finishWith(5)).toMatchObject({ rank: 6, cleared: false });
  });
});

describe('endless parks', () => {
  /** Streams `chunks` chunks by hopping the car to the build cursor; returns the park sequence. */
  function parks(seed: number, chunks: number) {
    const state = createGame({ mode: 'endless', pair: ['bia', 'kavis'], seed });
    state.phase = 'ride';
    const endless = state.endless;
    if (!endless) throw new Error('not endless');
    const seen = new Map<number, string>();
    for (let guard = 0; endless.chunksBuilt < chunks && guard < 1000; guard++) {
      expect(state.phase).toBe('ride');
      let x = endless.cursorX - 100;
      while (groundYAt(state.track, x) === null) x -= 10;
      state.car.x = x;
      state.car.y = (groundYAt(state.track, x) ?? 0) - CAR_HALF_H;
      state.car.surface = 'ground';
      state.car.vy = 0;
      state.car.invuln = 5;
      stepGame(state, IDLE_INPUT);
      for (const zone of state.track.themeZones) seen.set(zone.x, zone.theme);
    }
    return { zones: [...seen.entries()].sort((p, q) => p[0] - q[0]).map(([, theme]) => theme), state };
  }

  it('switches park every few chunks in a seeded shuffle of all 7', () => {
    const a = parks(11, ENDLESS_CHUNKS_PER_PARK * 9);
    const b = parks(11, ENDLESS_CHUNKS_PER_PARK * 9);
    const c = parks(12, ENDLESS_CHUNKS_PER_PARK * 9);
    expect(a.zones).toEqual(b.zones);
    expect(a.zones).not.toEqual(c.zones);
    expect(new Set(a.zones.slice(0, 7))).toEqual(new Set(THEME_IDS));
    for (let k = 1; k < a.zones.length; k++) expect(a.zones[k]).not.toBe(a.zones[k - 1]);
  });
});
