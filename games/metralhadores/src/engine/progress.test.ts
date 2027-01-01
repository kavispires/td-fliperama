import { describe, expect, it } from 'vitest';
import { ALL_CHARACTER_IDS, CHARACTER_IDS } from './characters';
import { TONIC_GIFT_KILLS } from './constants';
import { ENEMIES, hasTrait, REGULAR_ENEMIES } from './enemies';
import {
  addKills,
  addStats,
  addTonicKills,
  applyStageClear,
  drinkTonic,
  emptySave,
  hordeBossChoices,
  hordeChoices,
  isStageUnlocked,
  migrateHeartsToQuarters,
  migrateHeroStats,
  migrateTwelveStages,
  newSave,
  playableCharacters,
  recordDebut,
  rescueStageOf,
  restingCharacter,
  rosterOrder,
  runCharacter,
  sanitizeSave,
  setTonicDue,
  stageRescue,
  TROPHY_BOSSES,
  TROPHY_MUTANTS,
  tonicBottle,
  tonicGifts,
  tonicLevel,
  tonicProgress,
} from './progress';
import { createGame } from './simulation';
import { STAGES } from './stages';
import type { SaveData } from './types';

describe('progress', () => {
  it('a first clear rescues the friend and unlocks the next stage; a replay never duplicates them', () => {
    const first = applyStageClear(emptySave(), 0, 9000);
    const friend = STAGES[0].rescues;
    expect(first.newlyUnlocked).toBe(true);
    expect(first.rescued).toBe(friend);
    expect(isStageUnlocked(first.save, 1)).toBe(true);
    const replay = applyStageClear(first.save, 0, 12000);
    expect(replay.newlyUnlocked).toBe(false);
    expect(replay.newBest).toBe(true);
    expect(replay.save.unlockedCharacters.filter((id) => id === friend)).toHaveLength(1);
    expect(replay.save.bestScores[0]).toBe(12000);
  });

  it('repairs junk saves and keeps the starter', () => {
    const save = sanitizeSave({
      unlockedCharacters: ['nobody', 'maris', 'maris'],
      selectedCharacter: 'kavis',
      highestUnlockedStage: 42,
      clearedStages: [0, 0, 'x'],
      bestScores: { 0: 500, 99: 3, 1: -4 },
      storySeen: ['prologue', 7, 'prologue', 'after:street'],
    });
    expect(save.unlockedCharacters).toEqual(['flaviane', 'maris']);
    expect(save.selectedCharacter).toBe('flaviane');
    expect(save.highestUnlockedStage).toBe(0);
    expect(save.clearedStages).toEqual([0]);
    expect(save.bestScores).toEqual({ 0: 500 });
    expect(save.storySeen).toEqual(['prologue', 'after:street']);
    expect(sanitizeSave({}).storySeen).toEqual([]);
  });

  it('a friend who fell rests for a round, unless nobody else can play', () => {
    const party = { ...emptySave(), unlockAllPartyMode: true, selectedCharacter: 'kavis' as const };
    expect(runCharacter(party)).toBe('kavis');
    const tired = { ...party, resting: 'kavis' as const };
    expect(restingCharacter(tired)).toBe('kavis');
    expect(runCharacter(tired)).toBe(rosterOrder(tired).find((id) => id !== 'kavis'));
    expect(runCharacter({ ...tired, selectedCharacter: 'maris' })).toBe('maris');
    // Trophy Room hordes don't count.
    expect(runCharacter(tired, false)).toBe('kavis');
    const alone = { ...newSave('kavis', 7), resting: 'kavis' as const };
    expect(restingCharacter(alone)).toBeNull();
    expect(runCharacter(alone)).toBe('kavis');
    expect(sanitizeSave({ resting: 'nobody' }).resting).toBeNull();
    expect(sanitizeSave({ resting: 'maris' }).resting).toBe('maris');
  });

  it('party mode opens every friend and stage without touching progress', () => {
    const save = { ...emptySave(), unlockAllPartyMode: true };
    expect(playableCharacters(save)).toHaveLength(9);
    expect(isStageUnlocked(save, 8)).toBe(true);
    expect(save.unlockedCharacters).toEqual(['flaviane']);
  });

  it('starts with the friend you picked and shuffles the rest into the cages', () => {
    const save = newSave('kavis', 7);
    expect(playableCharacters(save)).toEqual(['kavis']);
    expect(save.selectedCharacter).toBe('kavis');
    expect([...save.rescueOrder].sort()).toEqual(CHARACTER_IDS.filter((id) => id !== 'kavis').sort());
    const caged = stageRescue(save, 0);
    expect(caged).not.toBeNull();
    const cleared = applyStageClear(save, 0, 100);
    expect(cleared.rescued).toBe(caged);
    expect(cleared.save.unlockedCharacters).toEqual(
      CHARACTER_IDS.filter((id) => id === 'kavis' || id === caged),
    );
    expect(stageRescue(save, STAGES.length - 1)).toBeNull();
    // The run's cage holds that save's friend, not the stage's built-in one.
    expect(createGame({ characterId: 'kavis', stageIndex: 0, seed: 1, rescues: caged }).stage.rescues).toBe(
      caged,
    );
  });

  it('repairs an older save picked as someone else: they start, and Flaviane takes their cage', () => {
    const save = sanitizeSave({
      who: 'kavis',
      unlockedCharacters: ['flaviane'],
      selectedCharacter: 'flaviane',
    });
    expect(save.unlockedCharacters).toEqual(['kavis']);
    expect(save.selectedCharacter).toBe('kavis');
    expect(
      stageRescue(
        save,
        STAGES.findIndex((stage) => stage.rescues === 'kavis'),
      ),
    ).toBe('flaviane');
  });

  it('lists unlocked friends, then locked ones, each by name', () => {
    const base = newSave('kavis', 7);
    const save = {
      ...base,
      rescueOrder: [
        'maris',
        'flaviane',
        'didigo',
        'bia',
        'mariana',
        'marcelo',
        'drica',
        'astephanie',
      ] as typeof base.rescueOrder,
    };
    const cleared = applyStageClear(applyStageClear(save, 0, 1).save, 1, 1).save;
    expect(rosterOrder(cleared)).toEqual([
      'flaviane',
      'kavis',
      'maris',
      'astephanie',
      'bia',
      'didigo',
      'drica',
      'marcelo',
      'mariana',
    ]);
  });

  it('offers each friend one Biotônico per stage, up to three for the campaign', () => {
    let save: SaveData = { ...newSave('kavis', 1), debuts: { kavis: -1, maris: -1 } };
    expect(tonicBottle(save, 'kavis', 0)).toBe(true);
    save = drinkTonic(save, 'kavis', 0);
    expect(drinkTonic(save, 'kavis', 0)).toBe(save);
    expect(tonicBottle(save, 'kavis', 0)).toBe(false);
    expect(tonicBottle(save, 'maris', 0)).toBe(true);
    save = drinkTonic(drinkTonic(save, 'kavis', 3), 'kavis', 5);
    expect(tonicLevel(save, 'kavis')).toBe(3);
    expect(tonicBottle(save, 'kavis', 6)).toBe(false);
    expect(tonicBottle({ ...newSave('kavis', 1), unlockAllPartyMode: true }, 'kavis', 0)).toBe(false);
    expect(
      sanitizeSave({ ...save, tonicsTaken: [...save.tonicsTaken, 'kavis:7', 'nobody:1', 'maris:x'] })
        .tonicsTaken,
    ).toEqual(save.tonicsTaken);
  });
});

