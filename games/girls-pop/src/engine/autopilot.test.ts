import { describe, expect, it } from 'vitest';
import { autopilotInput } from './autopilot';
import { createInitialState, drainEvents, stepSimulation } from './simulation';
import { STAGES, TOURS } from './stages';

describe('demo autopilot', () => {
  it('clears the first Tour stages without getting hit', () => {
    const s = createInitialState({ mode: 'tour', seed: 'autopilot-test', stageIndex: 0 });
    let hits = 0;
    for (let t = 0; t < 60 * 90 && s.stageIndex < 2; t++) {
      stepSimulation(s, autopilotInput(s));
      hits += drainEvents(s).filter((e) => e.type === 'player_hit').length;
    }
    expect(s.stageIndex).toBeGreaterThanOrEqual(2);
    expect(hits).toBe(0);
  });

  it('can clear every Encore and Superstar stage (given enough lives)', () => {
    const cleared = (index: number, seed: string) => {
      const s = createInitialState({ mode: 'tour', seed, stageIndex: index });
      s.lives = 99;
      for (let t = 0; t < 60 * 140; t++) {
        stepSimulation(s, autopilotInput(s));
        if (drainEvents(s).some((e) => e.type === 'stage_clear')) return true;
      }
      return false;
    };
    for (let i = TOURS.encore.start; i < STAGES.length; i++) {
      expect(
        ['a', 'b', 'c'].some((seed) => cleared(i, seed)),
        STAGES[i].code,
      ).toBe(true);
    }
  }, 60_000);
});
