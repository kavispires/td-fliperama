import { describe, expect, it } from 'vitest';
import { applyClear, newSave } from '../games/boss-battles/src/engine/overworld';
import { campaignProgress as bossBattles } from '../games/boss-battles/src/progress';
import { STORAGE_KEY as BOSS_BATTLES_KEY } from '../games/boss-battles/src/state/useSaveStore';
import { campaignProgress as flavianeMugs } from '../games/flaviane-mugs/src/progress';
import { STORAGE_KEY as FLAVIANE_MUGS_KEY } from '../games/flaviane-mugs/src/state/useSaveStore';
import { campaignProgress as girlsPop } from '../games/girls-pop/src/progress';
import { STORAGE_KEY as GIRLS_POP_KEY } from '../games/girls-pop/src/state/useSaveStore';
import { BOSS_STAGE, STAGE_COUNT as LEAGUE_STAGES } from '../games/josistas/src/engine/stages';
import { campaignProgress as josistas } from '../games/josistas/src/progress';
import { STORAGE_KEY as JOSISTAS_KEY } from '../games/josistas/src/state/useSaveStore';
import { campaignProgress as kabum } from '../games/kabum/src/progress';
import { STORAGE_KEY as KABUM_KEY } from '../games/kabum/src/state/useSaveStore';
import { campaignProgress as metralhadores } from '../games/metralhadores/src/progress';
import { STORAGE_KEY as METRALHADORES_KEY } from '../games/metralhadores/src/state/useSaveStore';
import { LEVEL_IDS as ROLIMA_RIDE_IDS } from '../games/rolima-express/src/engine/levels';
import { PROGRESS_RIDE_IDS, campaignProgress as rolimaExpress } from '../games/rolima-express/src/progress';
import { STORAGE_KEY as ROLIMA_KEY } from '../games/rolima-express/src/state/useSaveStore';
import { rosterFighterIds } from '../games/td-fight/src/engine/fighters';
import { campaignProgress as tdFight } from '../games/td-fight/src/progress';
import { STORAGE_KEY as TD_FIGHT_KEY } from '../games/td-fight/src/state/useSaveStore';
import { CUP_IDS } from '../games/td-kart/src/engine/tracks';
import { PROGRESS_CUP_IDS, campaignProgress as tdKart } from '../games/td-kart/src/progress';
import { STORAGE_KEY as TD_KART_KEY } from '../games/td-kart/src/state/useSaveStore';
import { games } from './games';
import { PROGRESS_SOURCES } from './progress';

const fraction = (value: { fraction: number } | null) => value?.fraction;

describe('hub progress sources', () => {
  it('covers every game on the hub with its real save key', () => {
    const visible = games.filter((game) => !game.hidden).map((game) => game.id);
    const registered = games.map((game) => game.id);
    // Hidden games may keep a source ready for when they reach the hub.
    expect(Object.keys(PROGRESS_SOURCES)).toEqual(expect.arrayContaining(visible));
    for (const id of Object.keys(PROGRESS_SOURCES)) expect(registered).toContain(id);
    expect(
      Object.fromEntries(Object.entries(PROGRESS_SOURCES).map(([id, source]) => [id, source.key])),
    ).toEqual({
      'td-fight': TD_FIGHT_KEY,
      'girls-pop': GIRLS_POP_KEY,
      kabum: KABUM_KEY,
      josistas: JOSISTAS_KEY,
      'td-kart': TD_KART_KEY,
      'boss-battles': BOSS_BATTLES_KEY,
      metralhadores: METRALHADORES_KEY,
      'flaviane-mugs': FLAVIANE_MUGS_KEY,
      'rolima-express': ROLIMA_KEY,
    });
  });

  it('hides the bar without a save or before any progress', () => {
    for (const source of Object.values(PROGRESS_SOURCES)) {
      expect(source.campaignProgress(null)).toBeNull();
      expect(source.campaignProgress({})).toBeNull();
    }
    expect(kabum({ campaign: { cleared: 0 } })).toBeNull();
  });
});

