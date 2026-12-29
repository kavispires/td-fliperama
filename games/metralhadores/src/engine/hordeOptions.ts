/**
 * Trophy Room horde options: how the friend plays (fire rate, hearts, hold-to-fire) and how the horde comes.
 * Campaign runs never carry them.
 */
import type { HordeDensity, HordeFiring, HordeHearts, HordeHero, HordeOptions } from './types';

export const HORDE_HEROES: readonly HordeHero[] = ['wimpy', 'regular', 'mighty'];
export const HORDE_HEARTS: readonly HordeHearts[] = ['one_hit', 'normal', 'cant_die'];
export const HORDE_FIRING: readonly HordeFiring[] = ['auto', 'hold'];
export const HORDE_DENSITIES: readonly HordeDensity[] = ['one', 'normal', 'swarm'];

export const DEFAULT_HORDE_OPTIONS: HordeOptions = {
  hero: 'regular',
  hearts: 'normal',
  firing: 'auto',
  density: 'normal',
};

/** Fire-rate multiplier of each hero option. */
export const HERO_FIRE_RATE: Record<HordeHero, number> = { wimpy: 0.5, regular: 1, mighty: 2 };

/** A one-hit friend's hearts, in quarters: any hit downs them. */
export const ONE_HIT_HP = 1;

function oneOf<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return list.includes(value as T) ? (value as T) : fallback;
}

/** Validates stored options (older, partial or hand-edited) back into a well-formed set. */
export function sanitizeHordeOptions(value: unknown): HordeOptions {
  const v = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof HordeOptions, unknown>>;
  const d = DEFAULT_HORDE_OPTIONS;
  return {
    hero: oneOf(HORDE_HEROES, v.hero, d.hero),
    hearts: oneOf(HORDE_HEARTS, v.hearts, d.hearts),
    firing: oneOf(HORDE_FIRING, v.firing, d.firing),
    density: oneOf(HORDE_DENSITIES, v.density, d.density),
  };
}

/** Mighty and can't-die runs are for fun: their kills don't reach the Trophy Room, stats or Biotônico. */
export function banksKills(options: HordeOptions | undefined): boolean {
  return !options || (options.hero !== 'mighty' && options.hearts !== 'cant_die');
}