describe('Biotônico gifts and ambush count', () => {
  const [first, second] = TONIC_GIFT_KILLS;

  it('gifts a bottle for campaign kills, and a second one counting Trophy Room hordes too', () => {
    let save: SaveData = { ...newSave('kavis', 1), debuts: { kavis: -1 } };
    save = addTonicKills(save, 'kavis', first - 1, false);
    expect(tonicGifts(save, 'kavis')).toBe(0);
    save = addTonicKills(save, 'kavis', first - 1, true);
    expect(tonicGifts(save, 'kavis')).toBe(0);
    save = addTonicKills(save, 'kavis', 1, true);
    expect(tonicGifts(save, 'kavis')).toBe(1);
    save = addTonicKills(save, 'kavis', second - tonicProgress(save, 'kavis').kills, false);
    expect(tonicProgress(save, 'kavis')).toEqual({ campaignKills: first, kills: second, due: 0 });
    expect(tonicGifts(save, 'kavis')).toBe(2);
    expect(tonicLevel(save, 'kavis')).toBe(2);
    // Bottles kept and gifts add up, capped at three, in any order.
    save = drinkTonic(save, 'kavis', 1);
    expect(tonicLevel(save, 'kavis')).toBe(3);
    expect(tonicBottle(save, 'kavis', 2)).toBe(false);
    expect(drinkTonic(save, 'kavis', 2)).toBe(save);
  });

  it('keeps the ambushes won since the last bottle, and Party Mode touches none of it', () => {
    let save = setTonicDue(newSave('kavis', 1), 'kavis', 1);
    expect(tonicProgress(save, 'kavis').due).toBe(1);
    save = setTonicDue(save, 'kavis', 5);
    expect(tonicProgress(save, 'kavis').due).toBe(2);
    expect(tonicProgress(setTonicDue(save, 'kavis', 0), 'kavis').due).toBe(0);
    const party = { ...save, unlockAllPartyMode: true };
    expect(setTonicDue(party, 'kavis', 0)).toBe(party);
    expect(addTonicKills(party, 'kavis', 999, true)).toBe(party);
  });

  it('an older save counts lifetime kills as campaign kills; a roster reset starts over', () => {
    const old = sanitizeSave({
      ...newSave('kavis', 1),
      tonicProgress: undefined,
      stats: undefined,
      heroStats: { kavis: { kills: first + 5, damageTaken: 1 } },
    });
    expect(old.tonicProgress).toEqual({ kavis: { campaignKills: first + 5, kills: first + 5, due: 0 } });
    expect(tonicLevel(old, 'kavis')).toBe(1);
    expect(sanitizeSave({ ...old, tonicProgress: {} }).tonicProgress).toEqual({});
    expect(
      sanitizeSave({ ...old, tonicProgress: { kavis: { campaignKills: 9.5, kills: 3, due: 7 }, nobody: {} } })
        .tonicProgress,
    ).toEqual({ kavis: { campaignKills: 9, kills: 9, due: 2 } });
  });
});

