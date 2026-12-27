import { describe, expect, it } from 'vitest';
import {
  DROPPED_COIN_DELAY,
  DROPPED_COIN_RADIUS,
  FIXED_DT,
  FUSION_TIME,
  INVULN_TIME,
  MINI_TURBO_CHARGE,
  OFFTRACK_LIMIT,
  RESCUE_TIME,
  SURFACE_SPEED,
} from './constants';
import { stepPickups } from './items';
import { hitKart, resolveBumps, stepKart, topSpeed } from './physics';
import { cheatWin, drainEvents, humanKart, raceResults, setPaused, skipFusion, stepRace } from './simulation';
import { findSurface, human, input, makeRace, placeAt, racing } from './testHelpers';
import { getTrack, lanePoint, makeProbe, probeTrack, sampleAhead, TRACKS, type Track } from './tracks';
import type { GameEvent, KartState, RaceState } from './types';

const idle = input();

function drive(state: RaceState, ticks: number, i = idle): GameEvent[] {
  const events: GameEvent[] = [];
  for (let t = 0; t < ticks; t++) {
    stepRace(state, i);
    events.push(...drainEvents(state));
  }
  return events;
}

describe('countdown', () => {
  it('counts 3-2-1 then GO, holding karts on the grid', () => {
    const state = makeRace();
    const k = human(state);
    const start = { x: k.x, y: k.y };
    const events = drive(state, 200, input({ accel: true }));
    const counts = events
      .filter((e) => e.type === 'countdown')
      .map((e) => (e.type === 'countdown' ? e.count : 0));
    expect(counts).toEqual([3, 2, 1]);
    expect(events.some((e) => e.type === 'go')).toBe(true);
    expect(state.phase).toBe('racing');
    expect(Math.hypot(k.x - start.x, k.y - start.y)).toBeGreaterThan(0);
  });
});

describe('boss fusion', () => {
  const showdown = () => makeRace({ mode: 'boss_showdown', trackId: 'fliperama_prism' });
  const fusionTicks = Math.round(FUSION_TIME / FIXED_DT);

  it('plays before the countdown and holds the race clock until it is done', () => {
    const state = showdown();
    expect(state.phase).toBe('fusion');
    const k = human(state);
    const start = { x: k.x, y: k.y };
    const during = drive(state, fusionTicks - 2, input({ accel: true }));
    expect(during.map((e) => e.type)).toEqual(['fusion']);
    expect(state.phase).toBe('fusion');
    expect(state.countdown).toBe(3);
    expect(state.time).toBe(0);
    expect({ x: k.x, y: k.y }).toEqual(start);
    const after = drive(state, 4 + Math.round(3 / FIXED_DT), input({ accel: true }));
    const types = after.map((e) => e.type);
    expect(types.slice(0, 2)).toEqual(['fusion_end', 'countdown']);
    expect(after.filter((e) => e.type === 'countdown').map((e) => e.type === 'countdown' && e.count)).toEqual(
      [3, 2, 1],
    );
    expect(types).toContain('go');
    expect(state.phase).toBe('racing');
  });

  it('only opens the Rainbow Showdown, not the 8-kart Prism race or other modes', () => {
    expect(makeRace({ trackId: 'fliperama_prism' }).phase).toBe('countdown');
    expect(makeRace({ mode: 'grand_prix' }).phase).toBe('countdown');
    expect(makeRace({ mode: 'time_trial' }).phase).toBe('countdown');
  });

  it('can be skipped after a second (instantly on a retry), but not while paused', () => {
    const state = showdown();
    drive(state, 30);
    expect(skipFusion(state)).toBe(false);
    expect(skipFusion(showdown(), 0)).toBe(true);
    drive(state, 40);
    setPaused(state, true);
    expect(skipFusion(state)).toBe(false);
    setPaused(state, false);
    expect(skipFusion(state)).toBe(true);
    expect(state.phase).toBe('countdown');
    expect(drainEvents(state)).toEqual([
      { type: 'fusion_end', skipped: true },
      { type: 'countdown', count: 3 },
    ]);
    expect(skipFusion(state, 0)).toBe(false);
  });

  it('still lets the SKIP cheat win the showdown', () => {
    const state = showdown();
    drive(state, 10);
    expect(cheatWin(state)).toBe(true);
    expect(state.phase).toBe('finished');
    expect(raceResults(state)[0].isHuman).toBe(true);
  });
});

