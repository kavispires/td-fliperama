import { hasTrait } from './enemies';
import type {
  BossId,
  CharacterId,
  EnemyKind,
  HordeBossId,
  Segment,
  StageFinale,
  StageId,
  StageSpec,
  SwarmerSet,
  WaveEntry,
} from './types';

type StageSeed = {
  id: StageId;
  swarmers: SwarmerSet;
  /** Revealed leg by leg: leg 1 brings `reveal[0]`, leg 2 adds `reveal[1]`, leg 3 adds the rest. */
  reveal: readonly (readonly EnemyKind[])[];
  /** The mid/heavy regulars (spec §5 trims them so a stage stays at 6–7 kinds). */
  core: readonly EnemyKind[];
  /** The stage's tall mutant(s), joining in leg 3 and the climax. */
  tall: readonly EnemyKind[];
  finale: StageFinale;
  bossId: BossId | null;
  rescues: CharacterId | null;
};

const ODD: readonly EnemyKind[] = ['piacava', 'chineloquero', 'benjasapo'];
const EVEN: readonly EnemyKind[] = ['quatirodo', 'beijapeteca', 'pregafanhoto'];

/** The cheap swarmers a stage fills its waves with: odd stages, even stages, or both (Megamix, the tower). */
export function swarmersOf(set: SwarmerSet): readonly EnemyKind[] {
  return set === 'odd' ? ODD : set === 'even' ? EVEN : [...ODD, ...EVEN];
}

/**
 * Spec §5: stage order, the exclusives each reveals, its tall mutant, its boss (or Megamix final horde) and
 * the friend in the cage on the built-in order (the 8 boss stages).
 */
const SEEDS: readonly StageSeed[] = [
  {
    id: 'street',
    swarmers: 'odd',
    reveal: [['motomelo'], ['pomborelhao']],
    core: ['tatubotijao'],
    tall: [],
    finale: 'boss',
    bossId: 'boi_boteco',
    rescues: 'maris',
  },
  {
    id: 'store',
    swarmers: 'even',
    reveal: [['ventilobo'], ['raquetilongo']],
    core: ['capiqueijo'],
    tall: ['emasemaforo'],
    finale: 'boss',
    bossId: 'mega_carrinhao',
    rescues: 'didigo',
  },
  {
    id: 'parking',
    swarmers: 'odd',
    reveal: [['pneuanta'], ['conelango']],
    core: ['jabutifiltro'],
    tall: ['emasemaforo'],
    finale: 'boss',
    bossId: 'kombi_gamba',
    rescues: 'bia',
  },
  {
    id: 'feira',
    swarmers: 'mixed',
    reveal: [
      ['motomelo', 'pomborelhao'],
      ['ventilobo', 'raquetilongo'],
      ['pneuanta', 'conelango'],
    ],
    core: [],
    tall: ['emasemaforo'],
    finale: 'horde',
    bossId: null,
    rescues: null,
  },
  {
    id: 'sewer',
    swarmers: 'even',
    reveal: [['desentupiranha'], ['ratoeirao']],
    core: ['capiqueijo'],
    tall: ['tuiuiucano'],
    finale: 'boss',
    bossId: 'barata_bueiro',
    rescues: 'mariana',
  },
  {
    id: 'cave',
    swarmers: 'odd',
    reveal: [['cervejego'], ['ouricoametista']],
    core: ['tatubotijao'],
    tall: ['tuiuiucano'],
    finale: 'boss',
    bossId: 'lampiao_aranha',
    rescues: 'marcelo',
  },
  {
    id: 'wood',
    swarmers: 'even',
    reveal: [['samambacuri'], ['ararapipa']],
    core: ['tucachuveiro'],
    tall: ['torremacaco'],
    finale: 'boss',
    bossId: 'picaserra',
    rescues: 'drica',
  },
  {
    id: 'metro',
    swarmers: 'mixed',
    reveal: [
      ['desentupiranha', 'ratoeirao'],
      ['cervejego', 'ouricoametista'],
      ['samambacuri', 'ararapipa'],
    ],
    core: [],
    tall: ['tuiuiucano'],
    finale: 'horde',
    bossId: null,
    rescues: null,
  },
  {
    id: 'junkyard',
    swarmers: 'odd',
    reveal: [['fogaoonca'], ['escorpiaoalicate']],
    core: ['jabutifiltro'],
    tall: ['torremacaco'],
    finale: 'boss',
    bossId: 'urubu_churrasqueira',
    rescues: 'astephanie',
  },
  {
    id: 'factory',
    swarmers: 'even',
    reveal: [['jacarecaixa'], ['tintajura']],
    core: ['tatubotijao'],
    tall: ['torremacaco'],
    finale: 'boss',
    bossId: 'siridificador',
    rescues: 'kavis',
  },
  {
    id: 'obra',
    swarmers: 'mixed',
    reveal: [
      ['samambacuri', 'ararapipa'],
      ['fogaoonca', 'escorpiaoalicate'],
      ['jacarecaixa', 'tintajura'],
    ],
    core: [],
    tall: ['torremacaco'],
    finale: 'horde',
    bossId: null,
    rescues: null,
  },
  {
    id: 'tower',
    swarmers: 'mixed',
    reveal: [['antenagaviao'], ['corujatv']],
    core: ['tucachuveiro', 'capiqueijo'],
    tall: ['emasemaforo', 'tuiuiucano', 'torremacaco'],
    finale: 'boss',
    bossId: 'yvolanda',
    rescues: null,
  },
];

