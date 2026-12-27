// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { initialSave, isTourUnlocked, migrateTours, type SaveData, useSaveStore } from './useSaveStore';

describe('per-Tour saves', () => {
  it('moves a single-Tour save into Classic and unlocks Encore for a past win', () => {
    const old = { furthestStage: 7, toursCompleted: 2, highScores: { tour: 81_000, panic: 5 } };
    expect(migrateTours(old as Partial<SaveData>)).toEqual({
      furthestStageByTour: { classic: 7, encore: 0, superstar: 0 },
      completedTours: ['classic'],
      highScoresByTour: { classic: 81_000, encore: 0, superstar: 0 },
    });
  });

  it('changes nothing when run again on an upgraded save', () => {
    const once = migrateTours({ furthestStage: 9, toursCompleted: 1, highScores: { tour: 5, panic: 0 } });
    const upgraded = {
      ...initialSave,
      furthestStage: 9,
      toursCompleted: 3,
      ...once,
      furthestStageByTour: { ...once.furthestStageByTour, encore: 4 },
      completedTours: once.completedTours,
      highScoresByTour: { ...once.highScoresByTour, encore: 12_000 },
    };
    const twice = migrateTours(upgraded);
    expect(twice).toEqual({
      furthestStageByTour: { classic: 9, encore: 4, superstar: 0 },
      completedTours: ['classic'],
      highScoresByTour: { classic: 5, encore: 12_000, superstar: 0 },
    });
    expect(migrateTours({ ...upgraded, ...twice })).toEqual(twice);
  });

  it('cleans up junk values', () => {
    const junk = {
      furthestStageByTour: { classic: 99, encore: -3, superstar: 'x' },
      completedTours: ['encore', 'nope', 'encore'],
    } as unknown as Partial<SaveData>;
    expect(migrateTours(junk)).toMatchObject({
      furthestStageByTour: { classic: 9, encore: 0, superstar: 0 },
      completedTours: ['encore'],
    });
  });

  it('unlocks the Tours one after another', () => {
    expect(isTourUnlocked({ completedTours: [] }, 'classic')).toBe(true);
    expect(isTourUnlocked({ completedTours: [] }, 'encore')).toBe(false);
    expect(isTourUnlocked({ completedTours: ['classic'] }, 'encore')).toBe(true);
    expect(isTourUnlocked({ completedTours: ['classic'] }, 'superstar')).toBe(false);
    expect(isTourUnlocked({ completedTours: ['classic', 'encore'] }, 'superstar')).toBe(true);
  });

  it('tracks progress, wins and records per Tour', () => {
    useSaveStore.setState({ ...initialSave });
    const store = useSaveStore.getState();
    store.reachStage('encore', 3);
    store.reachStage('encore', 1);
    store.completeTour('classic');
    store.completeTour('classic');
    expect(store.recordRun('tour', 900, undefined, 'encore')).toBe(true);
    expect(store.recordRun('tour', 400, undefined, 'classic')).toBe(true);
    expect(store.recordRun('tour', 300, undefined, 'classic')).toBe(false);
    const save = useSaveStore.getState();
    expect(save.furthestStageByTour).toEqual({ classic: 0, encore: 3, superstar: 0 });
    expect(save.completedTours).toEqual(['classic']);
    expect(save.toursCompleted).toBe(2);
    expect(save.highScoresByTour).toEqual({ classic: 400, encore: 900, superstar: 0 });
    expect(save.highScores.tour).toBe(900);
  });
});