describe('checkpoint-gated laps', () => {
  /** Teleports the solo kart along the track (at rest) and lets the race update its progress. */
  function visit(state: RaceState, sList: number[]) {
    const track = getTrack(state.config.trackId);
    const k = human(state);
    for (const s of sList) {
      placeAt(track, k, ((s % track.length) + track.length) % track.length);
      stepRace(state, idle);
    }
  }

  it('counts a lap per full forward loop and finishes after lap 3', () => {
    const state = racing(makeRace({ mode: 'time_trial' }));
    const track = getTrack('soccer_pitch');
    const steps: number[] = [];
    for (let s = 2; s < track.length * 3 + 40; s += 16) steps.push(s);
    visit(state, steps);
    const k = human(state);
    expect(k.lap).toBe(4);
    expect(k.finished).toBe(true);
    expect(k.lapTimesMs).toHaveLength(3);
  });

  it('rejects a lap driven in reverse', () => {
    const state = racing(makeRace({ mode: 'time_trial' }));
    const track = getTrack('soccer_pitch');
    visit(state, [2]);
    expect(human(state).lap).toBe(1);
    const steps: number[] = [];
    for (let s = track.length - 4; s > -track.length * 2; s -= 16) steps.push(s);
    visit(state, steps);
    expect(human(state).lap).toBe(1);
  });

  it('ignores a shortcut that skips most checkpoints', () => {
    const state = racing(makeRace({ mode: 'time_trial' }));
    const track = getTrack('soccer_pitch');
    visit(state, [2, 40, track.length * 0.5, track.length * 0.9, track.length - 4, track.length + 4]);
    expect(human(state).lap).toBe(1);
  });

  it('ranks karts by continuous race progress', () => {
    const state = racing(makeRace());
    const track = getTrack('soccer_pitch');
    state.karts.forEach((k, i) => {
      placeAt(track, k, 100 + i * 20, ((i % 3) - 1) * 0.5);
    });
    stepRace(state, idle);
    const order = [...state.karts].sort((a, b) => a.rank - b.rank).map((k) => k.id);
    expect(order).toEqual([...state.karts].reverse().map((k) => k.id));
  });
});

