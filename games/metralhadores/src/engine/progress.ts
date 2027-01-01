/** Save-data rules (spec §2, §11.5): unlocks, stage progress and best scores. Pure, so tests cover it. */

import { type RosterMode, savedRosterMode } from '@shared/rosterMode';
import { rosterOrder as sharedRosterOrder } from '@shared/rosterOrder';
import { mergeStatBooks, sanitizeStatBook } from '@shared/stats';
import { BOSSES } from './bosses';
import { ALL_CHARACTER_IDS, CHARACTERS, charactersFor, EXTENDED_CHARACTER_IDS, STARTER } from './characters';
import { TONIC_CHECKPOINTS, TONIC_GIFT_KILLS, TONIC_MAX } from './constants';
import { QUARTERS } from './damage';
import { ENEMIES, REGULAR_ENEMIES } from './enemies';
import { shuffle } from './prng';
import { FINAL_STAGE, STAGES, stageRoster } from './stages';
import { type HeroBook, STAT_BESTS, STAT_KEYS } from './stats';
import type {
  BossId,
  CharacterId,
  EnemyKind,
  HeroStats,
  HordeBossId,
  SaveData,
  TonicProgress,
} from './types';

/** The stages' built-in cage order (the 8 boss stages before the tower). */
const DEFAULT_ORDER = STAGES.flatMap((stage) => (stage.rescues ? [stage.rescues] : []));

/** The Classic Roster's cages: one on each boss stage before the tower (a Megamix gifts a Biotônico instead). */
const CLASSIC_CAGES: readonly number[] = STAGES.flatMap((stage) => (stage.rescues ? [stage.index] : []));

/**
 * The built-in order with `starter` swapped out for Flaviane (older saves had no shuffled order); the
 * Extended Roster appends its three friends.
 */
export function defaultRescueOrder(starter: CharacterId, mode: RosterMode = 'classic'): CharacterId[] {
  const order = mode === 'extended' ? [...DEFAULT_ORDER, ...EXTENDED_CHARACTER_IDS] : DEFAULT_ORDER;
  return order.map((id) => (id === starter ? STARTER : id));
}

/**
 * Where a stage's caged friend sits in `rescueOrder`, or null without a cage: the Classic Roster cages one
 * friend per boss stage, the Extended Roster one per stage before the tower (Megamix included).
 */
function rescueSlot(mode: RosterMode, stage: number): number | null {
  if (!isStage(stage) || stage === FINAL_STAGE) return null;
  if (mode === 'extended') return stage;
  const slot = CLASSIC_CAGES.indexOf(stage);
  return slot < 0 ? null : slot;
}

/** "Who are you?": `who` starts free and alone; the others are shuffled into the stages' cages. */
export function newSave(who: CharacterId, seed: number, mode: RosterMode = 'classic'): SaveData {
  const holder = { rngState: seed | 0 };
  return {
    ...emptySave(mode),
    who,
    rescueOrder: shuffle(
      holder,
      charactersFor(mode).filter((id) => id !== who),
    ),
    unlockedCharacters: [who],
    selectedCharacter: who,
  };
}

/** The friend caged at the end of `stage` on this save; none for the tower or a Classic Megamix. */
export function stageRescue(
  save: Pick<SaveData, 'rescueOrder' | 'rosterMode'>,
  stage: number,
): CharacterId | null {
  const slot = rescueSlot(save.rosterMode, stage);
  return slot === null ? null : (save.rescueOrder[slot] ?? null);
}

/** The stage (1-based) whose cage holds `id` on this save, or 0 for the starter. */
export function rescueStageOf(save: SaveData, id: CharacterId): number {
  return STAGES.findIndex((_, stage) => stageRescue(save, stage) === id) + 1;
}

export function emptySave(mode: RosterMode = 'classic'): SaveData {
  return {
    who: null,
    rosterMode: mode,
    rescueOrder: defaultRescueOrder(STARTER, mode),
    unlockedCharacters: [STARTER],
    selectedCharacter: STARTER,
    resting: null,
    highestUnlockedStage: 0,
    clearedStages: [],
    bestScores: {},
    exaggeratedGoo: true,
    unlockAllPartyMode: false,
    storySeen: [],
    tonicsTaken: [],
    kills: {},
    stats: {},
    tonicProgress: {},
    debuts: {},
  };
}

