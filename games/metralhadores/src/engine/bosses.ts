import type { BossId, BossMoveId, BossSpec } from './types';

/**
 * The 8 stage mini-bosses (25–30 s each with Flaviane's ~65 DPS) and Yvolanda's 3-phase finale
 * (spec §7). Moves cycle in order; a mini-boss enrages at half HP (faster, shorter rests).
 */
export const BOSSES: Record<BossId, BossSpec> = {
  boi_boteco: {
    id: 'boi_boteco',
    hp: 1500,
    width: 56,
    height: 46,
    hover: 0,
    speed: 55,
    moves: ['stampede', 'summon_micadeiras', 'stampede', 'charge'],
    gooColor: '#fb923c',
    gibKinds: ['horn', 'tile', 'eyeball'],
    score: 3000,
  },
  mega_carrinhao: {
    id: 'mega_carrinhao',
    hp: 1550,
    width: 60,
    height: 44,
    hover: 0,
    speed: 60,
    moves: ['charge', 'pressure_cookers', 'charge', 'pressure_cookers'],
    gooColor: '#ef4444',
    gibKinds: ['wheel', 'shard', 'eyeball'],
    score: 3200,
  },
  kombi_gamba: {
    id: 'kombi_gamba',
    hp: 1600,
    width: 70,
    height: 50,
    hover: 0,
    speed: 45,
    moves: ['hubcaps', 'stink_clouds', 'charge'],
    gooColor: '#84cc16',
    gibKinds: ['hubcap', 'fur', 'eyeball'],
    score: 3400,
  },
  barata_bueiro: {
    id: 'barata_bueiro',
    hp: 1650,
    width: 64,
    height: 40,
    hover: 0,
    speed: 45,
    moves: ['sludge', 'summon_piranhas', 'sludge', 'charge'],
    gooColor: '#4ade80',
    gibKinds: ['metal', 'leg', 'eyeball'],
    score: 3600,
  },
  lampiao_aranha: {
    id: 'lampiao_aranha',
    hp: 1700,
    width: 66,
    height: 40,
    hover: 0,
    speed: 50,
    moves: ['rocks', 'charge', 'rocks', 'charge'],
    gooColor: '#facc15',
    gibKinds: ['glass', 'leg', 'spark'],
    score: 3800,
  },
  picaserra: {
    id: 'picaserra',
    hp: 1750,
    width: 54,
    height: 60,
    hover: 0,
    speed: 45,
    moves: ['sawdust', 'charge', 'sawdust', 'saw'],
    gooColor: '#dc2626',
    gibKinds: ['blade', 'chip', 'eyeball'],
    score: 4000,
  },
  urubu_churrasqueira: {
    id: 'urubu_churrasqueira',
    hp: 1800,
    width: 62,
    height: 42,
    hover: 70,
    speed: 55,
    moves: ['swoop', 'embers', 'swoop', 'embers'],
    gooColor: '#f97316',
    gibKinds: ['grate', 'coal', 'eyeball'],
    score: 4200,
  },
  siridificador: {
    id: 'siridificador',
    hp: 1850,
    width: 60,
    height: 64,
    hover: 0,
    speed: 40,
    moves: ['suction', 'goo_burst', 'suction', 'goo_burst'],
    gooColor: '#d946ef',
    gibKinds: ['blade', 'claw', 'shard'],
    score: 4400,
  },
  yvolanda: {
    id: 'yvolanda',
    hp: 3600,
    width: 64,
    height: 64,
    hover: 66,
    speed: 60,
    moves: ['energy_wave', 'capsules', 'energy_wave', 'capsules'],
    gooColor: '#a855f7',
    gibKinds: ['mask', 'eyeball', 'shard'],
    score: 10000,
  },
};

/** Portuguese names; English ones are in `i18n/content.ts` (`foeName`). */
export const BOSS_NAMES: Record<BossId, string> = {
  boi_boteco: 'Boi-Boteco',
  mega_carrinhao: 'Mega-Carrinhão',
  kombi_gamba: 'Kombi-Gambá',
  barata_bueiro: 'Barata-Bueiro',
  lampiao_aranha: 'Lampião-Aranha',
  picaserra: 'Picaserra',
  urubu_churrasqueira: 'Urubu-Churrasqueira',
  siridificador: 'Siridificador',
  yvolanda: 'Yvolanda',
};

/** Yvolanda's phases by HP share (spec §7): Showdown, Overdrive, Meltdown. */
export const YVOLANDA_PHASES: readonly (readonly BossSpec['moves'][number][])[] = [
  ['energy_wave', 'capsules', 'energy_wave', 'capsules'],
  ['cross_dash', 'pillars', 'grates', 'cross_dash', 'pillars'],
  ['cross_dash', 'energy_wave', 'cross_dash', 'pillars', 'cross_dash', 'grates'],
];

/** Every move a boss can use, in first-use order (Yvolanda: across all phases). */
export function bossMoves(id: BossId): BossMoveId[] {
  const all = id === 'yvolanda' ? YVOLANDA_PHASES.flat() : BOSSES[id].moves;
  return [...new Set(all)];
}

export function bossPhaseFor(id: BossId, hpRatio: number): number {
  if (id === 'yvolanda') return hpRatio > 0.65 ? 1 : hpRatio > 0.3 ? 2 : 3;
  return hpRatio > 0.5 ? 1 : 2;
}