describe('surfaces', () => {
  function cruise(
    surface: 'road' | 'offroad_light' | 'offroad_heavy',
    trackId: 'soccer_pitch' | 'frost_ring_arena',
  ) {
    const state = racing(makeRace({ mode: 'time_trial', trackId }));
    const track = getTrack(trackId);
    const k = human(state);
    const spot = surface === 'road' ? { s: 40, lateral: 0 } : findSurface(trackId, surface);
    placeAt(track, k, spot.s, spot.lateral);
    const hold = { x: k.x, y: k.y };
    for (let t = 0; t < 360; t++) {
      stepKart(state, k, input({ accel: true }), track, FIXED_DT);
      k.x = hold.x;
      k.y = hold.y;
    }
    return k.speed / topSpeed(state, k);
  }

  it('caps speed on light and heavy off-road', () => {
    expect(cruise('road', 'soccer_pitch')).toBeGreaterThan(0.97);
    expect(cruise('offroad_light', 'soccer_pitch')).toBeCloseTo(SURFACE_SPEED.offroad_light, 2);
    expect(cruise('offroad_heavy', 'soccer_pitch')).toBeCloseTo(SURFACE_SPEED.offroad_heavy, 2);
  });

  it('boost pads boost, jump strips launch, oil spins without losing coins', () => {
    const state = racing(makeRace({ mode: 'time_trial', trackId: 'amethyst_rift' }));
    const track = getTrack('amethyst_rift');
    const k = human(state);
    const boost = findSurface('amethyst_rift', 'boost');
    placeAt(track, k, boost.s, boost.lateral);
    stepKart(state, k, input({ accel: true }), track, FIXED_DT);
    expect(k.boostTimer).toBeGreaterThan(0);
    expect(k.speed).toBeGreaterThan(topSpeed(state, { ...k, boostTimer: 0 }));

    const jump = findSurface('amethyst_rift', 'jump');
    placeAt(track, k, jump.s, jump.lateral);
    k.boostTimer = 0;
    stepKart(state, k, input({ accel: true }), track, FIXED_DT);
    stepKart(state, k, input({ accel: true }), track, FIXED_DT);
    expect(k.z).toBeGreaterThan(0);

    const cafe = racing(makeRace({ mode: 'time_trial', trackId: 'espresso_boulevard' }));
    const ck = human(cafe);
    const oil = findSurface('espresso_boulevard', 'oil');
    placeAt(getTrack('espresso_boulevard'), ck, oil.s, oil.lateral);
    ck.coins = 5;
    stepKart(cafe, ck, input({ accel: true }), getTrack('espresso_boulevard'), FIXED_DT);
    expect(ck.spinTimer).toBeGreaterThan(0);
    expect(ck.coins).toBe(5);
  });

  it('ice keeps the slide going longer than road', () => {
    const slip = (onIce: boolean) => {
      const state = racing(makeRace({ mode: 'time_trial', trackId: 'frost_ring_arena' }));
      const track = getTrack('frost_ring_arena');
      const k = human(state);
      const spot = onIce ? findSurface('frost_ring_arena', 'ice') : findSurface('frost_ring_arena', 'road');
      placeAt(track, k, spot.s, spot.lateral);
      const hold = { x: k.x, y: k.y };
      k.speed = 120;
      k.vx = Math.cos(k.angle) * 120;
      k.vy = Math.sin(k.angle) * 120;
      k.angle += 0.6;
      stepKart(state, k, input({ accel: true }), track, FIXED_DT * 6);
      k.x = hold.x;
      k.y = hold.y;
      const fx = Math.cos(k.angle);
      const fy = Math.sin(k.angle);
      return Math.abs(k.vx * -fy + k.vy * fx);
    };
    expect(slip(true)).toBeGreaterThan(slip(false) * 1.5);
  });

  it('walls bounce the kart back onto the road', () => {
    const state = racing(makeRace({ mode: 'time_trial', trackId: 'espresso_boulevard' }));
    const track = getTrack('espresso_boulevard');
    const k = human(state);
    placeAt(track, k, 300, 0.7);
    k.angle += Math.PI / 2;
    k.speed = 120;
    k.vx = Math.cos(k.angle) * 120;
    k.vy = Math.sin(k.angle) * 120;
    const events: GameEvent[] = [];
    for (let t = 0; t < 60; t++) {
      stepKart(state, k, input({ accel: true }), track, FIXED_DT);
      events.push(...drainEvents(state));
    }
    expect(events.some((e) => e.type === 'wall')).toBe(true);
    expect(probeTrack(track, k.x, k.y, makeProbe()).surface).not.toBe('wall');
  });
});

