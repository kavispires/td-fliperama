import { describe, expect, it } from 'vitest';
import { DEFAULT_HORDE_OPTIONS } from './hordeOptions';
import { countsForStats, type HeroBook, MULTI_KILL, tallyClear, tallyEvent, tallyStart } from './stats';
import type { GameEvent } from './types';

const kill = (multi: number, boss = false): GameEvent => ({
  type: 'kill',
  x: 0,
  y: 0,
  bottom: 0,
  facing: 1,
  kind: 'piacava',
  goo: '#0f0',
  gibs: [],
  elite: boss,
  boss,
  size: 10,
  multi,
  score: 10,
});

describe('tallyEvent', () => {
  it('maps engine events to the friend playing', () => {
    const run: HeroBook = {};
    const events: GameEvent[] = [
      ...[1, 2, 3, 4, MULTI_KILL, MULTI_KILL + 1].map((multi) => kill(multi)),
      { type: 'boss_defeated', bossId: 'yvolanda', x: 0, y: 0 },
      { type: 'shot', shot: 'smg', x: 0, y: 0, angle: 0, crit: true },
      { type: 'shot', shot: 'smg', x: 0, y: 0, angle: 0, crit: false },
      { type: 'shot_down', x: 0, y: 0 },
      { type: 'player_hurt', hp: 10, lost: 3 },
      { type: 'player_hurt', hp: 8, lost: 2 },
      { type: 'player_down' },
      { type: 'dash' },
      { type: 'bomb', x: 0 },
      { type: 'pickup', kind: 'health', full: false },
      { type: 'pickup', kind: 'tonic', full: true },
      { type: 'crate_break', x: 0, y: 0 },
      { type: 'cage_break', characterId: 'bia', x: 0 },
      { type: 'rescue', characterId: 'bia' },
      { type: 'checkpoint', due: 1 },
      { type: 'explosion', x: 0, y: 0, radius: 10, chain: false },
      { type: 'stage_clear', stageIndex: 0, score: 500, time: 60, rescued: null },
    ];
    for (const event of events) tallyEvent(run, 'kavis', event);
    expect(run).toEqual({
      kavis: {
        kills: 6,
        multiKills: 1,
        bossKills: 1,
        shots: 2,
        crits: 1,
        shotDowns: 1,
        damageTaken: 5,
        downs: 1,
        dashes: 1,
        bombs: 1,
        pickups: 2,
        crates: 1,
        cages: 1,
        rescues: 1,
        ambushes: 1,
      },
    });
  });

  it('counts campaign starts and clears, keeping the best score', () => {
    const run: HeroBook = {};
    tallyStart(run, 'kavis');
    tallyClear(run, 'kavis', 800);
    tallyStart(run, 'kavis');
    tallyClear(run, 'kavis', 300);
    expect(run.kavis).toEqual({ stagesPlayed: 2, stagesCleared: 2, bestScore: 800 });
  });

  it('never counts the Demo or a cheat horde', () => {
    expect(countsForStats({})).toBe(true);
    expect(countsForStats({ hordeOptions: DEFAULT_HORDE_OPTIONS })).toBe(true);
    expect(countsForStats({}, true)).toBe(false);
    expect(countsForStats({ hordeOptions: { ...DEFAULT_HORDE_OPTIONS, hero: 'mighty' } })).toBe(false);
    expect(countsForStats({ hordeOptions: { ...DEFAULT_HORDE_OPTIONS, hearts: 'cant_die' } })).toBe(false);
  });
});