const isCharacter = (value: unknown): value is CharacterId =>
  typeof value === 'string' && (ALL_CHARACTER_IDS as readonly string[]).includes(value);

const isStage = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= FINAL_STAGE;

/** Repairs an older, partial or hand-edited save (every field gets a safe default). */
export function sanitizeSave(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') return emptySave();
  const data = raw as Partial<Record<keyof SaveData, unknown>>;
  const rosterMode = savedRosterMode(data.rosterMode);
  const roster = charactersFor(rosterMode);
  const who = isCharacter(data.who) && roster.includes(data.who) ? data.who : null;
  const starter = who ?? STARTER;
  const others = roster.filter((id) => id !== starter);
  const order = Array.isArray(data.rescueOrder) ? data.rescueOrder : [];
  const rescueOrder =
    order.length === others.length && others.every((id) => order.includes(id))
      ? (order as CharacterId[])
      : defaultRescueOrder(starter, rosterMode);
  const cleared = Array.isArray(data.clearedStages)
    ? [...new Set(data.clearedStages.filter(isStage))].sort((a, b) => a - b)
    : [];
  // Friends are unlocked by their own cage: the starter plus whoever the cleared stages freed.
  const freed = cleared.map((stage) => stageRescue({ rescueOrder, rosterMode }, stage));
  const unlockedCharacters = roster.filter((id) => id === starter || freed.includes(id));
  const scores: Record<number, number> = {};
  if (data.bestScores && typeof data.bestScores === 'object') {
    for (const [key, value] of Object.entries(data.bestScores)) {
      const stage = Number(key);
      if (isStage(stage) && typeof value === 'number' && Number.isFinite(value) && value > 0)
        scores[stage] = Math.round(value);
    }
  }
  const selected = isCharacter(data.selectedCharacter) ? data.selectedCharacter : starter;
  // A save from before the Stats screen (no `stats` yet) starts from its old per-friend totals.
  const stats = sanitizeStats(
    data.stats === undefined ? heroStatsToBook((raw as { heroStats?: unknown }).heroStats) : data.stats,
  );
  return {
    who,
    rosterMode,
    rescueOrder,
    unlockedCharacters,
    selectedCharacter: unlockedCharacters.includes(selected) ? selected : starter,
    resting: isCharacter(data.resting) && roster.includes(data.resting) ? data.resting : null,
    highestUnlockedStage: isStage(data.highestUnlockedStage) ? data.highestUnlockedStage : 0,
    clearedStages: cleared,
    bestScores: scores,
    exaggeratedGoo: data.exaggeratedGoo !== false,
    unlockAllPartyMode: data.unlockAllPartyMode === true,
    storySeen: Array.isArray(data.storySeen)
      ? [...new Set(data.storySeen.filter((key): key is string => typeof key === 'string'))]
      : [],
    tonicsTaken: sanitizeTonics(data.tonicsTaken),
    kills: sanitizeKills(data.kills, cleared),
    stats,
    tonicProgress: sanitizeTonicProgress(data.tonicProgress, stats),
    debuts: sanitizeDebuts(data.debuts, stats),
  };
}

/**
 * Keeps valid debut stages. A save from before debuts were tracked marks everyone who already played as
 * debuted (−1), so nobody loses a bottle they could have had.
 */
function sanitizeDebuts(raw: unknown, stats: HeroBook): SaveData['debuts'] {
  const debuts: SaveData['debuts'] = {};
  if (raw && typeof raw === 'object') {
    for (const [id, stage] of Object.entries(raw))
      if (isCharacter(id) && (stage === -1 || isStage(stage))) debuts[id] = stage;
    return debuts;
  }
  for (const id of Object.keys(stats)) debuts[id as CharacterId] = -1;
  return debuts;
}

/** `id` starts their first campaign run on `stage`: that stage never offers them a bottle. */
export function recordDebut(save: SaveData, id: CharacterId, stage: number): SaveData {
  if (save.unlockAllPartyMode || save.debuts[id] !== undefined || !isStage(stage)) return save;
  return { ...save, debuts: { ...save.debuts, [id]: stage } };
}