describe('debut stage', () => {
  it('never offers a friend a Biotônico on the stage of their first run', () => {
    let save = newSave('kavis', 1);
    // Their very first run (debut not recorded yet) has no bottle, and that stage never will.
    expect(tonicBottle(save, 'kavis', 0)).toBe(false);
    save = recordDebut(save, 'kavis', 0);
    expect(recordDebut(save, 'kavis', 2)).toBe(save);
    expect(tonicBottle(save, 'kavis', 0)).toBe(false);
    expect(tonicBottle(save, 'kavis', 1)).toBe(true);
    // Party Mode doesn't record a debut.
    const party = { ...save, unlockAllPartyMode: true };
    expect(recordDebut(party, 'maris', 3)).toBe(party);
  });

  it('counts friends from an older save who already played as debuted', () => {
    const old = sanitizeSave({
      ...newSave('kavis', 1),
      debuts: undefined,
      stats: undefined,
      heroStats: { kavis: { kills: 3, damageTaken: 1 } },
    });
    expect(old.debuts).toEqual({ kavis: -1 });
    expect(tonicBottle(old, 'kavis', 0)).toBe(true);
    expect(sanitizeSave({ ...old, debuts: { kavis: 4, maris: 99, nobody: 1 } }).debuts).toEqual({ kavis: 4 });
  });
});

