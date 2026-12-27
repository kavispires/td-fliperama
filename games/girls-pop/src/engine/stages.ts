import { ENCORE_STAGES } from './stagesEncore';
import { SUPERSTAR_STAGES } from './stagesSuperstar';
import type { StageDefinition, Theme, TourId } from './types';

/** The Classic Tour: ten handcrafted stages on the 46 × 24 tile grid. Row 24 is the arena floor. */
const CLASSIC_STAGES: readonly StageDefinition[] = [
  {
    id: 1,
    code: '1-01',
    tour: 'classic',
    name: 'Open Sky',
    hint: 'Pop the giant and keep popping the pieces.',
    theme: 'sunset',
    timeLimit: 99,
    blocks: [],
    playerSpawn: { col: 23, row: 24 },
    balloons: [{ kind: 'standard', tier: 0, color: 'red', col: 10, row: 7, dirX: 1 }],
  },
  {
    id: 2,
    code: '1-02',
    tour: 'classic',
    name: 'Floating Pillar',
    hint: 'Balloons bounce off blocks too. Walk underneath.',
    theme: 'temple',
    timeLimit: 99,
    blocks: [{ col: 21, row: 9, w: 4, h: 7, type: 'solid' }],
    playerSpawn: { col: 12, row: 24 },
    balloons: [
      { kind: 'standard', tier: 0, color: 'red', col: 8, row: 6, dirX: 1 },
      { kind: 'standard', tier: 1, color: 'blue', col: 38, row: 8, dirX: -1 },
    ],
  },
  {
    id: 3,
    code: '1-03',
    tour: 'classic',
    name: 'Glass Ceiling',
    hint: 'Harpoons break glass. Some panes hide prizes.',
    theme: 'city',
    timeLimit: 99,
    blocks: [
      { col: 3, row: 7, w: 7, h: 1, type: 'breakable', hiddenPickup: 'double' },
      { col: 14, row: 7, w: 7, h: 1, type: 'breakable', hiddenPickup: 'shield' },
      { col: 25, row: 7, w: 7, h: 1, type: 'breakable' },
      { col: 36, row: 7, w: 7, h: 1, type: 'breakable', hiddenPickup: 'fruit' },
    ],
    playerSpawn: { col: 23, row: 24 },
    balloons: [
      { kind: 'standard', tier: 1, color: 'red', col: 10, row: 14, dirX: 1 },
      { kind: 'standard', tier: 1, color: 'green', col: 34, row: 14, dirX: -1 },
      { kind: 'standard', tier: 2, color: 'blue', col: 23, row: 3, dirX: 1 },
    ],
  },
  {
    id: 4,
    code: '1-04',
    tour: 'classic',
    name: 'Ladder Split',
    hint: 'Press Up on a ladder to climb. You can shoot while climbing.',
    theme: 'temple',
    timeLimit: 99,
    blocks: [
      { col: 0, row: 14, w: 12, h: 1, type: 'solid' },
      { col: 34, row: 14, w: 12, h: 1, type: 'solid' },
    ],
    ladders: [
      { col: 12, row: 14, h: 10 },
      { col: 32, row: 14, h: 10 },
    ],
    playerSpawn: { col: 23, row: 24 },
    balloons: [
      { kind: 'standard', tier: 0, color: 'green', col: 23, row: 6, dirX: -1 },
      { kind: 'standard', tier: 2, color: 'red', col: 5, row: 10, dirX: 1 },
      { kind: 'standard', tier: 2, color: 'red', col: 40, row: 10, dirX: -1 },
    ],
  },
  {
    id: 5,
    code: '1-05',
    tour: 'classic',
    name: 'Hidden Walls',
    hint: 'Some blocks are invisible until something touches them.',
    theme: 'night',
    timeLimit: 99,
    blocks: [
      { col: 9, row: 10, w: 5, h: 2, type: 'invisible' },
      { col: 32, row: 10, w: 5, h: 2, type: 'invisible' },
      { col: 20, row: 5, w: 6, h: 1, type: 'invisible' },
    ],
    playerSpawn: { col: 23, row: 24 },
    balloons: [
      { kind: 'standard', tier: 1, color: 'blue', col: 6, row: 16, dirX: 1 },
      { kind: 'standard', tier: 1, color: 'blue', col: 40, row: 16, dirX: -1 },
      { kind: 'standard', tier: 0, color: 'red', col: 23, row: 12, dirX: 1 },
    ],
  },
  {
    id: 6,
    code: '1-06',
    tour: 'classic',
    name: 'Hex Storm',
    hint: 'Hexagons ignore gravity and ricochet in straight lines.',
    theme: 'night',
    timeLimit: 99,
    blocks: [],
    playerSpawn: { col: 23, row: 24 },
    balloons: [
      { kind: 'hexagon', tier: 0, color: 'green', col: 8, row: 6, dirX: 1, dirY: 1 },
      { kind: 'hexagon', tier: 0, color: 'blue', col: 38, row: 9, dirX: -1, dirY: -1 },
      { kind: 'standard', tier: 2, color: 'red', col: 23, row: 8, dirX: 1 },
    ],
  },
  {
    id: 7,
    code: '1-07',
    tour: 'classic',
    name: 'Frozen Lake',
    hint: 'Ice is slippery. Start moving early and let yourself slide.',
    theme: 'glacier',
    timeLimit: 99,
    iceFloor: true,
    blocks: [
      { col: 7, row: 12, w: 9, h: 1, type: 'ice' },
      { col: 30, row: 12, w: 9, h: 1, type: 'ice' },
    ],
    playerSpawn: { col: 23, row: 24 },
    balloons: [
      { kind: 'standard', tier: 0, color: 'blue', col: 11, row: 6, dirX: 1 },
      { kind: 'standard', tier: 1, color: 'green', col: 35, row: 6, dirX: -1 },
    ],
  },
  {
    id: 8,
    code: '1-08',
    tour: 'classic',
    name: 'Dynamite Trap',
    hint: 'Dynamite shatters everything into tiny balloons. Be ready.',
    theme: 'city',
    timeLimit: 99,
    blocks: [
      { col: 20, row: 9, w: 6, h: 2, type: 'breakable', hp: 2, hiddenPickup: 'dynamite' },
      { col: 4, row: 4, w: 6, h: 1, type: 'breakable', hiddenPickup: 'machine_gun' },
      { col: 36, row: 4, w: 6, h: 1, type: 'breakable', hiddenPickup: 'clock' },
    ],
    playerSpawn: { col: 23, row: 24 },
    balloons: [
      { kind: 'standard', tier: 0, color: 'red', col: 8, row: 12, dirX: 1 },
      { kind: 'standard', tier: 0, color: 'green', col: 38, row: 12, dirX: -1 },
    ],
  },
  {
    id: 9,
    code: '1-09',
    tour: 'classic',
    name: 'Scaffolds',
    hint: 'Platforms, ladders and glass. Use the high ground.',
    theme: 'sunset',
    timeLimit: 99,
    blocks: [
      { col: 0, row: 12, w: 10, h: 1, type: 'solid' },
      { col: 36, row: 12, w: 10, h: 1, type: 'solid' },
      { col: 21, row: 15, w: 4, h: 2, type: 'solid' },
      { col: 17, row: 4, w: 12, h: 1, type: 'breakable', hiddenPickup: 'grapple' },
    ],
    ladders: [
      { col: 10, row: 12, h: 12 },
      { col: 34, row: 12, h: 12 },
    ],
    playerSpawn: { col: 23, row: 24 },
    balloons: [
      { kind: 'standard', tier: 0, color: 'red', col: 8, row: 5, dirX: 1 },
      { kind: 'standard', tier: 1, color: 'blue', col: 38, row: 6, dirX: -1 },
      { kind: 'hexagon', tier: 1, color: 'green', col: 23, row: 9, dirX: 1, dirY: -1 },
    ],
  },
  {
    id: 10,
    code: '1-10',
    tour: 'classic',
    name: 'Grand Finale',
    hint: 'Everything at once. Good luck!',
    theme: 'temple',
    timeLimit: 99,
    blocks: [
      { col: 10, row: 11, w: 4, h: 4, type: 'solid' },
      { col: 32, row: 11, w: 4, h: 4, type: 'solid' },
      { col: 20, row: 6, w: 6, h: 1, type: 'invisible' },
      { col: 3, row: 4, w: 5, h: 1, type: 'breakable', hiddenPickup: 'shield' },
      { col: 38, row: 4, w: 5, h: 1, type: 'breakable', hiddenPickup: 'hourglass' },
    ],
    playerSpawn: { col: 23, row: 24 },
    balloons: [
      { kind: 'standard', tier: 0, color: 'red', col: 5, row: 9, dirX: 1 },
      { kind: 'standard', tier: 0, color: 'blue', col: 41, row: 9, dirX: -1 },
      { kind: 'hexagon', tier: 0, color: 'green', col: 23, row: 12, dirX: 1, dirY: -1 },
      { kind: 'standard', tier: 1, color: 'green', col: 23, row: 3, dirX: -1 },
    ],
  },
];

