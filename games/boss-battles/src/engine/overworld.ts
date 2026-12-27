/**
 * The fake overworld and save progression (spec §5): shuffled bosses, unlocks, flags and stars. The
 * Extended Roster adds three branch nodes (9, 10, 11), each an alternative to main-path node 2, 4 or 6:
 * clearing either side of a pair opens the way on, and the other side stays open to clear any time.
 */
import type { RosterMode } from '@shared/rosterMode';
import { characterIds, FINAL_BOSS_ID, regularIds } from './characters';
import { shuffle } from './prng';
import type { CharacterId, RegularId, SaveData } from './types';

/** Classic node count: nodes 0–7 are friends, node 8 is the Chaos Castle. */
export const NODE_COUNT = 9;
export const FINAL_NODE = NODE_COUNT - 1;
/** Extended adds branch nodes 9, 10 and 11. */
export const EXTENDED_NODE_COUNT = 12;

/** Each branch node and the main-path node it is an alternative to. */
export const BRANCH_TWINS: Readonly<Record<number, number>> = { 9: 2, 10: 4, 11: 6 };
const MAIN_TWINS: Readonly<Record<number, number>> = { 2: 9, 4: 10, 6: 11 };

/** Node centres on the 480x270 island map: a winding path, Chaos Castle at the top, then the branches. */
export const NODE_POSITIONS: readonly { x: number; y: number }[] = [
  { x: 62, y: 222 },
  { x: 132, y: 192 },
  { x: 92, y: 140 },
  { x: 162, y: 104 },
  { x: 244, y: 138 },
  { x: 318, y: 196 },
  { x: 392, y: 160 },
  { x: 344, y: 96 },
  { x: 418, y: 62 },
  { x: 179, y: 159 },
  { x: 252, y: 87 },
  { x: 290, y: 151 },
];

const CLASSIC_ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8];
/** The extended map walked left to right, each branch right after its twin. */
const EXTENDED_ORDER = [0, 1, 2, 9, 3, 4, 10, 5, 6, 11, 7, 8];

const isExtended = (save: Pick<SaveData, 'rosterMode'>) => save.rosterMode === 'extended';

/** How many nodes this save's map has (9 classic, 12 extended). */
export function nodeCount(save: Pick<SaveData, 'rosterMode'>): number {
  return isExtended(save) ? EXTENDED_NODE_COUNT : NODE_COUNT;
}

/** The paths drawn between nodes (the extended map adds each branch's split and rejoin). */
export function nodeLinks(save: Pick<SaveData, 'rosterMode'>): [number, number][] {
  const links: [number, number][] = CLASSIC_ORDER.slice(1).map((i) => [i - 1, i]);
  if (!isExtended(save)) return links;
  for (const [branch, twin] of Object.entries(BRANCH_TWINS)) {
    links.push([twin - 1, Number(branch)], [Number(branch), twin + 1]);
  }
  return links;
}

/** A node's map label: "3", or "3A" / "3B" for the two sides of an Extended fork. */
export function nodeLabel(save: SaveData, node: number): string {
  const twin = BRANCH_TWINS[node];
  if (twin !== undefined) return `${twin + 1}B`;
  return isExtended(save) && MAIN_TWINS[node] !== undefined ? `${node + 1}A` : String(node + 1);
}

/** The rank slot a node's fight uses: a branch node matches its twin; the castle is slot 9. */
export function nodeSlot(node: number): number {
  return (BRANCH_TWINS[node] ?? node) + 1;
}

export function emptySave(mode: RosterMode = 'classic'): SaveData {
  return {
    starterId: null,
    bossOrder: [],
    unlockedIds: [],
    activeHeroId: null,
    clearedBossIds: [],
    noHitBossIds: [],
    finalBossCheckpointPhase4: false,
    bossDefeated: false,
    unlockAllPartyMode: false,
    muted: false,
    rosterMode: mode,
  };
}

/** A fresh random order of the other friends (8 classic, 11 extended). */
export function shuffledBossOrder(
  starterId: RegularId,
  seed: number,
  mode: RosterMode = 'classic',
): RegularId[] {
  const holder = { rngState: seed | 0 };
  return shuffle(
    holder,
    regularIds(mode).filter((id) => id !== starterId),
  );
}