describe('trophies', () => {
  it('lists every mutant once: normal, then elite, then tall, each by points and then attack', () => {
    expect([...TROPHY_MUTANTS].sort()).toEqual([...REGULAR_ENEMIES, 'queijinho', 'micadeira'].sort());
    const rank = (kind: (typeof TROPHY_MUTANTS)[number]) => [
      hasTrait(kind, 'tall') ? 2 : ENEMIES[kind].tier === 'elite' ? 1 : 0,
      ENEMIES[kind].score,
      ENEMIES[kind].attack,
    ];
    for (let i = 1; i < TROPHY_MUTANTS.length; i++) {
      const [a, b] = [rank(TROPHY_MUTANTS[i - 1]), rank(TROPHY_MUTANTS[i])];
      const order = a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
      expect(order, `${TROPHY_MUTANTS[i - 1]} before ${TROPHY_MUTANTS[i]}`).toBeLessThanOrEqual(0);
    }
    // Swarmers and standard mutants share the normal group, mixed by points.
    expect(TROPHY_MUTANTS.indexOf('benjasapo')).toBeLessThan(TROPHY_MUTANTS.indexOf('pomborelhao'));
    expect(TROPHY_MUTANTS.at(-1)).toBe('marimbondochamine');
  });

  it('counts kills, and an old save gets credit for what its cleared stages threw at it', () => {
    const veteran = sanitizeSave({
      ...emptySave(),
      kills: undefined,
      clearedStages: [0],
      highestUnlockedStage: 1,
    });
    expect(hordeChoices(veteran)).toEqual(
      expect.arrayContaining([...STAGES[0].exclusives, ...STAGES[0].core]),
    );
    expect(veteran.kills.boi_boteco).toBe(1);
    expect(hordeChoices(veteran)).not.toContain(STAGES[5].exclusives[0]);

    const fresh = sanitizeSave({ ...emptySave(), kills: { piacava: 2, bogus: 5, benjasapo: -1 } });
    expect(fresh.kills).toEqual({ piacava: 2 });
    expect(
      sanitizeSave({
        ...emptySave(),
        kills: {
          kombi_tamandua: 3,
          boteco_tatu: 1,
          caldeirao_onca: 2,
          liquidificador: 1,
          pica_pau_motosserra: 4,
        },
      }).kills,
    ).toEqual({ kombi_gamba: 3, boi_boteco: 1, urubu_churrasqueira: 2, siridificador: 1, picaserra: 4 });
    const after = addKills(fresh, { piacava: 3, cervejego: 1 });
    expect(after.kills).toEqual({ piacava: 5, cervejego: 1 });
    expect(hordeChoices(after)).toEqual(['piacava', 'cervejego']);
    expect(hordeChoices(addKills(after, { micadeira: 2 }))).toContain('micadeira');
    expect(hordeBossChoices(addKills(after, { boi_boteco: 1, yvolanda: 1 }))).toEqual(['boi_boteco']);

    const party = { ...fresh, unlockAllPartyMode: true };
    expect(hordeChoices(party)).toEqual([...TROPHY_MUTANTS]);
    expect(hordeBossChoices(party)).toEqual(TROPHY_BOSSES.filter((id) => id !== 'yvolanda'));
    expect(party.kills).toEqual({ piacava: 2 });
  });
});

