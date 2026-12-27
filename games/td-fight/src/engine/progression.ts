import type { RosterMode } from '@shared/rosterMode';
import { ALL_FIGHTER_IDS, FIGHTERS, rosterFighterIds } from './fighters';
import { randomInt } from './prng';
import type { FighterId, OpponentId, StageId } from './types';

export interface StageInfo {
  id: StageId;
  name: string;
}

export const GENERIC_STAGES: StageInfo[] = [
  { id: 'backyard', name: 'Backyard BBQ' },
  { id: 'rooftop', name: 'Rooftop Arcade' },
  { id: 'boardwalk', name: 'Sunset Boardwalk' },
  { id: 'downtown', name: 'Downtown Street' },
];

export const BOSS_STAGE: StageId = 'cosmic';
export const FUSION_STAGE: StageId = 'sanctum';

const HOME_NAMES: Record<FighterId, string> = {
  kavis: 'Neon Karaoke Bar',
  flaviane: 'Midnight Mug Café',
  marcelo: 'Critical Hit Game Room',
  mariana: 'Riptide Beach',
  didigo: 'High Voltage Lab',
  drica: 'Pumpkin Hollow',
  astephanie: '$1.99 Store',
  maris: 'Sunrise Pilates Loft',
  bia: 'Big Top Circus',
  alessia: 'Floodlit Soccer Pitch',
  liana: 'Sunny Playground',
  mateus: "Kids' Hospital Clinic",
};

/** Every friend's home stage (the Extended Roster's three included). */
export const HOME_STAGES: StageInfo[] = ALL_FIGHTER_IDS.map((id) => ({
  id,
  name: `${HOME_NAMES[id]} · ${FIGHTERS[id].name}`,
}));

/** Home stages on offer: the Extended Roster's three are hidden in Classic. */
export function homeStages(mode: RosterMode): StageInfo[] {
  const ids = rosterFighterIds(mode);
  return HOME_STAGES.filter((stage) => (ids as readonly StageId[]).includes(stage.id));
}

export const EXTRA_STAGES: StageInfo[] = [
  { id: 'canopy', name: 'Canopy Groove' },
  { id: 'harbor', name: 'Tidal Harbor' },
  { id: 'ruins', name: 'Blackthorn Ruins' },
  { id: 'sanctum', name: 'Amethyst Sanctum' },
];

export const STAGES: StageInfo[] = [
  ...GENERIC_STAGES,
  ...HOME_STAGES,
  ...EXTRA_STAGES,
  { id: BOSS_STAGE, name: 'Cosmic Mindscape' },
];

export interface LadderMatch {
  opponent: OpponentId;
  stageId: StageId;
}

/** Keep earned unlocks in save order, then list future recruits in a stable order. */
export function fighterUnlockOrder(
  starter: FighterId,
  unlocked: readonly FighterId[],
  mode: RosterMode = 'classic',
): FighterId[] {
  const ids = rosterFighterIds(mode);
  const earned = [...new Set([starter, ...unlocked])].filter((id) => ids.includes(id));
  const holder = { rngState: ((ALL_FIGHTER_IDS.indexOf(starter) + 1) * 0x9e3779b9) >>> 0 };
  // Shuffle the full roster first so gaining a recruit never reorders the remaining slots.
  const shuffled = ids.filter((id) => id !== starter);
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomInt(holder, i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return [...earned, ...shuffled.filter((id) => !earned.includes(id))];
}

/** Every other friend in `rosterOrder` (8 classic, 11 Extended), the fusion rival, then the final boss. */
export function buildLadder(playerId: FighterId, rosterOrder: readonly FighterId[]): LadderMatch[] {
  const matches: LadderMatch[] = rosterOrder
    .filter((id) => id !== playerId)
    .map((opponent) => ({
      opponent,
      stageId: opponent,
    }));
  matches.push({ opponent: 'fusion', stageId: FUSION_STAGE }, { opponent: 'boss', stageId: BOSS_STAGE });
  return matches;
}

export function stageName(id: StageId): string {
  return STAGES.find((stage) => stage.id === id)?.name ?? id;
}