const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

function sanitizeHeroStats(raw: unknown): Partial<Record<CharacterId, HeroStats>> {
  const stats: Partial<Record<CharacterId, HeroStats>> = {};
  if (!raw || typeof raw !== 'object') return stats;
  for (const [id, value] of Object.entries(raw)) {
    if (!isCharacter(id) || !value || typeof value !== 'object') continue;
    const { kills, damageTaken } = value as Partial<Record<keyof HeroStats, unknown>>;
    stats[id] = { kills: count(kills), damageTaken: count(damageTaken) };
  }
  return stats;
}

/** Keeps known friends and stats with finite, positive values. */
export function sanitizeStats(raw: unknown): HeroBook {
  return sanitizeStatBook(raw, ALL_CHARACTER_IDS, STAT_KEYS);
}

/** Save v3's `heroStats` as the Stats screen's kills and damage taken (a friend who played keeps a row). */
function heroStatsToBook(raw: unknown): HeroBook {
  const book: HeroBook = {};
  for (const [id, { kills, damageTaken }] of Object.entries(sanitizeHeroStats(raw)))
    book[id as CharacterId] = { kills, damageTaken };
  return book;
}

/**
 * Save v4 adds the Stats screen: each friend's v3 `heroStats` (kills, quarter hearts lost) seed their `stats`,
 * which take over as the only record of those numbers. Leaves the rest of a persisted blob alone.
 */
export function migrateHeroStats(persisted: unknown): unknown {
  if (!persisted || typeof persisted !== 'object') return persisted;
  const blob = persisted as { save?: Record<string, unknown> };
  if (!blob.save || typeof blob.save !== 'object') return persisted;
  const { heroStats, ...save } = blob.save;
  return { ...blob, save: { ...save, stats: heroStatsToBook(heroStats) } };
}

/**
 * Save v1 counted whole hearts lost per hero; v2 counts quarter hearts. Scales the stored totals of a persisted
 * blob (`{ save, … }`) so old records still read the same.
 */
export function migrateHeartsToQuarters(persisted: unknown): unknown {
  if (!persisted || typeof persisted !== 'object') return persisted;
  const blob = persisted as { save?: { heroStats?: unknown } };
  const stats = blob.save?.heroStats;
  if (!stats || typeof stats !== 'object') return persisted;
  const scaled: Record<string, unknown> = {};
  for (const [id, value] of Object.entries(stats)) {
    const v = value as Partial<Record<keyof HeroStats, unknown>> | null;
    scaled[id] =
      v && typeof v === 'object' && typeof v.damageTaken === 'number'
        ? { ...v, damageTaken: v.damageTaken * QUARTERS }
        : value;
  }
  return { ...blob, save: { ...blob.save, heroStats: scaled } };
}

/** Save v2's 9 stages (0..8) and where each sits in the 12-stage campaign. */
const OLD_STAGE_TO_NEW: readonly number[] = [0, 1, 2, 4, 5, 6, 8, 9, 11];

/**
 * v2's Extended Roster caged two friends on Stages 2, 5 and 8; each second friend moves into the Megamix
 * cage right after (new slot ← old slot).
 */
const EXTENDED_SLOT_FROM_OLD: readonly number[] = [0, 1, 3, 2, 4, 5, 7, 6, 8, 9, 10];

/** The Megamix credited when v2's double stage (old index) was cleared, so its second friend stays free. */
const CREDITED_MEGAMIX: Readonly<Record<number, number>> = { 1: 3, 4: 7, 7: 10 };

/**
 * Save v2 had 9 stages; v3 has 12 (three Megamix stages slot in). Remaps every stage index of a persisted
 * blob (`{ save, … }`): cleared stages, the unlock frontier, best scores, kept bottles and debuts. Story
 * keys use stage ids, so they carry over as-is.
 */
