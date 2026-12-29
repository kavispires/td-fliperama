import { describe, expect, it } from 'vitest';
import { demoSetup } from '../App';
import { autopilotAction, DEFAULT_AUTOPILOT } from './autopilot';
import { CITIES } from './cities';
import { createInitialState, dispatchAction, drainEvents, stepSimulation } from './simulation';

describe('autopilot', () => {
  it('plays a whole Demo day on its own', () => {
    const save = {
      unlockedCity: 3,
      ownedToppings: ['classic_mug', 'velvet_mug', 'chrome_mug'],
      toppingLevels: {},
    };
    for (const roll of [0, 0.5, 0.99]) {
      const setup = demoSetup(save, () => roll);
      expect(setup.cityIndex).toBeLessThanOrEqual(3);
      expect(setup.kitchenToppings).toHaveLength(Math.min(3, CITIES[setup.cityIndex].kitchenSlots.length));
      const state = createInitialState({ ...setup, seed: 7 });
      let busy = 0;
      let accepted = 0;
      for (
        let tick = 0;
        tick < 60 * 60 * 10 && state.phase !== 'complete' && state.phase !== 'failed';
        tick++
      ) {
        stepSimulation(state, 1 / 60);
        drainEvents(state);
        if (state.time < busy) continue;
        const action = autopilotAction(state, DEFAULT_AUTOPILOT);
        if (!action) continue;
        if (dispatchAction(state, action)) accepted++;
        drainEvents(state);
        busy = state.time + DEFAULT_AUTOPILOT.reaction;
      }
      expect(['complete', 'failed']).toContain(state.phase);
      expect(accepted).toBeGreaterThan(5);
    }
  });
});