/** The kinds revealed by leg `leg` (0..2): the first two reveal groups, then the rest plus the tall mutants. */
function revealed(seed: StageSeed, leg: number): EnemyKind[] {
  const groups = seed.reveal.slice(0, leg >= 2 ? seed.reveal.length : leg + 1).flat();
  return leg >= 2 ? [...groups, ...seed.tall] : groups;
}

/**
 * What leg `leg` headlines: its reveal group, or on leg 3 the rest plus the tall mutants (a stage with
 * nothing new left headlines all its exclusives again).
 */
function fresh(seed: StageSeed, leg: number): EnemyKind[] {
  if (leg < 2) return [...seed.reveal[leg]];
  const late = [...seed.reveal.slice(2).flat(), ...seed.tall];
  return late.length ? late : seed.reveal.flat();
}

function waves(
  seed: StageSeed,
  leg: number,
  d: number,
  count: number,
  size: number,
  climax: boolean,
): WaveEntry[][] {
  const swarm = swarmersOf(seed.swarmers);
  const stars = fresh(seed, leg);
  const extras = [...seed.core, ...revealed(seed, Math.max(0, leg - 1)).filter((k) => !stars.includes(k))];
  return Array.from({ length: count }, (_, i) => {
    const wave: WaveEntry[] = [{ kind: swarm[0], count: Math.max(2, size - 3) }];
    if (extras.length) wave.push({ kind: extras[i % extras.length], count: 1 + (climax && i % 2 ? 1 : 0) });
    if (i % 2 === 0 || climax)
      wave.push({
        kind: stars[i % stars.length],
        count: climax && d > 0.5 && !hasTrait(stars[i % stars.length], 'tall') ? 2 : 1,
      });
    if (i % 2 === 1) wave.push({ kind: swarm[1 + ((i >> 1) % (swarm.length - 1))], count: 2 });
    return wave;
  });
}

/**
 * A Megamix's Extra-Hard Final Horde (spec §5): six escalating waves from both sides, mixing every
 * exclusive of the act, both swarmer sets and the act's tall mutant.
 */
function finalHorde(seed: StageSeed, d: number): WaveEntry[][] {
  const swarm = swarmersOf(seed.swarmers);
  const mix = seed.reveal.flat();
  return Array.from({ length: FINAL_HORDE_WAVES }, (_, i) => {
    const size = 6 + i + Math.round(2 * d);
    const wave: WaveEntry[] = [
      { kind: swarm[i % swarm.length], count: Math.max(3, size - 4) },
      { kind: swarm[(i + 3) % swarm.length], count: 2 },
      { kind: mix[(i * 2) % mix.length], count: 1 + (i >= 3 ? 1 : 0) },
      { kind: mix[(i * 2 + 1) % mix.length], count: 1 },
    ];
    if (i >= 2) wave.push({ kind: mix[(i * 2 + 2) % mix.length], count: 1 });
    if (i % 2 === 1) for (const kind of seed.tall) wave.push({ kind, count: 1 });
    return wave;
  });
}

