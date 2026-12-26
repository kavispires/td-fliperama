import type {
  BossId,
  CharacterId,
  EnemyKind,
  HordeBossId,
  Segment,
  StageId,
  StageSpec,
  WaveEntry,
} from './types';

type StageSeed = {
  id: StageId;
  exclusive: EnemyKind;
  core: readonly EnemyKind[];
  bossId: BossId;
  rescues: CharacterId | null;
};

/** Spec §7: stage order, the exclusive mutant each introduces, its boss and the friend in the cage. */
const SEEDS: readonly StageSeed[] = [
  {
    id: 'street',
    exclusive: 'motomelo',
    core: ['piacava', 'chineloquero', 'benjasapo', 'tatubotijao'],
    bossId: 'boi_boteco',
    rescues: 'maris',
  },
  {
    id: 'store',
    exclusive: 'ventilobo',
    core: ['piacava', 'chineloquero', 'benjasapo', 'capiqueijo', 'tatubotijao'],
    bossId: 'mega_carrinhao',
    rescues: 'didigo',
  },
  {
    id: 'parking',
    exclusive: 'pneuanta',
    core: ['piacava', 'tucachuveiro', 'benjasapo', 'jabutifiltro', 'tatubotijao'],
    bossId: 'kombi_gamba',
    rescues: 'bia',
  },
  {
    id: 'sewer',
    exclusive: 'desentupiranha',
    core: ['piacava', 'benjasapo', 'capiqueijo', 'jabutifiltro', 'chineloquero'],
    bossId: 'barata_bueiro',
    rescues: 'mariana',
  },
  {
    id: 'cave',
    exclusive: 'cervejego',
    core: ['piacava', 'tatubotijao', 'jabutifiltro', 'tucachuveiro', 'capiqueijo'],
    bossId: 'lampiao_aranha',
    rescues: 'marcelo',
  },
  {
    id: 'wood',
    exclusive: 'samambacuri',
    core: ['piacava', 'chineloquero', 'tucachuveiro', 'capiqueijo', 'benjasapo'],
    bossId: 'picaserra',
    rescues: 'drica',
  },
  {
    id: 'junkyard',
    exclusive: 'fogaoonca',
    core: ['piacava', 'tatubotijao', 'jabutifiltro', 'chineloquero', 'tucachuveiro'],
    bossId: 'urubu_churrasqueira',
    rescues: 'astephanie',
  },
  {
    id: 'factory',
    exclusive: 'jacarecaixa',
    core: [
      'piacava',
      'benjasapo',
      'chineloquero',
      'tucachuveiro',
      'tatubotijao',
      'jabutifiltro',
      'capiqueijo',
    ],
    bossId: 'siridificador',
    rescues: 'kavis',
  },
  {
    id: 'tower',
    exclusive: 'antenagaviao',
    core: [
      'piacava',
      'benjasapo',
      'chineloquero',
      'tucachuveiro',
      'tatubotijao',
      'jabutifiltro',
      'capiqueijo',
    ],
    bossId: 'yvolanda',
    rescues: null,
  },
];

/** Cheap swarmers that fill every wave; the rest of the core pool and the exclusive add spice. */
const POPCORN: readonly EnemyKind[] = ['piacava', 'piacava', 'chineloquero'];

function waves(seed: StageSeed, d: number, count: number, size: number, climax: boolean): WaveEntry[][] {
  const extras = seed.core.filter((k) => k !== 'piacava');
  return Array.from({ length: count }, (_, i) => {
    const wave: WaveEntry[] = [{ kind: 'piacava', count: Math.max(2, size - 3) }];
    wave.push({ kind: extras[i % extras.length], count: 1 + (climax && i % 2 ? 1 : 0) });
    if (i % 2 === 0 || climax) wave.push({ kind: seed.exclusive, count: climax && d > 0.5 ? 2 : 1 });
    if (seed.core.includes('chineloquero') && i % 2 === 1) wave.push({ kind: 'chineloquero', count: 2 });
    return wave;
  });
}

/**
 * The stage blueprint (spec §7): three legs of a push then an ambush lock (the last one the climax),
 * then the boss. Difficulty `d` (0 → 1 over the campaign) tightens spawn rates and grows the waves.
 */