export function migrateTwelveStages(persisted: unknown): unknown {
  if (!persisted || typeof persisted !== 'object') return persisted;
  const blob = persisted as { save?: Record<string, unknown> };
  const save = blob.save;
  if (!save || typeof save !== 'object') return persisted;
  const remap = (value: unknown): number | null =>
    typeof value === 'number' && Number.isInteger(value) ? (OLD_STAGE_TO_NEW[value] ?? null) : null;
  const extended = savedRosterMode(save.rosterMode) === 'extended';
  const oldCleared = Array.isArray(save.clearedStages) ? save.clearedStages : [];
  const cleared = new Set<number>();
  for (const stage of oldCleared) {
    const to = remap(stage);
    if (to !== null) cleared.add(to);
    if (extended && typeof stage === 'number' && CREDITED_MEGAMIX[stage] !== undefined)
      cleared.add(CREDITED_MEGAMIX[stage]);
  }
  const scores: Record<string, unknown> = {};
  if (save.bestScores && typeof save.bestScores === 'object')
    for (const [key, value] of Object.entries(save.bestScores)) {
      const to = remap(Number(key));
      if (to !== null) scores[to] = value;
    }
  const tonics = Array.isArray(save.tonicsTaken)
    ? save.tonicsTaken.flatMap((key) => {
        if (typeof key !== 'string') return [];
        const [id, stage] = key.split(':');
        const to = remap(Number(stage));
        return to === null ? [] : [`${id}:${to}`];
      })
    : save.tonicsTaken;
  const debuts: Record<string, unknown> = {};
  if (save.debuts && typeof save.debuts === 'object')
    for (const [id, stage] of Object.entries(save.debuts)) {
      const to = stage === -1 ? -1 : remap(stage);
      if (to !== null) debuts[id] = to;
    }
  const order = Array.isArray(save.rescueOrder) ? save.rescueOrder : null;
  const rescueOrder =
    extended && order?.length === EXTENDED_SLOT_FROM_OLD.length
      ? EXTENDED_SLOT_FROM_OLD.map((old) => order[old])
      : save.rescueOrder;
  return {
    ...blob,
    save: {
      ...save,
      clearedStages: [...cleared].sort((a, b) => a - b),
      highestUnlockedStage: remap(save.highestUnlockedStage) ?? 0,
      bestScores: scores,
      tonicsTaken: tonics,
      ...(save.debuts && typeof save.debuts === 'object' ? { debuts } : {}),
      rescueOrder,
    },
  };
}

/** Adds a run's per-friend numbers to the lifetime stats: counts sum, best scores keep the highest. */
export function addStats(save: SaveData, run: HeroBook): SaveData {
  if (!Object.keys(run).length) return save;
  return { ...save, stats: mergeStatBooks(save.stats, run, STAT_BESTS) };
}

/** Party Mode plays with every friend and stage unlocked without touching the real progress. */
export function playableCharacters(save: SaveData): CharacterId[] {
  const roster = charactersFor(save.rosterMode);
  return save.unlockAllPartyMode ? [...roster] : roster.filter((id) => save.unlockedCharacters.includes(id));
}

/**
 * The friend who fell in the last campaign run and must sit this one out, or null when nobody is resting (or
 * they're the only friend free to play).
 */
export function restingCharacter(save: SaveData): CharacterId | null {
  const open = playableCharacters(save);
  return save.resting && open.length > 1 && open.includes(save.resting) ? save.resting : null;
}

/**
 * The friend a run starts with: the selected one, unless they're resting (campaign only); then the first free
 * friend in the character-select order.
 */
export function runCharacter(save: SaveData, campaign = true): CharacterId {
  const open = playableCharacters(save);
  const resting = campaign ? restingCharacter(save) : null;
  const free = open.filter((id) => id !== resting);
  if (free.includes(save.selectedCharacter)) return save.selectedCharacter;
  return rosterOrder(save).find((id) => free.includes(id)) ?? open[0];
}

/** The character-select grid: playable friends, then locked ones, each alphabetical. */
export function rosterOrder(save: SaveData): CharacterId[] {
  const open = playableCharacters(save);
  return sharedRosterOrder(
    charactersFor(save.rosterMode),
    (id) => CHARACTERS[id].name,
    (id) => open.includes(id),
  );
}

