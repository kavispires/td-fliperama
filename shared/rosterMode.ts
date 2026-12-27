import { useSyncExternalStore } from 'react';

/**
 * Classic: the 9 friends (plus Kafladidristemarmaris). Extended: also Alessia, Liana and Mateus. The player
 * flips it on the hub; it lives in localStorage, which the hub and every game page share. Each game's save
 * records the mode it was played in (`rosterMode`, missing = classic) so it can offer a reset on a switch.
 */
export type RosterMode = 'classic' | 'extended';

export const ROSTER_STORAGE_KEY = 'tdfliperama:extended-roster';

/**
 * Whether the hub's Extended Roster switch can be flipped. Locked (false) until every game has its custom
 * sprites for Alessia, Liana and Mateus; players stay in whichever mode they already had. Set to true then.
 */
export const extendedRoster = { available: false };

/** The friends only the Extended Roster brings. */
export const EXTENDED_IDS = ['alessia', 'liana', 'mateus'] as const;
export type ExtendedId = (typeof EXTENDED_IDS)[number];

export function isExtendedCharacter(id: string): id is ExtendedId {
  return (EXTENDED_IDS as readonly string[]).includes(id);
}

/** A save's recorded mode: anything but `extended` (including a missing field on old saves) is classic. */
export function savedRosterMode(value: unknown): RosterMode {
  return value === 'extended' ? 'extended' : 'classic';
}

export function getRosterMode(): RosterMode {
  try {
    return localStorage.getItem(ROSTER_STORAGE_KEY) === 'true' ? 'extended' : 'classic';
  } catch {
    return 'classic';
  }
}

export function isExtendedRoster(): boolean {
  return getRosterMode() === 'extended';
}

/** The ids available in `mode`: classic drops the extended friends. */
export function rosterFilter<T extends string>(ids: readonly T[], mode: RosterMode = getRosterMode()): T[] {
  return mode === 'extended' ? [...ids] : ids.filter((id) => !isExtendedCharacter(id));
}

const listeners = new Set<() => void>();

export function setRosterMode(mode: RosterMode): void {
  try {
    localStorage.setItem(ROSTER_STORAGE_KEY, mode === 'extended' ? 'true' : 'false');
  } catch {
    // Still switch for this page even if it can't be remembered.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === ROSTER_STORAGE_KEY) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useRosterMode(): RosterMode {
  return useSyncExternalStore(subscribe, getRosterMode, () => 'classic');
}