describe('campaignProgress', () => {
  it('TD Fight counts recruits plus the boss, with a longer ladder in the Extended Roster', () => {
    const [player, a, b] = rosterFighterIds('classic');
    expect(fraction(tdFight({ playerId: player, unlockedIds: [player, a, b] }))).toBeCloseTo(2 / 9);
    expect(
      fraction(tdFight({ rosterMode: 'extended', playerId: player, unlockedIds: [player, a, b] })),
    ).toBeCloseTo(2 / 12);
    expect(tdFight({ playerId: player, unlockedIds: [player], bossDefeated: true })).toEqual({
      fraction: 1,
      complete: true,
    });
  });

  it('Girls Pop! adds up the three Tours, reading older Classic-only saves too', () => {
    const state = {
      completedTours: ['classic'],
      furthestStageByTour: { classic: 9, encore: 4, superstar: 0 },
    };
    expect(fraction(girlsPop(state))).toBeCloseTo(14 / 30);
    expect(fraction(girlsPop({ furthestStage: 5, toursCompleted: 0 }))).toBeCloseTo(5 / 30);
    expect(fraction(girlsPop({ furthestStage: 9, toursCompleted: 1 }))).toBeCloseTo(10 / 30);
    expect(girlsPop({ completedTours: ['classic', 'encore', 'superstar'] })?.complete).toBe(true);
  });

  it('Kabum! counts Campaign stages cleared', () => {
    expect(fraction(kabum({ campaign: { cleared: 4 } }))).toBeCloseTo(4 / 20);
    expect(kabum({ campaign: { cleared: 16 } })?.complete).toBe(false);
    expect(kabum({ campaign: { cleared: 20 } })?.complete).toBe(true);
  });

  it('Josistas counts distinct League stages and finishes on the Grand Final', () => {
    expect(fraction(josistas({ roster: { clearedStages: [1, 2, 2, 999] } }))).toBeCloseTo(2 / LEAGUE_STAGES);
    expect(josistas({ roster: { clearedStages: [BOSS_STAGE] } })?.complete).toBe(true);
  });

  it('TD Kart counts a cup won in any class, and its cup list matches the courses', () => {
    expect(PROGRESS_CUP_IDS).toEqual(CUP_IDS);
    const cupTrophies = { cup_1_50cc: 'gold', cup_1_100cc: 'silver', rainbow_50cc: 'bronze' };
    expect(fraction(tdKart({ progress: { cupTrophies } }))).toBeCloseTo(2 / 5);
    expect(tdKart({ progress: { cupTrophies: {}, bossDefeated: true } })?.complete).toBe(true);
  });

  it('Boss Battles counts main-path steps and the castle', () => {
    let save = newSave('kavis', 7);
    for (const boss of save.bossOrder.slice(0, 3)) save = applyClear(save, boss, false).save;
    expect(fraction(bossBattles({ save }))).toBeCloseTo(3 / 9);
    expect(bossBattles({ save: { ...save, bossDefeated: true } })?.complete).toBe(true);
  });

  it('Metralhadores counts the twelve stages and finishes on the last', () => {
    expect(fraction(metralhadores({ save: { clearedStages: [0, 1, 1, 42] } }))).toBeCloseTo(2 / 12);
    expect(metralhadores({ save: { clearedStages: [8] } })?.complete).toBe(false);
    expect(metralhadores({ save: { clearedStages: [11] } })?.complete).toBe(true);
  });

  it('Flaviane Mugs counts the twelve campaign stops and finishes on Mars', () => {
    expect(fraction(flavianeMugs({ clearedCities: [0, 1, 1, 42, -1] }))).toBeCloseTo(2 / 12);
    expect(flavianeMugs({ clearedCities: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] })?.complete).toBe(false);
    expect(flavianeMugs({ clearedCities: [11] })?.complete).toBe(true);
  });

  it('Rolimã Express counts the twelve rides cleared, and its ride list matches the levels', () => {
    expect(PROGRESS_RIDE_IDS).toEqual(ROLIMA_RIDE_IDS);
    const rides = {
      timber_drop: { cleared: true },
      gate_crasher: { cleared: false, coins: true },
      bogus: { cleared: true },
    };
    expect(fraction(rolimaExpress({ rides }))).toBeCloseTo(1 / 12);
    expect(rolimaExpress({ rides: { gate_crasher: { cleared: false } } })).toBeNull();
    const all = Object.fromEntries(PROGRESS_RIDE_IDS.map((id) => [id, { cleared: true }]));
    expect(rolimaExpress({ rides: all })?.complete).toBe(true);
  });
});