describe('stats', () => {
  it('adds each run to the friend who played it (best score keeps the highest)', () => {
    let save = emptySave();
    save = addStats(save, { kavis: { kills: 12, damageTaken: 3, bestScore: 900 } });
    save = addStats(save, { kavis: { kills: 5, bestScore: 400 }, bia: { kills: 2, damageTaken: 1 } });
    expect(save.stats).toEqual({
      kavis: { kills: 17, damageTaken: 3, bestScore: 900 },
      bia: { kills: 2, damageTaken: 1 },
    });
    expect(addStats(save, {})).toBe(save);
  });

  it('repairs hand-edited saves and seeds an older save from its heroStats', () => {
    expect(sanitizeSave({}).stats).toEqual({});
    expect(
      sanitizeSave({ stats: { kavis: { kills: 4, dashes: -2, nope: 3 }, nobody: { kills: 9 }, bia: 'x' } })
        .stats,
    ).toEqual({ kavis: { kills: 4 } });
    expect(
      sanitizeSave({ heroStats: { kavis: { kills: 4.7, damageTaken: -2 }, nobody: { kills: 9 }, bia: 'x' } })
        .stats,
    ).toEqual({ kavis: { kills: 4 } });
  });
});

describe('Extended Roster', () => {
  it('cages 11 friends, one on every stage before the tower (Megamix included)', () => {
    const save = newSave('mateus', 3, 'extended');
    expect(save.rosterMode).toBe('extended');
    expect([...save.rescueOrder].sort()).toEqual(ALL_CHARACTER_IDS.filter((id) => id !== 'mateus').sort());
    const caged = STAGES.map((_, stage) => stageRescue(save, stage));
    expect(caged.map((id) => (id ? 1 : 0))).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0]);
    expect(caged.filter((id) => id !== null).sort()).toEqual([...save.rescueOrder].sort());
  });

  it("a Megamix frees its friend from the final horde's cage, and gifts no Biotônico", () => {
    const save = newSave('kavis', 5, 'extended');
    const friend = stageRescue(save, 3);
    if (!friend) throw new Error('stage 4 cages a friend on the Extended Roster');
    const cleared = applyStageClear(save, 3, 100, 'kavis');
    expect(cleared.rescued).toBe(friend);
    expect(cleared.gift).toBe(false);
    expect(rescueStageOf(save, friend)).toBe(4);
    const game = createGame({ characterId: 'kavis', stageIndex: 3, seed: 1, rescues: friend });
    expect(game.stage.rescues).toBe(friend);
  });

  it('round-trips through sanitizeSave and keeps Classic saves at nine friends', () => {
    const save = applyStageClear(newSave('liana', 9, 'extended'), 1, 50).save;
    expect(sanitizeSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
    expect(sanitizeSave({ who: 'liana' }).who).toBeNull();
    const party = { ...emptySave('extended'), unlockAllPartyMode: true };
    expect(playableCharacters(party)).toHaveLength(12);
  });
});

describe('save v4 migration', () => {
  it('seeds stats from heroStats and drops them, leaving the rest alone', () => {
    const v3 = {
      save: {
        heroStats: { kavis: { kills: 4, damageTaken: 12 }, bia: { kills: 0, damageTaken: 2 } },
        kills: { piacava: 2 },
      },
      muted: true,
    };
    expect(migrateHeroStats(v3)).toEqual({
      save: {
        stats: { kavis: { kills: 4, damageTaken: 12 }, bia: { kills: 0, damageTaken: 2 } },
        kills: { piacava: 2 },
      },
      muted: true,
    });
    expect(migrateHeroStats(null)).toBeNull();
  });
});

describe('save v2 migration', () => {
  it('turns v1 hearts lost into quarter hearts and leaves the rest alone', () => {
    const v1 = {
      save: { heroStats: { kavis: { kills: 4, damageTaken: 3 } }, kills: { piacava: 2 } },
      muted: true,
    };
    expect(migrateHeartsToQuarters(v1)).toEqual({
      save: { heroStats: { kavis: { kills: 4, damageTaken: 12 } }, kills: { piacava: 2 } },
      muted: true,
    });
    expect(migrateHeartsToQuarters(null)).toBeNull();
  });
});