describe('drift mini-turbo', () => {
  function driftFor(seconds: number) {
    const state = racing(makeRace({ mode: 'time_trial' }));
    const track = getTrack('soccer_pitch');
    const k = human(state);
    placeAt(track, k, 40);
    k.speed = 110;
    stepKart(state, k, input({ accel: true, steer: 1, drift: true, driftPressed: true }), track, FIXED_DT);
    const ticks = Math.round(seconds / FIXED_DT);
    for (let t = 0; t < ticks; t++) {
      const hold = { x: k.x, y: k.y };
      stepKart(state, k, input({ accel: true, steer: 0.5, drift: true }), track, FIXED_DT);
      k.x = hold.x;
      k.y = hold.y;
    }
    expect(k.driftDir).toBe(1);
    stepKart(state, k, input({ accel: true }), track, FIXED_DT);
    return { k, events: drainEvents(state) };
  }

  it('releasing a long drift fires a mini-turbo', () => {
    const { k, events } = driftFor(MINI_TURBO_CHARGE + 0.3);
    expect(events.some((e) => e.type === 'drift_spark')).toBe(true);
    expect(events.some((e) => e.type === 'mini_turbo')).toBe(true);
    expect(k.boostTimer).toBeGreaterThan(0);
  });

  it('a short drift gives nothing', () => {
    const { k, events } = driftFor(MINI_TURBO_CHARGE - 0.5);
    expect(events.some((e) => e.type === 'mini_turbo')).toBe(false);
    expect(k.boostTimer).toBe(0);
  });
});

describe('bumps', () => {
  function collide(lightCoins: number) {
    const state = racing(makeRace());
    const track = getTrack('soccer_pitch');
    const light = state.karts.find((k) => k.racerId === 'bia');
    const heavy = state.karts.find((k) => k.racerId === 'kavis');
    if (!light || !heavy) throw new Error('missing karts');
    light.stats = { ...light.stats, weight: 1 };
    heavy.stats = { ...heavy.stats, weight: 5 };
    placeAt(track, light, 200, 0);
    placeAt(track, heavy, 200, 0);
    heavy.x = light.x + 8;
    heavy.y = light.y;
    light.vx = 60;
    heavy.vx = -60;
    light.coins = lightCoins;
    for (const k of state.karts)
      if (k !== light && k !== heavy) placeAt(track, k, 600 + state.karts.indexOf(k) * 30);
    resolveBumps(state);
    return { state, light, heavy };
  }

  it('never spins either kart, even with 0 coins, and shoves the lighter one farther', () => {
    const { state, light, heavy } = collide(0);
    expect(light.spinTimer).toBe(0);
    expect(heavy.spinTimer).toBe(0);
    expect(light.coins).toBe(0);
    expect(drainEvents(state).some((e) => e.type === 'spin' || e.type === 'hit')).toBe(false);
    expect(Math.abs(light.vx - 60)).toBeGreaterThan(Math.abs(heavy.vx + 60));
  });

  it('a Star makes the kart heavier, but still never spins the one it bumps', () => {
    const state = racing(makeRace());
    const track = getTrack('soccer_pitch');
    const [a, b] = state.karts;
    placeAt(track, a, 200, 0);
    placeAt(track, b, 200, 0);
    b.x = a.x + 8;
    a.vx = 60;
    b.vx = -60;
    a.starTimer = 3;
    b.coins = 5;
    for (const k of state.karts.slice(2)) placeAt(track, k, 600 + state.karts.indexOf(k) * 30);
    resolveBumps(state);
    expect(b.spinTimer).toBe(0);
    expect(b.coins).toBe(5);
    expect(b.vx).toBeGreaterThan(0);
  });
});

describe('item hits knock coxinhas loose', () => {
  function hit(coins: number) {
    const state = racing(makeRace({ mode: 'time_trial' }));
    const track = getTrack('soccer_pitch');
    const k = human(state);
    placeAt(track, k, 200, 0);
    k.coins = coins;
    const before = state.coins.length;
    hitKart(state, k, 'banana');
    return { state, k, dropped: state.coins.slice(before) };
  }

  it('drops 3 in a triangle around the kart that anyone can grab after a moment', () => {
    const { state, k, dropped } = hit(5);
    expect(k.coins).toBe(2);
    expect(dropped).toHaveLength(3);
    const angles = dropped.map((c) => {
      expect(Math.hypot(c.x - k.x, c.y - k.y)).toBeCloseTo(DROPPED_COIN_RADIUS, 5);
      return Math.atan2(c.y - k.y, c.x - k.x);
    });
    for (let i = 0; i < 3; i++) {
      const d = angles[(i + 1) % 3] - angles[i];
      const gap = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
      expect(gap).toBeCloseTo((Math.PI * 2) / 3, 5);
    }

    // Too soon to scoop back up, then up for grabs.
    k.x = dropped[0].x;
    k.y = dropped[0].y;
    stepPickups(state, FIXED_DT);
    expect(k.coins).toBe(2);
    state.time += DROPPED_COIN_DELAY;
    stepPickups(state, FIXED_DT);
    expect(k.coins).toBe(3);
  });

  it('drops only the coxinhas the kart has', () => {
    expect(hit(2).dropped).toHaveLength(2);
    expect(hit(0).dropped).toHaveLength(0);
  });
});

