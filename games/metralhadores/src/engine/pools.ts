/**
 * Fixed-size object pools (spec §3.2): every slot is allocated at boot and reused, so a chain of
 * explosions never allocates. When a pool is full the oldest slot is silently recycled.
 */
export type Poolable = { active: boolean; born: number };

export function makePool<T>(size: number, make: () => T): T[] {
  return Array.from({ length: size }, make);
}

/** A free slot, or the oldest active one that `keep` doesn't protect (e.g. the boss). */
export function claim<T extends Poolable>(pool: T[], tick: number, keep?: (item: T) => boolean): T {
  let oldest: T | null = null;
  for (const item of pool) {
    if (!item.active) {
      item.born = tick;
      return item;
    }
    if (keep?.(item)) continue;
    if (!oldest || item.born < oldest.born) oldest = item;
  }
  const slot = oldest ?? pool[0];
  slot.born = tick;
  return slot;
}

export function countActive<T extends { active: boolean }>(pool: readonly T[]): number {
  let n = 0;
  for (const item of pool) if (item.active) n++;
  return n;
}