function segments(seed: StageSeed, index: number): Segment[] {
  const d = index / 8;
  const pool = [...POPCORN, ...seed.core];
  return [
    {
      kind: 'push',
      length: 1400,
      every: 2.1 - d * 0.5,
      cap: 8 + Math.round(4 * d),
      pool: [...pool, seed.exclusive],
      groupSize: [2, 3 + Math.round(d)],
      crateAt: null,
    },
    {
      kind: 'lock',
      tag: 1,
      waves: waves(seed, d, 3 + Math.round(d), 5 + Math.round(2 * d), false),
      crate: true,
    },
    {
      kind: 'push',
      length: 1500,
      every: 1.95 - d * 0.5,
      cap: 9 + Math.round(4 * d),
      pool: [...pool, ...seed.core, seed.exclusive],
      groupSize: [2, 3 + Math.round(d)],
      crateAt: null,
    },
    {
      kind: 'lock',
      tag: 1,
      waves: waves(seed, d, 3 + Math.round(d), 6 + Math.round(2 * d), false),
      crate: true,
    },
    {
      kind: 'push',
      length: 1600,
      every: 1.8 - d * 0.45,
      cap: 10 + Math.round(5 * d),
      pool: [...pool, ...seed.core, seed.exclusive, seed.exclusive],
      groupSize: [2, 4 + Math.round(d)],
      crateAt: 0.45,
    },
    {
      kind: 'lock',
      tag: 2,
      waves: waves(seed, d, 4 + Math.round(d), 6 + Math.round(3 * d), true),
      crate: true,
    },
    { kind: 'boss', bossId: seed.bossId },
  ];
}

export const STAGES: readonly StageSpec[] = SEEDS.map((seed, index) => ({
  index,
  ...seed,
  segments: segments(seed, index),
}));

export const STAGE_COUNT = STAGES.length;
export const FINAL_STAGE = STAGE_COUNT - 1;

export type StageMarker = { kind: 'lock' | 'boss' /** 0..1 along the stage. */; at: number };

/** Walking distance of a stage: the sum of its push segments (locks and the boss happen in place). */
export function stageDistance(stage: StageSpec): number {
  let total = 0;
  for (const seg of stage.segments) if (seg.kind === 'push') total += seg.length;
  return total;
}

/** Where each ambush lock and the boss sit on the progress tracker. */
export function stageMarkers(stage: StageSpec): StageMarker[] {
  const total = stageDistance(stage) || 1;
  const markers: StageMarker[] = [];
  let walked = 0;
  for (const seg of stage.segments) {
    if (seg.kind === 'push') walked += seg.length;
    else markers.push({ kind: seg.kind, at: walked / total });
  }
  return markers;
}

/** Every mutant and the boss a stage throws at you (Trophy Room credit for clears made before kills were counted). */
export function stageRoster(stage: StageSpec): (EnemyKind | BossId)[] {
  return [...new Set<EnemyKind | BossId>([...POPCORN, ...stage.core, stage.exclusive, stage.bossId])];
}

/**
 * A quick Trophy Room stage on `backdrop`'s scenery: when mutants are picked, two short pushes and two
 * ambush locks of only `kinds` (denser than the campaign); then each picked mini-boss in turn. No cage.
 */
export function hordeStage(
  backdrop: number,
  kinds: readonly EnemyKind[],
  bosses: readonly HordeBossId[] = [],
): StageSpec {
  const base = STAGES[Math.max(0, Math.min(FINAL_STAGE, backdrop))];
  const pool: EnemyKind[] = kinds.length || bosses.length ? [...kinds] : ['piacava'];
  const wave = (count: number, size: number): WaveEntry[][] =>
    Array.from({ length: count }, (_, i) =>
      pool.map((kind, j) => ({ kind, count: Math.max(1, Math.round(size / pool.length) + ((i + j) % 2)) })),
    );
  const mutants: Segment[] = pool.length
    ? [
        { kind: 'push', length: 1100, every: 1.1, cap: 14, pool, groupSize: [3, 5], crateAt: 0.5 },
        { kind: 'lock', tag: 1, waves: wave(3, 7), crate: true },
        { kind: 'push', length: 1100, every: 0.9, cap: 18, pool, groupSize: [3, 6], crateAt: null },
        { kind: 'lock', tag: 2, waves: wave(4, 9), crate: true },
      ]
    : [];
  const rush: Segment[] = bosses.map((bossId) => ({ kind: 'boss', bossId }));
  return {
    ...base,
    rescues: null,
    horde: true,
    segments: [...mutants, ...rush],
  };
}