describe('void rescue', () => {
  it('fishes the kart out, drops coins and puts it back on safe road with invulnerability', () => {
    const state = racing(makeRace({ mode: 'time_trial', trackId: 'amethyst_rift' }));
    const track = getTrack('amethyst_rift');
    const k = human(state);
    const gap = findSurface('amethyst_rift', 'void');
    placeAt(track, k, gap.s - 120, 0);
    stepKart(state, k, idle, track, FIXED_DT);
    placeAt(track, k, gap.s, gap.lateral);
    k.coins = 5;
    const events = drive(state, 1, idle);
    expect(events.some((e) => e.type === 'rescue')).toBe(true);
    expect(k.coins).toBe(3);
    const after = drive(state, Math.ceil(RESCUE_TIME / FIXED_DT) + 1, idle);
    expect(after.some((e) => e.type === 'rescue_done')).toBe(true);
    const probe = probeTrack(track, k.x, k.y, makeProbe());
    expect(['road', 'finish', 'ice']).toContain(probe.surface);
    expect(k.invulnTimer).toBeGreaterThan(INVULN_TIME - 0.1);
    // Never respawned between a jump strip and its gap.
    for (let d = 4; d <= 70; d += 4) {
      const i = sampleAhead(track, probe.sample, d);
      expect(probeTrack(track, track.sx[i], track.sy[i], makeProbe()).surface).not.toBe('void');
    }
  });
});

