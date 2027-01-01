import { describe, expect, it } from 'vitest';
import { type KartStatBook, recordLapTimes, type StatDriver, statDriver, tallyEvent } from './stats';
import { makeRace } from './testHelpers';
import type { GameEvent } from './types';

const driver: StatDriver = { kartId: 'p1', racerId: 'kavis', mode: 'single_race', field: 8 };

function tally(events: GameEvent[], who = driver): KartStatBook {
  const run: KartStatBook = {};
  for (const event of events) tallyEvent(run, who, event);
  return run;
}

describe('stats tally', () => {
  it('maps the human kart’s events to stats', () => {
    const run = tally([
      { type: 'hop', kartId: 'p1' },
      { type: 'drift_spark', kartId: 'p1' },
      { type: 'mini_turbo', kartId: 'p1' },
      { type: 'jump', kartId: 'p1' },
      { type: 'rescue', kartId: 'p1' },
      { type: 'wall', kartId: 'p1' },
      { type: 'wrong_way', kartId: 'p1' },
      { type: 'item_box', kartId: 'p1' },
      { type: 'item_got', kartId: 'p1', item: 'mushroom' },
      { type: 'item_use', kartId: 'p1', item: 'mushroom' },
      { type: 'hit', kartId: 'p1', cause: 'shell' },
      { type: 'spin', kartId: 'p1' },
      { type: 'coin', kartId: 'p1' },
      { type: 'coin', kartId: 'p1' },
      { type: 'coins_lost', kartId: 'p1', count: 3 },
      { type: 'rojao_start', kartId: 'p1' },
      { type: 'lap', kartId: 'p1', lap: 2, final: false, lapMs: 31000 },
      { type: 'lap', kartId: 'p1', lap: 3, final: true, lapMs: 29500 },
      { type: 'finish', kartId: 'p1', rank: 2, timeMs: 90000 },
    ]);
    expect(run).toEqual({
      kavis: {
        hops: 1,
        driftSparks: 1,
        miniTurbos: 1,
        jumps: 1,
        rescues: 1,
        wallHits: 1,
        wrongWays: 1,
        itemBoxes: 1,
        itemsUsed: 1,
        hitsTaken: 1,
        spins: 1,
        coins: 2,
        coinsLost: 3,
        laps: 3,
        bestLapMs: 29500,
        races: 1,
        podiums: 1,
        bestRank: 2,
      },
    });
  });

  it('ignores CPU karts', () => {
    expect(
      tally([
        { type: 'hop', kartId: 'cpu1' },
        { type: 'finish', kartId: 'cpu1', rank: 1, timeMs: 80000 },
      ]),
    ).toEqual({});
  });

  it('credits a Rainbow Showdown win, and only a 1v1 win is a podium there', () => {
    const boss = { ...driver, mode: 'boss_showdown' as const, field: 2 };
    expect(tally([{ type: 'finish', kartId: 'p1', rank: 1, timeMs: 1 }], boss).kavis).toMatchObject({
      wins: 1,
      podiums: 1,
      rainbowWins: 1,
    });
    expect(
      tally([{ type: 'finish', kartId: 'p1', rank: 2, timeMs: 1 }], boss).kavis?.podiums,
    ).toBeUndefined();
    expect(tally([{ type: 'finish', kartId: 'p1', rank: 1, timeMs: 1 }]).kavis?.rainbowWins).toBeUndefined();
  });

  it('a solo Time Trial counts the race and laps but no placing', () => {
    const trial = { ...driver, mode: 'time_trial' as const, field: 1 };
    const run = tally([{ type: 'finish', kartId: 'p1', rank: 1, timeMs: 1 }], trial);
    expect(run.kavis).toEqual({ races: 1, laps: 1 });
  });

  it('the final lap (no lap event) still sets the best lap', () => {
    const run: KartStatBook = {};
    tallyEvent(run, driver, { type: 'lap', kartId: 'p1', lap: 2, final: false, lapMs: 30000 });
    recordLapTimes(run, 'kavis', [30000, 31000, 28000]);
    expect(run.kavis?.bestLapMs).toBe(28000);
  });

  it('credits the human kart, never the demo (autopilot)', () => {
    const race = makeRace({ playerRacer: 'bia', cpuRacers: ['kavis'] });
    expect(statDriver(race)).toMatchObject({ racerId: 'bia', mode: 'single_race', field: 2 });
    expect(statDriver(makeRace({ autopilot: true }))).toBeNull();
  });
});