describe('12-stage campaign', () => {
  it('the Classic Roster cages its 8 friends on the 8 boss stages, none on a Megamix or the tower', () => {
    const save = newSave('kavis', 2);
    const caged = STAGES.map((_, stage) => stageRescue(save, stage));
    expect(caged.map((id) => (id ? 1 : 0))).toEqual([1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 0]);
    expect(caged.filter((id) => id !== null).sort()).toEqual([...save.rescueOrder].sort());
  });

  it("a Classic Megamix's first clear gifts the friend a Biotônico level, once", () => {
    const save = { ...newSave('kavis', 2), debuts: { kavis: 0 } };
    expect(tonicLevel(save, 'kavis')).toBe(0);
    const first = applyStageClear(save, 3, 100, 'kavis');
    expect(first.gift).toBe(true);
    expect(first.rescued).toBeNull();
    expect(tonicLevel(first.save, 'kavis')).toBe(1);
    // The stage's own bottle is still there to find.
    expect(tonicBottle(first.save, 'kavis', 3)).toBe(true);
    const again = applyStageClear(first.save, 3, 100, 'kavis');
    expect(again.gift).toBe(false);
    expect(tonicLevel(again.save, 'kavis')).toBe(1);
    expect(sanitizeSave(JSON.parse(JSON.stringify(first.save))).tonicsTaken).toEqual(first.save.tonicsTaken);
    // Boss stages and maxed-out friends get none.
    expect(applyStageClear(save, 2, 100, 'kavis').gift).toBe(false);
    const maxed = { ...save, tonicsTaken: ['kavis:0', 'kavis:1', 'kavis:2'] };
    expect(applyStageClear(maxed, 3, 100, 'kavis').gift).toBe(false);
  });

  it('migrates a 9-stage save: indices move past the new Megamix stages', () => {
    const blob = migrateTwelveStages({
      muted: true,
      save: {
        rosterMode: 'classic',
        clearedStages: [0, 1, 2, 3],
        highestUnlockedStage: 4,
        bestScores: { 0: 100, 3: 300, 8: 900 },
        tonicsTaken: ['kavis:2', 'bia:3'],
        debuts: { kavis: 0, bia: -1, maris: 6 },
        storySeen: ['prologue', 'after:sewer'],
      },
    }) as { muted: boolean; save: Record<string, unknown> };
    expect(blob.muted).toBe(true);
    expect(blob.save).toMatchObject({
      clearedStages: [0, 1, 2, 4],
      highestUnlockedStage: 5,
      bestScores: { 0: 100, 4: 300, 11: 900 },
      tonicsTaken: ['kavis:2', 'bia:4'],
      debuts: { kavis: 0, bia: -1, maris: 8 },
      storySeen: ['prologue', 'after:sewer'],
    });
    const save = sanitizeSave(blob.save);
    // The Classic cages line up with the boss stages, so the same friends stay free.
    const freedBefore = emptySave().rescueOrder.slice(0, 4);
    expect(save.unlockedCharacters.sort()).toEqual(['flaviane', ...freedBefore].sort());
    expect(isStageUnlocked(save, 3)).toBe(true);
  });

  it('migrates an Extended save so friends freed on the old double stages stay free', () => {
    const old = newSave('mateus', 3, 'extended');
    // v2 caged two friends on old Stages 2, 5 and 8 (slots 1–2, 5–6, 9–10).
    const freedBefore = old.rescueOrder.slice(0, 4);
    const blob = migrateTwelveStages({
      save: { ...old, clearedStages: [0, 1, 2], highestUnlockedStage: 3 },
    }) as { save: unknown };
    const save = sanitizeSave(blob.save);
    expect(save.clearedStages).toEqual([0, 1, 2, 3]);
    expect(save.unlockedCharacters.sort()).toEqual(['mateus', ...freedBefore].sort());
    expect(save.highestUnlockedStage).toBe(4);
  });

  it('opens the stage after a cleared run of stages', () => {
    const save = { ...emptySave(), clearedStages: [0, 1, 3], highestUnlockedStage: 2 };
    expect(applyStageClear(save, 2, 10).save.highestUnlockedStage).toBe(4);
  });
});
