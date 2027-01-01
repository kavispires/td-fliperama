import { describe, expect, it } from 'vitest';
import { type GirlStats, tallyEvent, tallyEvents, tallyRunEnd } from './stats';
import type { GameEvent } from './types';

const pop = (kind: 'standard' | 'hexagon'): GameEvent => ({
  type: 'pop',
  x: 0,
  y: 0,
  tier: 1,
  kind,
  color: 'red',
  radius: 8,
  multiplier: 1,
});

const RUN: GameEvent[] = [
  pop('standard'),
  pop('hexagon'),
  { type: 'star', count: 4 },
  { type: 'armor_break', x: 0, y: 0, radius: 8 },
  { type: 'fire', weapon: 'single' },
  { type: 'fire', weapon: 'machine_gun' },
  { type: 'pickup', pickup: 'dynamite', x: 0, y: 0 },
  { type: 'freeze' },
  { type: 'dynamite_wave' },
  { type: 'player_hit', x: 0, y: 0, reason: 'time' },
  { type: 'shield_break', x: 0, y: 0 },
  { type: 'life_up' },
  { type: 'stage_clear', bonus: 100 },
  { type: 'level_up', level: 3 },
  { type: 'level_up', level: 2 },
  { type: 'victory' },
  { type: 'game_over' },
  { type: 'ready' },
];

describe('stats tally', () => {
  it('maps each engine event to the playing girl', () => {
    const run: GirlStats = {};
    for (const event of RUN) tallyEvent(run, 'alessia', event);
    expect(run).toEqual({
      alessia: {
        popped: 2,
        hexagons: 1,
        stars: 1,
        armorBroken: 1,
        shots: 2,
        pickups: 1,
        freezes: 1,
        dynamiteWaves: 1,
        hitsTaken: 1,
        shieldsBroken: 1,
        livesEarned: 1,
        stagesCleared: 1,
        tourWins: 1,
        gamesOver: 1,
        bestPanicLevel: 3,
      },
    });
  });

  it('never counts the Demo', () => {
    const run: GirlStats = {};
    tallyEvents(run, 'bia', RUN, true);
    expect(run).toEqual({});
    tallyEvents(run, 'bia', [pop('standard')], false);
    expect(run).toEqual({ bia: { popped: 1 } });
  });

  it('keeps the Panic level reached at the end of a Panic run only', () => {
    const run: GirlStats = {};
    tallyRunEnd(run, 'liana', 'tour', 9);
    expect(run).toEqual({});
    tallyRunEnd(run, 'liana', 'panic', 1);
    tallyRunEnd(run, 'liana', 'panic', 5);
    tallyRunEnd(run, 'liana', 'panic', 2);
    expect(run).toEqual({ liana: { bestPanicLevel: 5 } });
  });
});