export const TOUR_IDS: readonly TourId[] = ['classic', 'encore', 'superstar'];
export const STAGES_PER_TOUR = 10;

/** Every Tour stage in play order (Classic 1-01 … Superstar 3-10); `GameState.stageIndex` indexes this. */
export const STAGES: readonly StageDefinition[] = [...CLASSIC_STAGES, ...ENCORE_STAGES, ...SUPERSTAR_STAGES];

export interface TourDefinition {
  id: TourId;
  /** The Tour that must be cleared first. */
  requires: TourId | null;
  /** Index of its first stage in `STAGES`. */
  start: number;
  /** Backdrops it brings to Panic once unlocked. */
  themes: readonly Theme[];
}

export const TOURS: Record<TourId, TourDefinition> = {
  classic: {
    id: 'classic',
    requires: null,
    start: 0,
    themes: ['night', 'sunset', 'city', 'glacier', 'temple'],
  },
  encore: { id: 'encore', requires: 'classic', start: 10, themes: ['beach', 'desert', 'carnival'] },
  superstar: { id: 'superstar', requires: 'encore', start: 20, themes: ['forest', 'volcano', 'cosmos'] },
};

export const tourOf = (index: number): TourId => STAGES[index].tour;
/** A stage's position inside its Tour, 0…9. */
export const localIndex = (index: number): number => index - TOURS[tourOf(index)].start;
export const isTourFinale = (index: number): boolean => localIndex(index) === STAGES_PER_TOUR - 1;
export const nextTour = (tour: TourId): TourId | null => TOUR_IDS[TOUR_IDS.indexOf(tour) + 1] ?? null;
/** Panic's backdrop cycle: the Classic five plus the themes of every unlocked Tour. */
export const panicThemesFor = (unlocked: readonly TourId[]): Theme[] =>
  TOUR_IDS.filter((id) => unlocked.includes(id) || id === 'classic').flatMap((id) => TOURS[id].themes);