/** Waves in a Megamix's final horde; its supply crate lands as the wave after `FINAL_HORDE_CRATE` begins. */
export const FINAL_HORDE_WAVES = 6;
export const FINAL_HORDE_CRATE = 3;

/**
 * The stage blueprint (spec §5): three legs of a push then an ambush lock (the last one the climax), then
 * the boss or, on a Megamix, the final horde. Each leg reveals more of the stage's mutants. Difficulty `d`
 * (0 → 1 over the campaign) tightens spawn rates and grows the waves.
 */
function segments(seed: StageSeed, index: number, last: number): Segment[] {
  const d = index / last;
  const swarm = swarmersOf(seed.swarmers);
  // The lead swarmer weighs double, like the old piaçava popcorn.
  const base = [swarm[0], ...swarm, ...seed.core];
  const leg = (n: number) => [...base, ...revealed(seed, n), ...fresh(seed, n)];
  const end: Segment =
    seed.finale === 'horde' || !seed.bossId
      ? { kind: 'lock', tag: 3, waves: finalHorde(seed, d), crate: false, crateAfter: FINAL_HORDE_CRATE }
      : { kind: 'boss', bossId: seed.bossId };
  return [
    {
      kind: 'push',
      length: 1400,
      every: 2.1 - d * 0.5,
      cap: 8 + Math.round(4 * d),
      pool: leg(0),
      groupSize: [2, 3 + Math.round(d)],
      crateAt: null,
    },
    {
      kind: 'lock',
      tag: 1,
      waves: waves(seed, 0, d, 3 + Math.round(d), 5 + Math.round(2 * d), false),
      crate: true,
    },
    {
      kind: 'push',
      length: 1500,
      every: 1.95 - d * 0.5,
      cap: 9 + Math.round(4 * d),
      pool: leg(1),
      groupSize: [2, 3 + Math.round(d)],
      crateAt: null,
    },
    {
      kind: 'lock',
      tag: 1,
      waves: waves(seed, 1, d, 3 + Math.round(d), 6 + Math.round(2 * d), false),
      crate: true,
    },
    {
      kind: 'push',
      length: 1600,
      every: 1.8 - d * 0.45,
      cap: 10 + Math.round(5 * d),
      pool: leg(2),
      groupSize: [2, 4 + Math.round(d)],
      crateAt: 0.45,
    },
    {
      kind: 'lock',
      tag: 2,
      waves: waves(seed, 2, d, 4 + Math.round(d), 6 + Math.round(3 * d), true),
      crate: true,
    },
    end,
  ];
}

export const STAGES: readonly StageSpec[] = SEEDS.map(({ reveal, ...seed }, index) => ({
  index,
  ...seed,
  exclusives: [...new Set(reveal.flat())],
  segments: segments({ reveal, ...seed }, index, SEEDS.length - 1),
}));

export const STAGE_COUNT = STAGES.length;
export const FINAL_STAGE = STAGE_COUNT - 1;

/** `horde`: a Megamix's final horde. `at` runs 0..1 along the stage. */
export type StageMarker = { kind: 'lock' | 'boss' | 'horde'; at: number };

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
    else
      markers.push({ kind: seg.kind === 'lock' && seg.tag === 3 ? 'horde' : seg.kind, at: walked / total });
  }
  return markers;
}

/** Every mutant and the boss a stage throws at you (Trophy Room credit for clears made before kills were counted). */
export function stageRoster(stage: StageSpec): (EnemyKind | BossId)[] {
  return [
    ...new Set<EnemyKind | BossId>([
      ...swarmersOf(stage.swarmers),
      ...stage.core,
      ...stage.exclusives,
      ...stage.tall,
      ...(stage.bossId ? [stage.bossId] : []),
    ]),
  ];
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
    finale: 'boss',
    horde: true,
    segments: [...mutants, ...rush],
  };
}
