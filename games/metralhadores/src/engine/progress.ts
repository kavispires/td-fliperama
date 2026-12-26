/** Save-data rules (spec §2, §11.5): unlocks, stage progress and best scores. Pure, so tests cover it. */

import { BOSSES } from './bosses';
import { byName, CHARACTER_IDS, STARTER } from './characters';
import { TONIC_MAX } from './constants';
import { ENEMIES, REGULAR_ENEMIES } from './enemies';
import { shuffle } from './prng';
import { FINAL_STAGE, STAGES, stageRoster } from './stages';
import type { BossId, CharacterId, EnemyKind, HeroStats, HordeBossId, SaveData } from './types';

/** The stages' built-in cage order (Stages 1–8). */
const DEFAULT_ORDER = STAGES.flatMap((stage) => (stage.rescues ? [stage.rescues] : []));

/** The built-in order with `starter` swapped out for Flaviane (older saves had no shuffled order). */
export function defaultRescueOrder(starter: CharacterId): CharacterId[] {
  return DEFAULT_ORDER.map((id) => (id === starter ? STARTER : id));
}

/** "Who are you?": `who` starts free and alone; the other eight are shuffled into the stages' cages. */
export function newSave(who: CharacterId, seed: number): SaveData {
  const holder = { rngState: seed | 0 };
  return {
    ...emptySave(),
    who,
    rescueOrder: shuffle(
      holder,
      CHARACTER_IDS.filter((id) => id !== who),
    ),
    unlockedCharacters: [who],
    selectedCharacter: who,
  };
}

/** The friend caged at the end of `stage` on this save, or null for the tower. */
export function stageRescue(save: SaveData, stage: number): CharacterId | null {
  return STAGES[stage]?.rescues ? (save.rescueOrder[stage] ?? null) : null;
}

/** The stage (1-based) whose cage holds `id` on this save, or 0 for the starter. */
export function rescueStageOf(save: SaveData, id: CharacterId): number {
  return save.rescueOrder.indexOf(id) + 1;
}

export function emptySave(): SaveData {
  return {
    who: null,
    rescueOrder: defaultRescueOrder(STARTER),
    unlockedCharacters: [STARTER],
    selectedCharacter: STARTER,
    highestUnlockedStage: 0,
    clearedStages: [],
    bestScores: {},
    exaggeratedGoo: true,
    unlockAllPartyMode: false,
    storySeen: [],
    tonicsTaken: [],
    kills: {},
    heroStats: {},
  };
}

const isCharacter = (value: unknown): value is CharacterId =>
  typeof value === 'string' && (CHARACTER_IDS as readonly string[]).includes(value);

const isStage = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= FINAL_STAGE;

/** Repairs an older, partial or hand-edited save (every field gets a safe default). */
export function sanitizeSave(raw: unknown): SaveData {
  const base = emptySave();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<Record<keyof SaveData, unknown>>;
  const who = isCharacter(data.who) ? data.who : null;
  const starter = who ?? STARTER;
  const others = CHARACTER_IDS.filter((id) => id !== starter);
  const order = Array.isArray(data.rescueOrder) ? data.rescueOrder : [];
  const rescueOrder =
    order.length === others.length && others.every((id) => order.includes(id))
      ? (order as CharacterId[])
      : defaultRescueOrder(starter);
  const cleared = Array.isArray(data.clearedStages)
    ? [...new Set(data.clearedStages.filter(isStage))].sort()
    : [];
  // Friends are unlocked by their own cage: the starter plus whoever the cleared stages freed.
  const unlockedCharacters = CHARACTER_IDS.filter(
    (id) => id === starter || cleared.some((stage) => rescueOrder[stage] === id),
  );
  const scores: Record<number, number> = {};
  if (data.bestScores && typeof data.bestScores === 'object') {
    for (const [key, value] of Object.entries(data.bestScores)) {
      const stage = Number(key);
      if (isStage(stage) && typeof value === 'number' && Number.isFinite(value) && value > 0)
        scores[stage] = Math.round(value);
    }
  }
  const selected = isCharacter(data.selectedCharacter) ? data.selectedCharacter : starter;
  return {
    who,
    rescueOrder,
    unlockedCharacters,
    selectedCharacter: unlockedCharacters.includes(selected) ? selected : starter,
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
    heroStats: sanitizeHeroStats(data.heroStats),
  };
}

const count = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

function sanitizeHeroStats(raw: unknown): SaveData['heroStats'] {
  const stats: SaveData['heroStats'] = {};
  if (!raw || typeof raw !== 'object') return stats;
  for (const [id, value] of Object.entries(raw)) {
    if (!isCharacter(id) || !value || typeof value !== 'object') continue;
    const { kills, damageTaken } = value as Partial<Record<keyof HeroStats, unknown>>;
    stats[id] = { kills: count(kills), damageTaken: count(damageTaken) };
  }
  return stats;
}

