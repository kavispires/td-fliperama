import { describe, expect, it } from 'vitest';
import { FINAL_BOSS_ID } from './characters';
import { type HeroStatBook, tallyEvent, tallyWin } from './stats';
import type { GameEvent } from './types';

describe('hero stats tally', () => {
  it('maps fight events to the hero', () => {
    const run: HeroStatBook = {};
    const events: GameEvent[] = [
      { type: 'fight' },
      { type: 'shot', kind: 'fire' },
      { type: 'crit', x: 0, y: 0 },
      { type: 'boss_hit', damage: 7, x: 0, y: 0, source: 'shot' },
      { type: 'stomp', x: 0, y: 0, spin: false },
      { type: 'boss_hit', damage: 5, x: 0, y: 0, source: 'stomp' },
      { type: 'clink', x: 0, y: 0 },
      { type: 'block_pop', x: 0, y: 0 },
      { type: 'power_up', kind: 'yakult', tier: 'big' },
      { type: 'bonus', points: 500, x: 0, y: 0 },
      { type: 'bonus', points: 500, x: 0, y: 0 },
      { type: 'star_smash', x: 0, y: 0 },
      { type: 'player_hurt', tier: 'small' },
      { type: 'player_hurt', tier: 'ko' },
      { type: 'ko' },
      { type: 'victory', noHit: true },
      { type: 'jump', spin: false },
    ];
    for (const event of events) tallyEvent(run, 'kavis', event);
    expect(run).toEqual({
      kavis: {
        battles: 1,
        shots: 1,
        crits: 1,
        bossDamage: 12,
        stomps: 1,
        clinks: 1,
        blocksPopped: 1,
        powerUps: 1,
        bonusPoints: 1000,
        starSmashes: 1,
        damageTaken: 2,
        kos: 1,
        bossDefeats: 1,
        noHitWins: 1,
      },
    });
  });

  it('wins keep the fastest time and count castle wins; Phase 4 retries set no time', () => {
    const run: HeroStatBook = {};
    tallyWin(run, { heroId: 'bia', bossId: 'didigo', slot: 1, seed: 1 }, 80.5);
    tallyWin(run, { heroId: 'bia', bossId: 'didigo', slot: 1, seed: 1 }, 95);
    tallyWin(run, { heroId: 'bia', bossId: FINAL_BOSS_ID, slot: 9, seed: 1, startPhase: 4 }, 20);
    expect(run.bia).toEqual({ fastestWinMs: 80500, finalBossWins: 1 });
  });
});