describe('off-track dog rescue', () => {
  /** Walks `k` through `path` a tick at a time; returns the deepest grass reached before any rescue. */
  function walk(state: RaceState, k: KartState, track: Track, path: { x: number; y: number }[]) {
    const probe = makeProbe();
    let deepest = 0;
    for (const p of path) {
      k.prevX = k.x;
      k.prevY = k.y;
      k.x = p.x;
      k.y = p.y;
      stepKart(state, k, idle, track, FIXED_DT);
      if (k.rescueTimer > 0) break;
      deepest = Math.max(deepest, probeTrack(track, k.x, k.y, probe).edgeDist);
    }
    return deepest;
  }

  /** Straight out from the road edge at `s`, `depth` px onto the grass on `side`. */
  function outward(track: Track, s: number, side: number, depth: number) {
    const hw = lanePoint(track, s, 1);
    const c = lanePoint(track, s, 0);
    const half = Math.hypot(hw.x - c.x, hw.y - c.y);
    const path: { x: number; y: number }[] = [];
    for (let d = 0; d <= half + depth; d += 4) path.push(lanePoint(track, s, (side * d) / half));
    return path;
  }

  function setup(trackId: 'soccer_pitch' | 'marigold_hollow') {
    const state = racing(makeRace({ mode: 'time_trial', trackId }));
    const track = getTrack(trackId);
    const k = human(state);
    return { state, track, k };
  }

  it('lets you roam about 10 m onto the grass, then the dog brings you back where you left', () => {
    const { state, track, k } = setup('soccer_pitch');
    const spot = findSurface('soccer_pitch', 'offroad_heavy');
    const side = Math.sign(spot.lateral);
    placeAt(track, k, spot.s, 0);
    stepKart(state, k, idle, track, FIXED_DT);
    const deepest = walk(state, k, track, outward(track, spot.s, side, OFFTRACK_LIMIT + 40));
    expect(k.rescueTimer).toBeGreaterThan(0);
    expect(deepest).toBeGreaterThan(OFFTRACK_LIMIT - 8);
    drive(state, Math.ceil(RESCUE_TIME / FIXED_DT) + 1, idle);
    const back = probeTrack(track, k.x, k.y, makeProbe());
    expect(back.edgeDist).toBeLessThanOrEqual(0);
    expect(Math.abs(track.s[back.sample] - spot.s)).toBeLessThan(40);
  });

  it('leaves a kart alone running along the shoulder within the limit', () => {
    const { state, track, k } = setup('soccer_pitch');
    const spot = findSurface('soccer_pitch', 'offroad_heavy');
    const side = Math.sign(spot.lateral);
    placeAt(track, k, spot.s, 0);
    stepKart(state, k, idle, track, FIXED_DT);
    const path = outward(track, spot.s, side, OFFTRACK_LIMIT - 20);
    const end = path[path.length - 1];
    const back = outward(track, spot.s + 60, side, OFFTRACK_LIMIT - 20).reverse();
    for (let t = 1; t <= 15; t++) {
      const b = back[0];
      path.push({ x: end.x + ((b.x - end.x) * t) / 15, y: end.y + ((b.y - end.y) * t) / 15 });
    }
    walk(state, k, track, [...path, ...back]);
    expect(k.rescueTimer).toBe(0);
  });

  it('sends a player who cuts a hairpin infield back, but not a CPU on its racing line', () => {
    const track = getTrack('marigold_hollow');
    // The narrowest grass between two stretches of road that are far apart along the track.
    let best = { d: Infinity, a: 0, b: 0, side: 1 };
    for (let a = 0; a < track.length; a += 8) {
      for (let gap = 250; gap < track.length / 2; gap += 8) {
        for (const side of [1, -1]) {
          const p = lanePoint(track, a, side);
          const q = lanePoint(track, (a + gap) % track.length, side);
          const d = Math.hypot(p.x - q.x, p.y - q.y);
          if (d < best.d) best = { d, a, b: (a + gap) % track.length, side };
        }
      }
    }
    const from = lanePoint(track, best.a, best.side * 0.9);
    const to = lanePoint(track, best.b, best.side * 0.9);
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 4);
    const path = Array.from({ length: steps + 1 }, (_, t) => ({
      x: from.x + ((to.x - from.x) * t) / steps,
      y: from.y + ((to.y - from.y) * t) / steps,
    }));

    const run = (pick: (state: RaceState) => KartState) => {
      const state = racing(makeRace({ mode: 'single_race', trackId: 'marigold_hollow' }));
      const k = pick(state);
      placeAt(track, k, best.a, best.side * 0.9);
      stepKart(state, k, idle, track, FIXED_DT);
      walk(state, k, track, path);
      return k.rescueTimer > 0;
    };
    expect(run(human)).toBe(true);
    expect(run((state) => state.karts.find((x) => !x.isHuman) as KartState)).toBe(false);
  });
});

describe('wrong way', () => {
  it('warns after driving backwards for a moment', () => {
    const state = racing(makeRace({ mode: 'time_trial' }));
    const track = getTrack('soccer_pitch');
    const k = human(state);
    placeAt(track, k, 400);
    k.angle += Math.PI;
    const events = drive(state, 120, input({ accel: true }));
    expect(events.some((e) => e.type === 'wrong_way')).toBe(true);
  });
});

