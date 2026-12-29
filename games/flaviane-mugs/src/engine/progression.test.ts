import { describe, expect, it } from 'vitest';
import { CITIES } from './cities';
import { MASTER_CHEF_BONUS, STARTING_TOPPINGS } from './constants';
import { ELECTORAL_MUGS_GOAL, electoralMugs, stopClear, unlockChoices } from './progression';
import { TOPPINGS } from './toppings';

describe('unlockChoices', () => {
  it("offers the stop's signature product first, then the earliest unowned ones", () => {
    expect(unlockChoices(0, STARTING_TOPPINGS)).toEqual(['xl_diva', 'glitter_mug', 'mug_shades']);
    expect(unlockChoices(10, [...STARTING_TOPPINGS, 'xl_diva'])).toEqual([
      'mug_handbag',
      'glitter_mug',
      'mug_shades',
    ]);
  });

  it('is empty once every product is owned', () => {
    expect(
      unlockChoices(
        3,
        TOPPINGS.map((t) => t.id),
      ),
    ).toEqual([]);
  });

  it('owns all 16 products after clearing the 12 stops, whatever gets picked', () => {
    expect(new Set(CITIES.flatMap((city) => city.unlockPool)).size).toBe(12);
    for (const pick of ['first', 'last'] as const) {
      const owned: string[] = [...STARTING_TOPPINGS];
      for (const city of CITIES) {
        const options = unlockChoices(city.index, owned);
        expect(options.length).toBeGreaterThan(0);
        owned.push(pick === 'first' ? options[0] : options[options.length - 1]);
      }
      expect(new Set(owned).size).toBe(16);
      expect(unlockChoices(11, owned)).toEqual([]);
    }
  });
});

describe('stopClear', () => {
  it('sums the three days and offers the unlocks', () => {
    expect(stopClear(0, STARTING_TOPPINGS, [100, 200, 300])).toEqual({
      options: ['xl_diva', 'glitter_mug', 'mug_shades'],
      landslide: false,
      cityTotal: 600,
    });
  });

  it('pays the Landslide Bonus once everything is owned', () => {
    const clear = stopClear(
      5,
      TOPPINGS.map((t) => t.id),
      [100, 200, 300],
    );
    expect(clear).toEqual({ options: [], landslide: true, cityTotal: 600 + MASTER_CHEF_BONUS });
  });
});

describe('electoralMugs', () => {
  it('climbs from 0 to 1,000 across the 12 stops', () => {
    expect(electoralMugs(0)).toBe(0);
    expect(electoralMugs(6)).toBe(500);
    expect(electoralMugs(12)).toBe(ELECTORAL_MUGS_GOAL);
    expect(electoralMugs(40)).toBe(ELECTORAL_MUGS_GOAL);
  });
});