/** First launch / reset: the starter is the only unlocked hero and the other friends are shuffled. */
export function newSave(
  starterId: RegularId,
  seed: number,
  partyMode = false,
  mode: RosterMode = 'classic',
): SaveData {
  return {
    ...emptySave(mode),
    starterId,
    bossOrder: shuffledBossOrder(starterId, seed, mode),
    unlockedIds: [starterId],
    activeHeroId: starterId,
    unlockAllPartyMode: partyMode,
  };
}

/** Boss at node `index`; node 8 is always the Chaos Castle and branch nodes 9–11 take `bossOrder[8..10]`. */
export function nodeBoss(save: Pick<SaveData, 'bossOrder'>, index: number): CharacterId | null {
  if (index === FINAL_NODE) return FINAL_BOSS_ID;
  return save.bossOrder[index > FINAL_NODE ? index - 1 : index] ?? null;
}

export function isNodeCleared(save: SaveData, index: number): boolean {
  const boss = nodeBoss(save, index);
  if (!boss) return false;
  return boss === FINAL_BOSS_ID ? save.bossDefeated : save.clearedBossIds.includes(boss);
}

/** A main-path step is done when its node, or its branch twin, is cleared. */
function stepCleared(save: SaveData, index: number): boolean {
  const twin = isExtended(save) ? MAIN_TWINS[index] : undefined;
  return isNodeCleared(save, index) || (twin !== undefined && isNodeCleared(save, twin));
}

/** Main-path steps done (a branch pair counts once) plus the castle, out of 9 in either roster. */
export function campaignSteps(save: SaveData): { done: number; total: number } {
  let done = 0;
  for (let i = 0; i < FINAL_NODE; i++) if (stepCleared(save, i)) done += 1;
  if (save.bossDefeated) done += 1;
  return { done, total: NODE_COUNT };
}

/**
 * Nodes unlock one by one along the path; a branch node opens with its twin, and the node after a
 * pair opens when either side is cleared. The castle needs every step of the path (one side per pair).
 */
export function isNodeUnlocked(save: SaveData, index: number): boolean {
  if (index < 0 || index >= nodeCount(save)) return false;
  if (save.unlockAllPartyMode) return true;
  const twin = BRANCH_TWINS[index];
  if (twin !== undefined) return isNodeUnlocked(save, twin);
  if (index === FINAL_NODE) {
    if (!isExtended(save)) return save.bossOrder.every((id) => save.clearedBossIds.includes(id));
    return CLASSIC_ORDER.slice(0, FINAL_NODE).every((i) => stepCleared(save, i));
  }
  return index === 0 || stepCleared(save, index - 1);
}

/**
 * Where the chibi hero marches after a win: the next open step of the main path (a pair counts once
 * either side is cleared), then the castle, then any branch side left behind.
 */
export function nextNode(save: SaveData): number {
  for (let i = 0; i < FINAL_NODE; i++) {
    if (stepCleared(save, i)) continue;
    if (isNodeUnlocked(save, i)) return i;
  }
  if (isNodeUnlocked(save, FINAL_NODE) && !isNodeCleared(save, FINAL_NODE)) return FINAL_NODE;
  const order = isExtended(save) ? EXTENDED_ORDER : CLASSIC_ORDER;
  return order.find((i) => isNodeUnlocked(save, i) && !isNodeCleared(save, i)) ?? FINAL_NODE;
}

/** Hops back or forward along the map's walking order to the nearest unlocked node; stays put at the ends. */
export function hopNode(save: SaveData, from: number, dir: -1 | 1): number {
  const order = isExtended(save) ? EXTENDED_ORDER : CLASSIC_ORDER;
  const at = order.indexOf(from);
  if (at < 0) return from;
  for (let i = at + dir; i >= 0 && i < order.length; i += dir)
    if (isNodeUnlocked(save, order[i])) return order[i];
  return from;
}