describe('road crossings', () => {
  /** Where Coconut Boardwalk's inner route (branch) crosses the outer route (main loop) in an X. */
  function crossing(track: Track): { from: number; at: number; to: number } {
    const b = track.branches[0];
    let best = { k: -1, d: Number.POSITIVE_INFINITY };
    for (let k = b.start + 60; k < b.start + b.count - 60; k++)
      for (let i = 0; i < track.count; i++) {
        // The X, not the fork or join: the two roads meet far apart in lap distance.
        if (Math.abs(track.s[k] - track.s[i]) < 200) continue;
        const d = Math.hypot(track.sx[k] - track.sx[i], track.sy[k] - track.sy[i]);
        if (d < best.d) best = { k, d };
      }
    return { from: best.k - 50, at: best.k, to: best.k + 20 };
  }

  it('keeps a kart on the road it is driving through the X', () => {
    const state = racing(makeRace({ mode: 'time_trial', trackId: 'coconut_boardwalk' }));
    const track = getTrack('coconut_boardwalk');
    const k = human(state);
    const x = crossing(track);
    const probe = makeProbe();
    // Without a memory of the road, the crossing point reads as the main loop.
    expect(track.branch[probeTrack(track, track.sx[x.at], track.sy[x.at], probe).sample]).toBe(-1);
    let lastS = -1;
    k.roadSample = -1;
    for (let i = x.from; i <= x.to; i++) {
      k.x = k.prevX = track.sx[i];
      k.y = k.prevY = track.sy[i];
      k.angle = k.prevAngle = Math.atan2(track.ty[i], track.tx[i]);
      k.speed = 0;
      stepRace(state, idle);
      expect(track.branch[k.roadSample]).toBe(0);
      expect(k.trackS).toBeGreaterThanOrEqual(lastS);
      lastS = k.trackS;
    }
  });
});

describe('flyover ramp', () => {
  it('flies over the middle road to the landing point whatever the steering', () => {
    const state = racing(makeRace({ mode: 'time_trial', trackId: 'morro_sprint', cc: '150cc' }));
    const track = getTrack('morro_sprint');
    const k = human(state);
    const f = track.flyovers[0];
    placeAt(track, k, f.from - 50);
    k.speed = 120;
    const events: GameEvent[] = [];
    let flew = false;
    for (let t = 0; t < 240 && !(flew && !k.flight); t++) {
      events.push(...drive(state, 1, input({ accel: true, steer: -1 })));
      flew ||= k.flight !== null;
    }
    expect(flew).toBe(true);
    expect(events.some((e) => e.type === 'rescue')).toBe(false);
    const land = lanePoint(track, f.to, 0);
    expect(Math.hypot(k.x - land.x, k.y - land.y)).toBeLessThan(track.hw[0] + 8);
    expect(track.branch[k.roadSample]).toBe(-1);
    expect(Math.abs(k.trackS - f.to)).toBeLessThan(40);
  });
});

describe('cheatWin', () => {
  it('wins the race on the spot', () => {
    const state = racing(makeRace());
    drive(state, 30);
    expect(cheatWin(state)).toBe(true);
    expect(state.phase).toBe('finished');
    expect(humanKart(state)?.rank).toBe(1);
    expect(raceResults(state)[0].isHuman).toBe(true);
    expect(cheatWin(state)).toBe(false);
  });

  it('does nothing in Time Trial', () => {
    expect(cheatWin(racing(makeRace({ mode: 'time_trial' })))).toBe(false);
  });
});

describe('grid', () => {
  it('starts the player 5th of 8, behind the boss 1v1, solo in Time Trial with 3 mushrooms', () => {
    expect(human(makeRace()).rank).toBe(5);
    const boss = makeRace({ mode: 'boss_showdown', trackId: 'fliperama_prism' });
    expect(boss.karts).toHaveLength(2);
    expect(boss.karts.find((k) => k.isBoss)?.racerId).toBe(TRACKS.fliperama_prism.ownerId);
    const tt = makeRace({ mode: 'time_trial', mushrooms: 3 });
    expect(tt.karts).toHaveLength(1);
    expect(human(tt).heldItem).toBe('mushroom');
    expect(human(tt).itemCount).toBe(2);
    expect(tt.boxes).toHaveLength(0);
  });
});
