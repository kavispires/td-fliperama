import { CITIES } from './cities';
import { MASTER_CHEF_BONUS } from './constants';
import { TOPPINGS } from './toppings';

/**
 * Builds the "pick 1 of 3" choices after clearing a stop: its signature product first (if unowned),
 * then the earliest unowned products from the catalog. Empty once everything is owned.
 */
export function unlockChoices(cityIndex: number, owned: readonly string[]): string[] {
  const ownedSet = new Set(owned);
  const choices = CITIES[cityIndex].unlockPool.filter((id) => !ownedSet.has(id));
  for (const topping of TOPPINGS) {
    if (choices.length >= 3) break;
    if (!ownedSet.has(topping.id) && !choices.includes(topping.id)) choices.push(topping.id);
  }
  return choices.slice(0, 3);
}

export interface StopClear {
  options: string[];
  /** Landslide Bonus: every product was already owned. */
  landslide: boolean;
  cityTotal: number;
}

/** What a cleared stop's commercial break shows: the unlock choices and the stop's total score. */
export function stopClear(
  cityIndex: number,
  owned: readonly string[],
  dayTotals: readonly number[],
): StopClear {
  const options = unlockChoices(cityIndex, owned);
  const landslide = options.length === 0;
  const cityTotal = dayTotals.reduce((sum, total) => sum + total, 0) + (landslide ? MASTER_CHEF_BONUS : 0);
  return { options, landslide, cityTotal };
}

export const ELECTORAL_MUGS_GOAL = 1000;

/** The fake Electoral Mugs tracker: 0 → 1,000 across the 12 cleared stops. */
export function electoralMugs(stopsCleared: number): number {
  const cleared = Math.max(0, Math.min(CITIES.length, stopsCleared));
  return Math.round((cleared / CITIES.length) * ELECTORAL_MUGS_GOAL);
}
