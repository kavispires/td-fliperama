import { isExtendedCharacter, type RosterMode } from '@shared/rosterMode';
import {
  ACROBAT_BOUNCE_PEAK,
  ACROBAT_JUMP_PEAK,
  GLAMOUR_COYOTE,
  GLAMOUR_MAGNET,
  HEAVY_BURST_SEC,
  STOMP_BURST_SEC,
  TURBO_BURST_SEC,
  TURBO_LEAN_BOOST,
} from './constants';
import type { CharacterSpec, FriendId, RiderId, RoleId, RolePerks, VillainId } from './types';

/**
 * The 12 friends, three per front-seat role. Display names and colors match the other games (Kabum!). Alessia, Liana and Mateus
 * only ride with the hub's Extended Roster on.
 */
export const CHARACTERS: Readonly<Record<FriendId, CharacterSpec>> = {
  bia: { id: 'bia', name: 'Bia', role: 'acrobat', color: '#2563EB' },
  astephanie: { id: 'astephanie', name: 'AStephanie', role: 'acrobat', color: '#A855F7' },
  alessia: { id: 'alessia', name: 'Alessia', role: 'acrobat', color: '#EC4899' },
  kavis: { id: 'kavis', name: 'Kavis', role: 'turbo', color: '#06B6D4' },
  didigo: { id: 'didigo', name: 'Didigo', role: 'turbo', color: '#1E3A8A' },
  drica: { id: 'drica', name: 'Drica', role: 'turbo', color: '#EAB308' },
  marcelo: { id: 'marcelo', name: 'Marcelo', role: 'heavy', color: '#D97706' },
  maris: { id: 'maris', name: 'Maris', role: 'heavy', color: '#22D3EE' },
  mateus: { id: 'mateus', name: 'Mateus', role: 'heavy', color: '#E2E8F0' },
  flaviane: { id: 'flaviane', name: 'Flaviane', role: 'glamour', color: '#38BDF8' },
  mariana: { id: 'mariana', name: 'Mariana', role: 'glamour', color: '#EF4444' },
  liana: { id: 'liana', name: 'Liana', role: 'glamour', color: '#F9A8D4' },
};

/** The secret playable rider (unlocked by the golden-mug stamp on all 21 rides). */
export const SECRET_RIDER = 'kafladidristemarmaris' satisfies RiderId;

/** Everyone who can sit in the car: the friends plus the secret rider (Wild: every role's power at once). */
export const RIDERS: Readonly<Record<RiderId, CharacterSpec>> = {
  ...CHARACTERS,
  kafladidristemarmaris: {
    id: SECRET_RIDER,
    name: 'Kafladidristemarmaris',
    role: 'wild',
    color: '#A855F7',
  },
};

/** Every friend, grouped by role (Acrobat, Turbo, Heavy, Glamour). */
export const ALL_FRIEND_IDS: readonly FriendId[] = Object.keys(CHARACTERS) as FriendId[];

/** The friend roles in display order (`wild` is the secret rider's and never listed). */
export const ROLE_IDS: readonly RoleId[] = ['acrobat', 'turbo', 'heavy', 'glamour'];

/** The chase villains' display names. */
export const VILLAIN_NAMES: Readonly<Record<VillainId, string>> = {
  yvolanda: 'Yvolanda',
  kafladidristemarmaris: 'Kafladidristemarmaris',
};

/** The friends available in `mode`: classic drops Alessia, Liana and Mateus. */
export function friendIds(mode: RosterMode): FriendId[] {
  return mode === 'extended' ? [...ALL_FRIEND_IDS] : ALL_FRIEND_IDS.filter((id) => !isExtendedCharacter(id));
}

/** The friends who share `role`, in roster order. */
export function friendsWithRole(role: RoleId, mode: RosterMode = 'extended'): FriendId[] {
  return friendIds(mode).filter((id) => CHARACTERS[id].role === role);
}

export function roleOf(id: RiderId): RoleId {
  return RIDERS[id].role;
}

/** The neutral perk set (also what every role gets with Pure Skins / `equalStats`). */
export const NEUTRAL_PERKS: RolePerks = {
  jumpPeakMult: 1,
  bouncePeakMult: 1,
  leanBoostMult: 1,
  stompBurstSec: STOMP_BURST_SEC,
  smashesBarrels: false,
  magnetBonus: 0,
  coyoteBonus: 0,
};

/**
 * The front-seat perk for a role:
 * - Acrobat: +7% jump peak, +14% bounce height.
 * - Turbo: +10% lean-boost speed, 0.70 s stomp burst.
 * - Heavy: smashes small rolling barrels safely, 0.85 s stomp burst.
 * - Glamour: +17 px pickup magnet, +0.04 s coyote time.
 * - Wild (secret): a bigger dose of all four at once.
 */
export function rolePerks(role: RoleId, equalStats = false): RolePerks {
  if (equalStats) return NEUTRAL_PERKS;
  switch (role) {
    case 'acrobat':
      return { ...NEUTRAL_PERKS, jumpPeakMult: ACROBAT_JUMP_PEAK, bouncePeakMult: ACROBAT_BOUNCE_PEAK };
    case 'turbo':
      return { ...NEUTRAL_PERKS, leanBoostMult: TURBO_LEAN_BOOST, stompBurstSec: TURBO_BURST_SEC };
    case 'heavy':
      return { ...NEUTRAL_PERKS, smashesBarrels: true, stompBurstSec: HEAVY_BURST_SEC };
    case 'glamour':
      return { ...NEUTRAL_PERKS, magnetBonus: GLAMOUR_MAGNET, coyoteBonus: GLAMOUR_COYOTE };
    case 'wild':
      return {
        jumpPeakMult: 1.1,
        bouncePeakMult: 1.2,
        leanBoostMult: 1.12,
        stompBurstSec: 0.9,
        smashesBarrels: true,
        magnetBonus: 24,
        coyoteBonus: 0.06,
      };
  }
}

/**
 * Each friend's twist on their role: one stat nudged up, or a small extra borrowed from another role. Kafla has
 * none (Wild already stacks everything).
 */
export const RIDER_TWISTS: Readonly<Record<FriendId, Partial<RolePerks>>> = {
  bia: { jumpPeakMult: 1.11 },
  astephanie: { bouncePeakMult: 1.22 },
  alessia: { coyoteBonus: 0.04 },
  kavis: { leanBoostMult: 1.15 },
  didigo: { stompBurstSec: 0.9 },
  drica: { magnetBonus: 10 },
  marcelo: { stompBurstSec: 1.05 },
  maris: { leanBoostMult: 1.05 },
  mateus: { bouncePeakMult: 1.08 },
  flaviane: { magnetBonus: 26 },
  mariana: { coyoteBonus: 0.08 },
  liana: { jumpPeakMult: 1.05 },
};

/** The driver's live perks: their role's set plus their personal twist (neutral with Pure Skins). */
export function riderPerks(id: RiderId, equalStats = false): RolePerks {
  if (equalStats) return NEUTRAL_PERKS;
  const twist = id === SECRET_RIDER ? {} : RIDER_TWISTS[id];
  return { ...rolePerks(roleOf(id)), ...twist };
}
