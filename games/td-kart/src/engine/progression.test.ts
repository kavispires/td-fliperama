import { describe, expect, it } from 'vitest';
import {
  addRacePoints,
  applyBossWin,
  applyGpRace,
  awardTrophy,
  cupField,
  defaultProgress,
  isCcUnlocked,
  isCupOpen,
  isRacerUnlocked,
  isTrackUnlocked,
  playableCc,
  pointsForRank,
  recordTimeTrial,
  trackOwner,
} from './progression';
import { ALL_PLAYABLE_IDS, BOSS_ID, PLAYABLE_IDS } from './racers';
import { CUP_TRACKS, TRACK_IDS, TRACKS } from './tracks';

describe('ownerless courses', () => {
  it("Classic: the Extended friends' courses (pitch, Morro, Frost) have no owner", () => {
    expect(trackOwner('soccer_pitch', 'classic')).toBeUndefined();
    expect(trackOwner('morro_sprint', 'classic')).toBeUndefined();
    expect(trackOwner('frost_ring_arena', 'classic')).toBeUndefined();
    expect(trackOwner('rural_lands', 'classic')).toBe('bia');
    expect(trackOwner('cinder_grudge_circuit', 'classic')).toBe('maris');
    expect(trackOwner('soccer_pitch', 'extended')).toBe('alessia');
    expect(trackOwner('morro_sprint', 'extended')).toBe('mateus');
    expect(trackOwner('frost_ring_arena', 'extended')).toBe('liana');
    expect(TRACKS.soccer_pitch.name).toBe('Soccer Pitch');
  });

  it('recruit nobody and open for Single Race once cleared top-3 in a Grand Prix', () => {
    const p = defaultProgress('kavis');
    expect(isTrackUnlocked(p, 'morro_sprint')).toBe(false);
    const fourth = applyGpRace(p, 'morro_sprint', 'kavis', 4);
    expect(isTrackUnlocked(p, 'morro_sprint')).toBe(false);
    expect(fourth.recruited).toBeNull();
    const third = applyGpRace(p, 'morro_sprint', 'kavis', 3);
    expect(third.recruited).toBeNull();
    expect(third.homeCleared).toBeNull();
    expect(isTrackUnlocked(p, 'morro_sprint')).toBe(true);
  });
});

describe('Grand Prix scoring', () => {
  it('awards 9/6/3/1 then nothing', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(pointsForRank)).toEqual([9, 6, 3, 1, 0, 0, 0, 0]);
  });

  it('sums standings across races', () => {
    let table = addRacePoints(
      [],
      [
        { racerId: 'bia', rank: 1 },
        { racerId: 'kavis', rank: 2 },
      ],
    );
    table = addRacePoints(table, [
      { racerId: 'kavis', rank: 1 },
      { racerId: 'bia', rank: 3 },
    ]);
    expect(table.map((s) => [s.racerId, s.points])).toEqual([
      ['kavis', 15],
      ['bia', 12],
    ]);
  });

  it('cup grids always include the cup owners', () => {
    for (const cup of ['cup_1', 'cup_2', 'cup_3', 'cup_4'] as const) {
      const field = cupField(cup, 'kavis');
      expect(field).toHaveLength(7);
      expect(field).not.toContain('kavis');
      expect(field).not.toContain(BOSS_ID);
      for (const t of CUP_TRACKS[cup]) {
        const owner = trackOwner(t, 'classic');
        if (owner && owner !== 'kavis') expect(field).toContain(owner);
      }
      expect(field.some((id) => !PLAYABLE_IDS.includes(id))).toBe(false);
    }
  });

  it('Extended: 7 rivals from the 12 friends, the cup owners always among them', () => {
    const field = cupField('cup_2', 'kavis', 'extended', [...ALL_PLAYABLE_IDS].reverse());
    expect(field).toHaveLength(7);
    expect(field.slice(0, 3)).toEqual(['flaviane', 'mateus', 'didigo']);
    expect(field).not.toContain('kavis');
    expect(new Set(field).size).toBe(7);
  });
});