export function isStageUnlocked(save: SaveData, stage: number): boolean {
  return isStage(stage) && (save.unlockAllPartyMode || stage <= save.highestUnlockedStage);
}

export type ClearOutcome = {
  save: SaveData;
  /** A Classic Megamix's first clear gifted the friend who cleared it a Biotônico level. */
  gift: boolean;
  /** The friend whose cage was smashed (none for the tower or a Classic Megamix), and whether they joined just now. */
  rescued: CharacterId | null;
  newlyUnlocked: boolean;
  newBest: boolean;
  /** The last stage was cleared for the first time. */
  gameComplete: boolean;
};

/**
 * Records a cleared stage. Replays still celebrate (and can raise the best score) but never duplicate a
 * friend in `unlockedCharacters` (spec §11.5).
 */
export function applyStageClear(
  save: SaveData,
  stage: number,
  score: number,
  /** The friend who cleared it (a Megamix's Biotônico gift goes to them). */
  hero?: CharacterId,
): ClearOutcome {
  const rescued = stageRescue(save, stage);
  const newlyUnlocked = !!rescued && !save.unlockedCharacters.includes(rescued);
  const prevBest = save.bestScores[stage] ?? 0;
  const firstClear = !save.clearedStages.includes(stage);
  const clearedStages = firstClear
    ? [...save.clearedStages, stage].sort((a, b) => a - b)
    : save.clearedStages;
  // The next stage opens; stages already cleared past it (a migrated save's credited Megamix) open the one after.
  let highest = Math.max(save.highestUnlockedStage, Math.min(FINAL_STAGE, stage + 1));
  while (highest < FINAL_STAGE && clearedStages.includes(highest)) highest += 1;
  const gift =
    !!hero &&
    firstClear &&
    !rescued &&
    STAGES[stage]?.finale === 'horde' &&
    !save.unlockAllPartyMode &&
    tonicLevel(save, hero) < TONIC_MAX;
  const next: SaveData = {
    ...save,
    unlockedCharacters: newlyUnlocked
      ? ALL_CHARACTER_IDS.filter((id) => id === rescued || save.unlockedCharacters.includes(id))
      : save.unlockedCharacters,
    clearedStages,
    highestUnlockedStage: highest,
    bestScores: score > prevBest ? { ...save.bestScores, [stage]: score } : save.bestScores,
    tonicsTaken: gift && hero ? [...save.tonicsTaken, giftKey(hero, stage)] : save.tonicsTaken,
  };
  return {
    save: next,
    gift,
    rescued,
    newlyUnlocked,
    newBest: score > prevBest,
    gameComplete: firstClear && stage === FINAL_STAGE,
  };
}

// --- Biotônico Fontoura ---------------------------------------------------------------------------------

const tonicKey = (id: CharacterId, stage: number) => `${id}:${stage}`;

/** A Megamix's gifted level, kept beside the stage's own bottle (`+` sets them apart). */
const giftKey = (id: CharacterId, stage: number) => `${id}:${stage}+`;

/** Valid, unique `<friend>:<stage>` keys, at most `TONIC_MAX` per friend. */
function sanitizeTonics(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const kept: string[] = [];
  for (const key of raw) {
    if (typeof key !== 'string' || kept.includes(key)) continue;
    const [id, raw = ''] = key.split(':');
    const stage = raw.endsWith('+') ? raw.slice(0, -1) : raw;
    if (!isCharacter(id) || !isStage(Number(stage)) || stage !== String(Number(stage))) continue;
    if (bottlesKept(kept, id) < TONIC_MAX) kept.push(key);
  }
  return kept;
}

const bottlesKept = (tonicsTaken: string[], id: CharacterId) =>
  tonicsTaken.filter((key) => key.startsWith(`${id}:`)).length;

/**
 * Keeps valid progress. A save from before this was tracked counts each friend's lifetime kills as campaign
 * kills (older totals mixed in Trophy Room hordes, close enough), with no ambush toward the next bottle.
 */