/** Heroes the player may swap to on the overworld. */
export function playableIds(save: SaveData): CharacterId[] {
  if (save.unlockAllPartyMode) {
    return save.bossDefeated ? [...characterIds(save.rosterMode)] : [...regularIds(save.rosterMode)];
  }
  return characterIds(save.rosterMode).filter((id) => save.unlockedIds.includes(id));
}

export type ClearOutcome = {
  save: SaveData;
  recruited: CharacterId | null;
  newStar: boolean;
  gameComplete: boolean;
};

/** Records a win: recruit the boss, plant the flag, award the No-Hit star, finish the game. */
export function applyClear(save: SaveData, bossId: CharacterId, noHit: boolean): ClearOutcome {
  const next: SaveData = {
    ...save,
    unlockedIds: [...save.unlockedIds],
    clearedBossIds: [...save.clearedBossIds],
    noHitBossIds: [...save.noHitBossIds],
  };
  const recruited = next.unlockedIds.includes(bossId) ? null : bossId;
  if (recruited) next.unlockedIds.push(bossId);
  if (!next.clearedBossIds.includes(bossId)) next.clearedBossIds.push(bossId);
  const newStar = noHit && !next.noHitBossIds.includes(bossId);
  if (newStar) next.noHitBossIds.push(bossId);
  const gameComplete = bossId === FINAL_BOSS_ID && !save.bossDefeated;
  if (bossId === FINAL_BOSS_ID) {
    next.bossDefeated = true;
    next.finalBossCheckpointPhase4 = false;
  }
  return { save: next, recruited, newStar, gameComplete };
}

/** Validates any stored shape back into a well-formed save (older or hand-edited data). */
export function sanitizeSave(raw: unknown): SaveData {
  const saved = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const list = (value: unknown) => (Array.isArray(value) ? value : []);
  // Same rule as `savedRosterMode`: anything but `extended` (including a missing field) is classic.
  const rosterMode: RosterMode = saved.rosterMode === 'extended' ? 'extended' : 'classic';
  const friends = regularIds(rosterMode);
  const everyone = characterIds(rosterMode);
  const isFriend = (id: string): id is RegularId => (friends as readonly string[]).includes(id);
  const starterId = typeof saved.starterId === 'string' && isFriend(saved.starterId) ? saved.starterId : null;
  if (!starterId)
    return {
      ...emptySave(rosterMode),
      unlockAllPartyMode: saved.unlockAllPartyMode === true,
      muted: saved.muted === true,
    };
  const order = list(saved.bossOrder).filter(
    (id, i, all): id is RegularId =>
      typeof id === 'string' && isFriend(id) && id !== starterId && all.indexOf(id) === i,
  );
  // A broken order is rebuilt deterministically so the save stays usable.
  const bossOrder =
    order.length === friends.length - 1
      ? order
      : [...order, ...friends.filter((id) => id !== starterId && !order.includes(id))];
  const bossDefeated = saved.bossDefeated === true;
  const unlocked = list(saved.unlockedIds);
  const unlockedIds = everyone.filter(
    (id) => id === starterId || (unlocked.includes(id) && (id !== FINAL_BOSS_ID || bossDefeated)),
  );
  const cleared = list(saved.clearedBossIds);
  const clearedBossIds = friends.filter((id) => cleared.includes(id) && id !== starterId);
  const stars = list(saved.noHitBossIds);
  const noHitBossIds = everyone.filter(
    (id) =>
      stars.includes(id) &&
      (clearedBossIds.includes(id as RegularId) || (id === FINAL_BOSS_ID && bossDefeated)),
  );
  const active = typeof saved.activeHeroId === 'string' ? saved.activeHeroId : null;
  const partyMode = saved.unlockAllPartyMode === true;
  const base: SaveData = {
    starterId,
    bossOrder,
    unlockedIds,
    activeHeroId: starterId,
    clearedBossIds,
    noHitBossIds,
    finalBossCheckpointPhase4: saved.finalBossCheckpointPhase4 === true,
    bossDefeated,
    unlockAllPartyMode: partyMode,
    muted: saved.muted === true,
    rosterMode,
  };
  const pool = playableIds(base);
  base.activeHeroId = active && (pool as string[]).includes(active) ? (active as CharacterId) : starterId;
  return base;
}
