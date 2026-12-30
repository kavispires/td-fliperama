import { rosterOrder } from '@shared/rosterOrder';
import { CHARACTERS, SECRET_RIDER } from '../engine/characters';
import { LEVEL_IDS } from '../engine/levels';
import type { FriendId, RiderId } from '../engine/types';
import { boxSlots, isRiderAvailable, kaflaUnlocked, pickPartner, type UnlockSave } from '../engine/unlocks';

/**
 * One Pair Select tile: an open rider, or a locked friend shown as a silhouette with where they hide
 * (`foundIn`, a 1-based ride number) or that they join after the tutorial (`afterTutorial`).
 */
export type PairTile = { id: RiderId; open: boolean; foundIn: number | null; afterTutorial: boolean };

/**
 * The picker's tiles: open riders first, then locked roster friends. The secret rider appears only once
 * unlocked (no silhouette or hint before that).
 */
export function pairTiles(
  save: UnlockSave & { tutorialDone: boolean },
  roster: readonly FriendId[],
): PairTile[] {
  const partner =
    save.partnerId ??
    (!save.tutorialDone && save.playerId && save.unlockSeed
      ? pickPartner(save.playerId, roster, save.unlockSeed)
      : null);
  const slots = boxSlots(roster, save.unlockSeed, save.playerId, partner);
  const rideOf = new Map<FriendId, number>();
  for (const [levelId, id] of Object.entries(slots)) rideOf.set(id, LEVEL_IDS.indexOf(levelId as never) + 1);
  const open = (id: FriendId) =>
    (save.tutorialDone || save.unlockAll || id === save.playerId) && isRiderAvailable(save, roster, id);
  const tiles: PairTile[] = rosterOrder(roster, (id) => CHARACTERS[id].name, open).map((id) => {
    const isOpen = open(id);
    return {
      id,
      open: isOpen,
      foundIn: isOpen ? null : (rideOf.get(id) ?? null),
      afterTutorial: !isOpen && id === partner,
    };
  });
  if (kaflaUnlocked(save.rides))
    tiles.push({ id: SECRET_RIDER, open: true, foundIn: null, afterTutorial: false });
  return tiles;
}

/**
 * The Stats screen's rows: every open rider in picker order (the secret rider only once unlocked, so her row
 * never gives her away), and how many roster friends are still locked.
 */
export function statsRoster(
  save: UnlockSave & { tutorialDone: boolean },
  roster: readonly FriendId[],
): { riders: RiderId[]; locked: number } {
  const tiles = pairTiles(save, roster);
  return {
    riders: tiles.filter((tile) => tile.open).map((tile) => tile.id),
    locked: tiles.filter((tile) => !tile.open).length,
  };
}