function sanitizeTonicProgress(raw: unknown, stats: HeroBook): SaveData['tonicProgress'] {
  const progress: SaveData['tonicProgress'] = {};
  if (raw && typeof raw === 'object') {
    for (const [id, value] of Object.entries(raw)) {
      if (!isCharacter(id) || !value || typeof value !== 'object') continue;
      const v = value as Partial<Record<keyof TonicProgress, unknown>>;
      const campaignKills = count(v.campaignKills);
      progress[id] = {
        campaignKills,
        kills: Math.max(campaignKills, count(v.kills)),
        due: Math.min(TONIC_CHECKPOINTS, count(v.due)),
      };
    }
    return progress;
  }
  for (const [id, values] of Object.entries(stats)) {
    const kills = Math.floor(values?.kills ?? 0);
    progress[id as CharacterId] = { campaignKills: kills, kills, due: 0 };
  }
  return progress;
}

const noProgress: TonicProgress = { campaignKills: 0, kills: 0, due: 0 };

/** A friend's progress toward their next Biotônico. */
export function tonicProgress(save: Pick<SaveData, 'tonicProgress'>, id: CharacterId): TonicProgress {
  return save.tonicProgress[id] ?? noProgress;
}

/**
 * Free bottles a friend has earned by smashing mutants: the first for `TONIC_GIFT_KILLS[0]` campaign kills,
 * the second for `TONIC_GIFT_KILLS[1]` kills counting Trophy Room hordes too.
 */
export function tonicGifts(save: Pick<SaveData, 'tonicProgress'>, id: CharacterId): number {
  const { campaignKills, kills } = tonicProgress(save, id);
  return (campaignKills >= TONIC_GIFT_KILLS[0] ? 1 : 0) + (kills >= TONIC_GIFT_KILLS[1] ? 1 : 0);
}

/** A friend's Biotônico level (0..TONIC_MAX): bottles kept plus bottles gifted. */
export function tonicLevel(save: Pick<SaveData, 'tonicsTaken' | 'tonicProgress'>, id: CharacterId): number {
  return Math.min(TONIC_MAX, bottlesKept(save.tonicsTaken, id) + tonicGifts(save, id));
}

/** Adds a run's kills toward `id`'s free bottles (`campaign`: not a Trophy Room horde). Party Mode doesn't count. */
export function addTonicKills(save: SaveData, id: CharacterId, kills: number, campaign: boolean): SaveData {
  if (save.unlockAllPartyMode || kills <= 0) return save;
  const before = tonicProgress(save, id);
  const next = {
    ...before,
    campaignKills: before.campaignKills + (campaign ? kills : 0),
    kills: before.kills + kills,
  };
  return { ...save, tonicProgress: { ...save.tonicProgress, [id]: next } };
}

/** Stores the ambushes `id` has won since their last bottle dropped (0 right after one drops). */
export function setTonicDue(save: SaveData, id: CharacterId, due: number): SaveData {
  if (save.unlockAllPartyMode) return save;
  const value = Math.max(0, Math.min(TONIC_CHECKPOINTS, Math.floor(due)));
  return {
    ...save,
    tonicProgress: { ...save.tonicProgress, [id]: { ...tonicProgress(save, id), due: value } },
  };
}

/**
 * A stage may drop each friend one bottle until they're maxed out, except the stage they debuted on (a friend's
 * very first run, debut not yet recorded, never has one). The engine drops it once they've won enough ambushes
 * (`TONIC_CHECKPOINTS`). Party Mode never offers one (it doesn't touch the real progress), but a friend's earned
 * boost still applies there.
 */
export function tonicBottle(save: SaveData, id: CharacterId, stage: number): boolean {
  const debut = save.debuts[id];
  return (
    !save.unlockAllPartyMode &&
    debut !== undefined &&
    debut !== stage &&
    tonicLevel(save, id) < TONIC_MAX &&
    !save.tonicsTaken.includes(tonicKey(id, stage))
  );
}

/** Records a drunk bottle (idempotent; ignored once the stage's bottle is gone for that friend). */
export function drinkTonic(save: SaveData, id: CharacterId, stage: number): SaveData {
  if (!isStage(stage) || !tonicBottle(save, id, stage)) return save;
  return { ...save, tonicsTaken: [...save.tonicsTaken, tonicKey(id, stage)] };
}

