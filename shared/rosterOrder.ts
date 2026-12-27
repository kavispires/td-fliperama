/** The fusion boss: a special character, listed after everyone else in every picker. */
export const SPECIAL_LAST_ID = 'kafladidristemarmaris';

/**
 * The order of every character picker: unlocked before locked, then alphabetical by display name, with
 * Kafladidristemarmaris always last.
 */
export function rosterOrder<T extends string>(
  ids: readonly T[],
  name: (id: T) => string,
  isUnlocked: (id: T) => boolean = () => true,
): T[] {
  return [...ids].sort(
    (a, b) =>
      Number(a === SPECIAL_LAST_ID) - Number(b === SPECIAL_LAST_ID) ||
      Number(!isUnlocked(a)) - Number(!isUnlocked(b)) ||
      name(a).localeCompare(name(b), undefined, { sensitivity: 'base' }),
  );
}
