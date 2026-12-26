import { describe, expect, it } from 'vitest';
import { CHARACTER_IDS } from './characters';
import {
  addHeroStats,
  addKills,
  applyStageClear,
  drinkTonic,
  emptySave,
  hordeBossChoices,
  hordeChoices,
  isStageUnlocked,
  newSave,
  playableCharacters,
  rosterOrder,
  sanitizeSave,
  stageRescue,
  TROPHY_BOSSES,
  TROPHY_MUTANTS,
  tonicBottle,
  tonicLevel,
} from './progress';
import { createGame } from './simulation';
import { STAGES } from './stages';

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

  it('lists unlocked friends by name, then locked ones by the stage that frees them', () => {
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
      'didigo',
      'bia',
      'mariana',
      'marcelo',
      'drica',
      'astephanie',
    ]);
  });

  it('offers each friend one Biotônico per stage, up to three for the campaign', () => {
    let save = newSave('kavis', 1);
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

describe('trophies', () => {
  it('counts kills, and an old save gets credit for what its cleared stages threw at it', () => {
    const veteran = sanitizeSave({
      ...emptySave(),
      kills: undefined,
      clearedStages: [0],
      highestUnlockedStage: 1,
    });
    expect(hordeChoices(veteran)).toEqual(expect.arrayContaining([STAGES[0].exclusive, ...STAGES[0].core]));
    expect(veteran.kills[STAGES[0].bossId]).toBe(1);
    expect(hordeChoices(veteran)).not.toContain(STAGES[5].exclusive);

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

describe('hero stats', () => {
  it('adds each run to the friend who played it', () => {
    let save = emptySave();
    save = addHeroStats(save, 'kavis', { kills: 12, damageTaken: 3 });
    save = addHeroStats(save, 'kavis', { kills: 5, damageTaken: 0 });
    save = addHeroStats(save, 'bia', { kills: 2, damageTaken: 1 });
    expect(save.heroStats).toEqual({
      kavis: { kills: 17, damageTaken: 3 },
      bia: { kills: 2, damageTaken: 1 },
    });
  });

  it('repairs older or hand-edited saves', () => {
    expect(sanitizeSave({}).heroStats).toEqual({});
    expect(
      sanitizeSave({ heroStats: { kavis: { kills: 4.7, damageTaken: -2 }, nobody: { kills: 9 }, bia: 'x' } })
        .heroStats,
    ).toEqual({ kavis: { kills: 4, damageTaken: 0 } });
  });
});