/** Adds a run's kills and hearts lost to `id`'s lifetime totals. */
export function addHeroStats(save: SaveData, id: CharacterId, run: HeroStats): SaveData {
  if (run.kills <= 0 && run.damageTaken <= 0) return save;
  const before = save.heroStats[id] ?? { kills: 0, damageTaken: 0 };
  return {
    ...save,
    heroStats: {
      ...save.heroStats,
      [id]: { kills: before.kills + run.kills, damageTaken: before.damageTaken + run.damageTaken },
    },
  };
}

/** Party Mode plays with every friend and stage unlocked without touching the real progress. */
export function playableCharacters(save: SaveData): CharacterId[] {
  return save.unlockAllPartyMode
    ? [...CHARACTER_IDS]
    : CHARACTER_IDS.filter((id) => save.unlockedCharacters.includes(id));
}

/** The character-select grid: playable friends by name, then locked ones in the order their cages come. */
export function rosterOrder(save: SaveData): CharacterId[] {
  const open = playableCharacters(save);
  const locked = CHARACTER_IDS.filter((id) => !open.includes(id));
  return [
    ...[...open].sort(byName),
    ...locked.sort((a, b) => rescueStageOf(save, a) - rescueStageOf(save, b)),
  ];
}

export function isStageUnlocked(save: SaveData, stage: number): boolean {
  return isStage(stage) && (save.unlockAllPartyMode || stage <= save.highestUnlockedStage);
}

export type ClearOutcome = {
  save: SaveData;
  /** The friend whose cage was smashed, and whether they joined just now. */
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
export function applyStageClear(save: SaveData, stage: number, score: number): ClearOutcome {
  const rescued = stageRescue(save, stage);
  const newlyUnlocked = !!rescued && !save.unlockedCharacters.includes(rescued);
  const prevBest = save.bestScores[stage] ?? 0;
  const firstClear = !save.clearedStages.includes(stage);
  const next: SaveData = {
    ...save,
    unlockedCharacters:
      newlyUnlocked && rescued
        ? CHARACTER_IDS.filter((id) => id === rescued || save.unlockedCharacters.includes(id))
        : save.unlockedCharacters,
    clearedStages: firstClear ? [...save.clearedStages, stage].sort((a, b) => a - b) : save.clearedStages,
    highestUnlockedStage: Math.max(save.highestUnlockedStage, Math.min(FINAL_STAGE, stage + 1)),
    bestScores: score > prevBest ? { ...save.bestScores, [stage]: score } : save.bestScores,
  };
  return {
    save: next,
    rescued,
    newlyUnlocked,
    newBest: score > prevBest,
    gameComplete: firstClear && stage === FINAL_STAGE,
  };
}

// --- Biotônico Fontoura ---------------------------------------------------------------------------------

const tonicKey = (id: CharacterId, stage: number) => `${id}:${stage}`;

/** Valid, unique `<friend>:<stage>` keys, at most `TONIC_MAX` per friend. */
function sanitizeTonics(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const kept: string[] = [];
  for (const key of raw) {
    if (typeof key !== 'string' || kept.includes(key)) continue;
    const [id, stage] = key.split(':');
    if (!isCharacter(id) || !isStage(Number(stage)) || stage !== String(Number(stage))) continue;
    if (tonicLevel({ tonicsTaken: kept }, id) < TONIC_MAX) kept.push(key);
  }
  return kept;
}

/** How many Biotônico bottles a friend has drunk (their boost level, 0..TONIC_MAX). */
export function tonicLevel(save: Pick<SaveData, 'tonicsTaken'>, id: CharacterId): number {
  return Math.min(TONIC_MAX, save.tonicsTaken.filter((key) => key.startsWith(`${id}:`)).length);
}

/**
 * A stage offers each friend one bottle until they're maxed out. Party Mode never offers one (it doesn't
 * touch the real progress), but a friend's earned boost still applies there.
 */
export function tonicBottle(save: SaveData, id: CharacterId, stage: number): boolean {
  return (
    !save.unlockAllPartyMode &&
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

/**
 * Every trophy, in the order you meet them: the mutants (the Queijinho puff after its Capiqueijo, the
 * Boi-Boteco's Micadeira beside Stage 1's Motomelo), then the bosses.
 */
export const TROPHY_MUTANTS: readonly EnemyKind[] = REGULAR_ENEMIES.flatMap((kind) =>
  kind === 'capiqueijo'
    ? [kind, 'queijinho' as const]
    : kind === 'motomelo'
      ? [kind, 'micadeira' as const]
      : [kind],
);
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
  // Every Capiqueijo splits into Queijinhos; the Boi-Boteco always calls in Micadeiras.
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
