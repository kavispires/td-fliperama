import { ALL_FRIEND_IDS, roleOf, SECRET_RIDER } from './characters';
import { LEVEL_IDS } from './levels';
import { pick, seedFrom, shuffle } from './prng';
import type { FriendId, LevelId, RiderId } from './types';

/*
 * Who you can ride with. You start alone (your "Who are you?" friend); clearing the tutorial brings a partner
 * with a different role; every other roster friend hides in a mystery box on one of the 21 rides and joins
 * when that ride is cleared with the box broken. Kafladidristemarmaris rides once every ride has its golden
 * mug stamp. Pure functions over the save's fields, so the store, menus and tests share them.
 */

/** The save fields the unlock rules read. */
export type UnlockSave = {
  playerId: FriendId | null;
  partnerId: FriendId | null;
  unlocked: readonly FriendId[];
  unlockSeed: number;
  unlockAll: boolean;
  rides: Partial<Record<LevelId, { cleared: boolean; golden: boolean }>>;
};

/** A random partner (seeded) whose role differs from the player's; null if the roster has none. */
export function pickPartner(player: FriendId, roster: readonly FriendId[], seed: number): FriendId | null {
  const candidates = ALL_FRIEND_IDS.filter(
    (id) => roster.includes(id) && id !== player && roleOf(id) !== roleOf(player),
  );
  if (candidates.length === 0) return null;
  return pick({ rngState: seedFrom(seed ^ 0x5eed) }, candidates);
}

/**
 * Which ride hides which friend: the roster minus the player and partner, shuffled by `seed` and spread evenly
 * over the 21 rides (Classic 7 → every 3rd ride, Extended 10 → every 2nd–3rd).
 */
export function boxSlots(
  roster: readonly FriendId[],
  seed: number,
  player: FriendId | null,
  partner: FriendId | null,
): Partial<Record<LevelId, FriendId>> {
  const pool = shuffle(
    { rngState: seedFrom(seed) },
    ALL_FRIEND_IDS.filter((id) => roster.includes(id) && id !== player && id !== partner),
  );
  const slots: Partial<Record<LevelId, FriendId>> = {};
  const spacing = LEVEL_IDS.length / Math.max(1, pool.length);
  for (const [index, id] of pool.entries()) slots[LEVEL_IDS[Math.floor((index + 0.5) * spacing)]] = id;
  return slots;
}

/** The golden-mug stamp is on all 21 rides: Kafladidristemarmaris can ride. */
export function kaflaUnlocked(rides: UnlockSave['rides']): boolean {
  return LEVEL_IDS.every((id) => rides[id]?.golden === true);
}

/** True when `id` can sit in the car with this save (everyone in the roster with Unlock All). */
export function isRiderAvailable(save: UnlockSave, roster: readonly FriendId[], id: RiderId): boolean {
  if (id === SECRET_RIDER) return kaflaUnlocked(save.rides);
  if (!roster.includes(id)) return false;
  return save.unlockAll || id === save.playerId || id === save.partnerId || save.unlocked.includes(id);
}

/** The riders open for the pair picker, Random pair, Swap and Endless, in roster order (Kafla last). */
export function availableFriends(save: UnlockSave, roster: readonly FriendId[]): RiderId[] {
  const riders: RiderId[] = ALL_FRIEND_IDS.filter((id) => isRiderAvailable(save, roster, id));
  if (kaflaUnlocked(save.rides)) riders.push(SECRET_RIDER);
  return riders;
}

/**
 * What a ride's session needs for its mystery box: the still-locked friend inside, or a coin burst once that
 * friend has joined. Empty on rides without a box (and on the tutorial).
 */
export function boxConfig(
  save: UnlockSave,
  roster: readonly FriendId[],
  levelId: LevelId,
): { boxFriend?: FriendId; boxCoins?: boolean } {
  const friend = boxSlots(roster, save.unlockSeed, save.playerId, save.partnerId)[levelId];
  if (!friend) return {};
  return isRiderAvailable(save, roster, friend) ? { boxCoins: true } : { boxFriend: friend };
}

/** The saved pair if both riders are available, else the player with the partner (or solo). */
export function playablePair(
  save: UnlockSave,
  roster: readonly FriendId[],
  saved: readonly [RiderId, RiderId],
): [RiderId, RiderId | null] {
  if (saved[0] !== saved[1] && saved.every((id) => isRiderAvailable(save, roster, id)))
    return [saved[0], saved[1]];
  const open = availableFriends(save, roster);
  const front = save.playerId && open.includes(save.playerId) ? save.playerId : (open[0] ?? saved[0]);
  const back =
    save.partnerId && save.partnerId !== front && open.includes(save.partnerId) ? save.partnerId : null;
  return [front, back ?? open.find((id) => id !== front) ?? null];
}