describe('recruiting and unlocks', () => {
  it('starts with only the chosen racer', () => {
    const p = defaultProgress('maris');
    expect(p.unlockedRacers).toEqual(['maris']);
    expect(isTrackUnlocked(p, 'cinder_grudge_circuit')).toBe(true);
    expect(isTrackUnlocked(p, 'rural_lands')).toBe(false);
  });

  it('top 3 on a rival course recruits them; 4th advances without recruiting; 5th retries', () => {
    const p = defaultProgress('kavis');
    const fourth = applyGpRace(p, 'rural_lands', 'kavis', 4);
    expect(fourth).toMatchObject({ advance: true, recruited: null });
    const fifth = applyGpRace(p, 'rural_lands', 'kavis', 5);
    expect(fifth.advance).toBe(false);
    const third = applyGpRace(p, 'rural_lands', 'kavis', 3);
    expect(third.recruited).toBe('bia');
    expect(p.unlockedRacers).toContain('bia');
    expect(isTrackUnlocked(p, 'rural_lands')).toBe(true);
    expect(applyGpRace(p, 'rural_lands', 'kavis', 1).recruited).toBeNull();
  });

  it('top 3 on your own course marks it cleared', () => {
    const p = defaultProgress('bia');
    expect(applyGpRace(p, 'rural_lands', 'bia', 2)).toMatchObject({
      recruited: null,
      homeCleared: 'rural_lands',
    });
    expect(p.clearedTracks).toContain('rural_lands');
  });

  it('Extended: the pitch, Morro and Frost recruit Alessia, Mateus and Liana; Rainbow needs all 12', () => {
    const p = defaultProgress('kavis', 'extended');
    expect(applyGpRace(p, 'soccer_pitch', 'kavis', 1).recruited).toBe('alessia');
    expect(applyGpRace(p, 'morro_sprint', 'kavis', 2).recruited).toBe('mateus');
    expect(applyGpRace(p, 'frost_ring_arena', 'kavis', 3).recruited).toBe('liana');
    for (const t of TRACK_IDS) if (t !== 'fliperama_prism') applyGpRace(p, t, 'kavis', 2);
    expect([...p.unlockedRacers].sort()).toEqual([...ALL_PLAYABLE_IDS].sort());
    expect(isCupOpen(p, 'rainbow')).toBe(true);
  });

  it('Party Mode only opens the active roster', () => {
    const classic = defaultProgress('kavis');
    classic.unlockAllPartyMode = true;
    expect(isRacerUnlocked(classic, 'drica')).toBe(true);
    expect(isRacerUnlocked(classic, 'liana')).toBe(false);
    const extended = defaultProgress('kavis', 'extended');
    extended.unlockAllPartyMode = true;
    expect(isRacerUnlocked(extended, 'liana')).toBe(true);
  });

  it('the full loop: recruit all 8 friends, open Rainbow Road, beat the boss', () => {
    const p = defaultProgress('kavis');
    expect(isCupOpen(p, 'cup_1')).toBe(true);
    expect(isCupOpen(p, 'rainbow')).toBe(false);
    for (const t of TRACK_IDS) if (t !== 'fliperama_prism') applyGpRace(p, t, 'kavis', 2);
    expect([...p.unlockedRacers].sort()).toEqual([...PLAYABLE_IDS].sort());
    expect(isCupOpen(p, 'rainbow')).toBe(true);
    expect(isTrackUnlocked(p, 'fliperama_prism')).toBe(false);
    applyBossWin(p);
    expect(p.unlockedRacers).toContain(BOSS_ID);
    expect(p.bossDefeated).toBe(true);
    expect(p.rainbow8KartUnlocked).toBe(true);
    expect(isTrackUnlocked(p, 'fliperama_prism')).toBe(true);
  });

  it('party mode opens everything', () => {
    const p = defaultProgress('kavis');
    p.unlockAllPartyMode = true;
    expect(isCupOpen(p, 'rainbow')).toBe(true);
    expect(TRACK_IDS.every((t) => isTrackUnlocked(p, t))).toBe(true);
  });
});

describe('records', () => {
  it('keeps the best trophy per cup and class', () => {
    const p = defaultProgress('kavis');
    expect(awardTrophy(p, 'cup_1', '100cc', 2)).toBe('silver');
    awardTrophy(p, 'cup_1', '100cc', 3);
    expect(p.cupTrophies.cup_1_100cc).toBe('silver');
    awardTrophy(p, 'cup_1', '100cc', 1);
    expect(p.cupTrophies.cup_1_100cc).toBe('gold');
    expect(awardTrophy(p, 'cup_1', '150cc', 4)).toBeNull();
  });

  it('tracks best lap and total separately', () => {
    const p = defaultProgress('kavis');
    expect(recordTimeTrial(p, 'soccer_pitch', '100cc', 20000, 62000)).toEqual({ lap: true, total: true });
    expect(recordTimeTrial(p, 'soccer_pitch', '100cc', 19000, 63000)).toEqual({ lap: true, total: false });
    expect(p.bestTimesMs.soccer_pitch_100cc).toEqual({ lap: 19000, total: 62000 });
  });
});

describe('200cc', () => {
  it('opens with a cup won on 150cc (or Party Mode), never with silver or a lower class', () => {
    const p = defaultProgress('kavis');
    expect(isCcUnlocked(p, '150cc')).toBe(true);
    expect(isCcUnlocked(p, '200cc')).toBe(false);
    awardTrophy(p, 'cup_1', '100cc', 1);
    awardTrophy(p, 'cup_2', '150cc', 2);
    expect(isCcUnlocked(p, '200cc')).toBe(false);
    expect(playableCc(p, '200cc')).toBe('150cc');
    awardTrophy(p, 'cup_2', '150cc', 1);
    expect(isCcUnlocked(p, '200cc')).toBe(true);
    expect(playableCc(p, '200cc')).toBe('200cc');
    expect(isCcUnlocked({ ...defaultProgress('kavis'), unlockAllPartyMode: true }, '200cc')).toBe(true);
  });
});