// --- Trophy Room ----------------------------------------------------------------------------------------

export type Foe = EnemyKind | BossId;

/** Trophy Room groups: normal (swarmers and standard), then elite, then tall. */
const trophyGroup = (kind: EnemyKind): number =>
  ENEMIES[kind].traits.includes('tall') ? 2 : ENEMIES[kind].tier === 'elite' ? 1 : 0;

/**
 * Every mutant trophy (with the Queijinho puff and the Boiteco's Micadeira), easiest first: normal, elite,
 * then tall, each by points and then attack; ties keep the order you meet them in.
 */
export const TROPHY_MUTANTS: readonly EnemyKind[] = [
  ...REGULAR_ENEMIES,
  'queijinho' as const,
  'micadeira' as const,
]
  .map((kind, met) => ({ kind, met }))
  .sort(
    (a, b) =>
      trophyGroup(a.kind) - trophyGroup(b.kind) ||
      ENEMIES[a.kind].score - ENEMIES[b.kind].score ||
      ENEMIES[a.kind].attack - ENEMIES[b.kind].attack ||
      a.met - b.met,
  )
  .map(({ kind }) => kind);
export const TROPHY_BOSSES: readonly BossId[] = Object.keys(BOSSES) as BossId[];

const isFoe = (value: string): value is Foe => value in ENEMIES || value in BOSSES;

/**
 * Valid positive counts. A save from before kills were counted gets one of everything its cleared stages
 * threw at it, so the Trophy Room isn't empty for veterans.
 */
/** Trophy keys from older builds. */
const RENAMED_FOES: Record<string, Foe> = {
  boteco_tatu: 'boi_boteco',
  kombi_tamandua: 'kombi_gamba',
  rei_sabugo: 'barata_bueiro',
  estalactite_jacare: 'lampiao_aranha',
  mae_samambacuri: 'picaserra',
  caldeirao_onca: 'urubu_churrasqueira',
  liquidificador: 'siridificador',
  pica_pau_motosserra: 'picaserra',
};

function sanitizeKills(raw: unknown, cleared: readonly number[]): SaveData['kills'] {
  const kills: SaveData['kills'] = {};
  if (raw && typeof raw === 'object') {
    for (const [rawKey, value] of Object.entries(raw)) {
      const key = RENAMED_FOES[rawKey] ?? rawKey;
      if (isFoe(key) && typeof value === 'number' && Number.isFinite(value) && value >= 1)
        kills[key] = (kills[key] ?? 0) + Math.floor(value);
    }
    return kills;
  }
  for (const stage of cleared) for (const foe of stageRoster(STAGES[stage])) kills[foe] = 1;
  // Every Capiqueijo splits into Queijinhos; the Boiteco always calls in Micadeiras.
  if (kills.capiqueijo) kills.queijinho = 1;
  if (kills.boi_boteco) kills.micadeira = 1;
  return kills;
}

/** Adds a run's kills to the save. */
export function addKills(save: SaveData, counts: Partial<Record<Foe, number>>): SaveData {
  const entries = Object.entries(counts).filter(([key, n]) => isFoe(key) && (n ?? 0) > 0);
  if (!entries.length) return save;
  const kills = { ...save.kills };
  for (const [key, n] of entries) kills[key as Foe] = (kills[key as Foe] ?? 0) + (n ?? 0);
  return { ...save, kills };
}

/** Beaten at least once, or Party Mode is on: shown in the Trophy Room and pickable for a horde. */
export function trophyKnown(save: SaveData, foe: Foe): boolean {
  return save.unlockAllPartyMode || (save.kills[foe] ?? 0) > 0;
}

/** Known mutants: the ones a horde can be made of. */
export function hordeChoices(save: SaveData): EnemyKind[] {
  return TROPHY_MUTANTS.filter((kind) => trophyKnown(save, kind));
}

/** Known mini-bosses: a horde can end on them (Yvolanda stays in her tower). */
export function hordeBossChoices(save: SaveData): HordeBossId[] {
  return TROPHY_BOSSES.filter((id): id is HordeBossId => id !== 'yvolanda' && trophyKnown(save, id));
}
