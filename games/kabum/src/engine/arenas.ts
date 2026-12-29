/** The 8 arenas and 3 layouts: boards, safe corners, spawn points, gimmick floors and the sudden-death spiral. */
import {
  BOSS_SOFT_BLOCK_DENSITY,
  CATAPULT_DISTANCE,
  COLS,
  INTERIOR_MAX_X,
  INTERIOR_MAX_Y,
  INTERIOR_MIN,
  ROWS,
  SOFT_BLOCK_DENSITY,
  VENT_CENTER_OFFSET_SEC,
  VENT_PAIR_OFFSET_SEC,
} from './constants';
import { catapultDir, DIR_VEC, idx, idxX, idxY, inInterior, isPillarCoord } from './grid';
import { random } from './prng';
import type { ArenaLayoutKind, ArenaTheme, BomberId, FlameVent, FloorKind, TileKind } from './types';

export interface ArenaSpec {
  id: ArenaTheme;
  name: string;
  gimmick: string;
}

export const ARENAS: Record<ArenaTheme, ArenaSpec> = {
  courtyard: { id: 'courtyard', name: 'Classic Courtyard', gimmick: 'Clean grass and stone, no gimmicks.' },
  factory: {
    id: 'factory',
    name: 'Neon Factory',
    gimmick: 'A clockwise conveyor loop slides bombers, bombs and coins.',
  },
  frost: { id: 'frost', name: 'Frost Plaza', gimmick: 'Ice patches keep bombers and kicked bombs sliding.' },
  temple: {
    id: 'temple',
    name: 'Warp Temple',
    gimmick: 'Paired warp pads teleport bombers and kicked bombs (0.8 s cooldown).',
  },
  swamp: {
    id: 'swamp',
    name: 'Muddy Swamp',
    gimmick: 'Sticky mud slows bombers to about half speed and stops kicked bombs dead.',
  },
  castle: {
    id: 'castle',
    name: 'Castle Battlement',
    gimmick: 'Catapult pads vault bombers and kicked bombs 3 tiles over walls and boxes.',
  },
  cave: {
    id: 'cave',
    name: 'Dark Cave',
    gimmick: 'Only bombers, bombs, lanterns and blasts light the dark. CPUs see less, too.',
  },
  volcano: {
    id: 'volcano',
    name: 'Magma Volcano',
    gimmick: 'Grates glow, then erupt in a small fire cross every few seconds.',
  },
};

export const ARENA_IDS: readonly ArenaTheme[] = [
  'courtyard',
  'factory',
  'frost',
  'temple',
  'swamp',
  'castle',
  'cave',
  'volcano',
];

export const LAYOUT_IDS: readonly ArenaLayoutKind[] = ['classic', 'boxes', 'four_rooms'];

/** Spawn tiles: the human top-left, CPUs in the other corners (opposite corner first). */
export const SPAWN_TILES: Record<BomberId, { x: number; y: number }> = {
  p1: { x: INTERIOR_MIN, y: INTERIOR_MIN },
  cpu1: { x: INTERIOR_MAX_X, y: INTERIOR_MAX_Y },
  cpu2: { x: INTERIOR_MAX_X, y: INTERIOR_MIN },
  cpu3: { x: INTERIOR_MIN, y: INTERIOR_MAX_Y },
};

export const CORNER_TILES: readonly { x: number; y: number }[] = [
  SPAWN_TILES.p1,
  SPAWN_TILES.cpu2,
  SPAWN_TILES.cpu1,
  SPAWN_TILES.cpu3,
];

/** The 3-tile L-shaped safe zone around each corner: the corner plus its two interior neighbours. */
export function isSafeZone(x: number, y: number): boolean {
  for (const c of CORNER_TILES) {
    const dx = Math.abs(x - c.x);
    const dy = Math.abs(y - c.y);
    if (dx + dy <= 1) return true;
  }
  return false;
}

export const WARP_PADS = { a: { x: 3, y: 6 }, b: { x: 11, y: 6 } } as const;
/** Four Rooms' dividing wall covers the usual pads, so the temple moves them into two diagonal rooms. */
export const FOUR_ROOMS_WARP_PADS = { a: { x: 4, y: 3 }, b: { x: 10, y: 9 } } as const;

/** Four Rooms: the dividing cross runs along this column and row. */
export const FOUR_ROOMS_WALL = { x: 7, y: 6 } as const;
/** Four Rooms: one-tile gaps in the cross, plugged with a box at the start of each round. */
export const FOUR_ROOMS_DOORWAYS: readonly { x: number; y: number }[] = [
  { x: 7, y: 3 },
  { x: 7, y: 9 },
  { x: 4, y: 6 },
  { x: 10, y: 6 },
];
/** Four Rooms: two pillars per room instead of the even-coordinate grid. */
export const FOUR_ROOMS_PILLARS: readonly { x: number; y: number }[] = [
  { x: 3, y: 3 },
  { x: 5, y: 3 },
  { x: 9, y: 3 },
  { x: 11, y: 3 },
  { x: 3, y: 9 },
  { x: 5, y: 9 },
  { x: 9, y: 9 },
  { x: 11, y: 9 },
];

/** Castle: a clockwise pinwheel of catapults, each vaulting the middle column or row. */
export const CATAPULT_PADS: readonly { x: number; y: number; kind: FloorKind }[] = [
  { x: 5, y: 5, kind: 'catapult_right' },
  { x: 9, y: 7, kind: 'catapult_left' },
  { x: 3, y: 4, kind: 'catapult_down' },
  { x: 11, y: 8, kind: 'catapult_up' },
];
/** Dark Cave: one lantern per quadrant. */
export const LANTERNS: readonly { x: number; y: number }[] = [
  { x: 4, y: 3 },
  { x: 10, y: 3 },
  { x: 4, y: 9 },
  { x: 10, y: 9 },
];
/** Magma Volcano: two diagonal pairs of grates, plus a center grate outside Four Rooms (its wall is there). */
export const VENT_TILES: readonly { x: number; y: number; phaseOffset: number }[] = [
  { x: 3, y: 5, phaseOffset: 0 },
  { x: 11, y: 7, phaseOffset: 0 },
  { x: 11, y: 5, phaseOffset: VENT_PAIR_OFFSET_SEC },
  { x: 3, y: 7, phaseOffset: VENT_PAIR_OFFSET_SEC },
];
export const CENTER_VENT = { x: 7, y: 6, phaseOffset: VENT_CENTER_OFFSET_SEC } as const;

/** Frost's ice and the Swamp's mud share these patches (minus pillars). */
const PATCHES = [
  { x0: 5, y0: 4, x1: 9, y1: 8 },
  { x0: 1, y0: 5, x1: 2, y1: 7 },
  { x0: 12, y0: 5, x1: 13, y1: 7 },
];

/** Special floor tiles per arena, before walls are placed. */
function specialFloors(theme: ArenaTheme, layout: ArenaLayoutKind): Map<number, FloorKind> {
  const floors = new Map<number, FloorKind>();
  if (theme === 'factory') {
    // A clockwise loop around the middle of the board: right along the top, down the right side, left
    // along the bottom and up the left side.
    for (let x = 3; x <= 10; x++) floors.set(idx(x, 3), 'conveyor_right');
    for (let y = 3; y <= 8; y++) floors.set(idx(11, y), 'conveyor_down');
    for (let x = 4; x <= 11; x++) floors.set(idx(x, 9), 'conveyor_left');
    for (let y = 4; y <= 9; y++) floors.set(idx(3, y), 'conveyor_up');
  } else if (theme === 'frost' || theme === 'swamp') {
    for (const p of PATCHES) {
      for (let y = p.y0; y <= p.y1; y++) {
        for (let x = p.x0; x <= p.x1; x++) {
          if (theme === 'swamp' && isSafeZone(x, y)) continue;
          floors.set(idx(x, y), theme === 'frost' ? 'ice' : 'mud');
        }
      }
    }
  } else if (theme === 'temple') {
    const pads = layout === 'four_rooms' ? FOUR_ROOMS_WARP_PADS : WARP_PADS;
    floors.set(idx(pads.a.x, pads.a.y), 'warp_a');
    floors.set(idx(pads.b.x, pads.b.y), 'warp_b');
  } else if (theme === 'castle') {
    for (const pad of CATAPULT_PADS) floors.set(idx(pad.x, pad.y), pad.kind);
  } else if (theme === 'cave') {
    for (const l of LANTERNS) floors.set(idx(l.x, l.y), 'lantern');
  } else if (theme === 'volcano') {
    for (const v of ventTiles(layout)) floors.set(idx(v.x, v.y), 'flame_vent');
  }
  return floors;
}

/**
 * Tiles kept free of random boxes so a bomber dropped there by a pad is never boxed into a pocket: each
 * catapult landing and Four Rooms warp pad (wedged between two pillars) plus its open neighbours.
 */
function arrivalClearings(theme: ArenaTheme, layout: ArenaLayoutKind): Set<number> {
  const arrivals: { x: number; y: number }[] = [];
  if (theme === 'castle') {
    for (const pad of CATAPULT_PADS) {
      const dir = catapultDir(pad.kind);
      if (!dir) continue;
      const [dx, dy] = DIR_VEC[dir];
      arrivals.push({ x: pad.x + dx * CATAPULT_DISTANCE, y: pad.y + dy * CATAPULT_DISTANCE });
    }
  } else if (theme === 'temple' && layout === 'four_rooms') {
    arrivals.push(FOUR_ROOMS_WARP_PADS.a, FOUR_ROOMS_WARP_PADS.b);
  }
  const clear = new Set<number>();
  for (const a of arrivals) {
    clear.add(idx(a.x, a.y));
    for (const [dx, dy] of Object.values(DIR_VEC)) clear.add(idx(a.x + dx, a.y + dy));
  }
  return clear;
}

function ventTiles(layout: ArenaLayoutKind) {
  return layout === 'four_rooms' ? VENT_TILES : [...VENT_TILES, CENTER_VENT];
}

/** The volcano's grates for a built board (none when the floors carry no vents, e.g. the sealed boss arena). */
export function ventsFor(floors: readonly FloorKind[], layout: ArenaLayoutKind = 'classic'): FlameVent[] {
  return ventTiles(layout)
    .filter((v) => floors[idx(v.x, v.y)] === 'flame_vent')
    .map((v) => ({ x: v.x, y: v.y, phaseOffset: v.phaseOffset }));
}

/** Which tiles are hard walls on a layout (the border aside). */
function isLayoutWall(layout: ArenaLayoutKind, x: number, y: number): boolean {
  if (layout === 'boxes') return false;
  if (layout === 'classic') return isPillarCoord(x, y);
  if (FOUR_ROOMS_DOORWAYS.some((d) => d.x === x && d.y === y)) return false;
  if (x === FOUR_ROOMS_WALL.x || y === FOUR_ROOMS_WALL.y) return true;
  return FOUR_ROOMS_PILLARS.some((p) => p.x === x && p.y === y);
}

/** Floors that a box may cover (the rest must stay walkable). */
const softAllowed = (kind: FloorKind) => kind === 'plain' || kind === 'ice' || kind === 'mud';

export interface ArenaLayout {
  tiles: TileKind[];
  floors: FloorKind[];
}

export interface ArenaOptions {
  /** `boxes`: no pillars and every eligible interior tile is a box. `four_rooms`: the walled cross. */
  layout?: ArenaLayoutKind;
  /** Boss fight: no gimmick floors (he is the warp) and fewer boxes. */
  sealed?: boolean;
}

/**
 * Builds a fresh board: border, the layout's walls (even-coordinate pillars, none in Boxes Only, the cross
 * and room pillars in Four Rooms), then seeded soft blocks outside the corner safe zones and off gimmick
 * floors that must stay open. Gimmick floors never sit on a wall; Four Rooms' doorways always start boxed.
 */
export function buildArena(
  theme: ArenaTheme,
  rng: { rngState: number },
  options: ArenaOptions = {},
): ArenaLayout {
  const layout = options.layout ?? 'classic';
  const boxes = layout === 'boxes';
  const density = options.sealed ? BOSS_SOFT_BLOCK_DENSITY : SOFT_BLOCK_DENSITY;
  const tiles: TileKind[] = new Array(COLS * ROWS).fill('floor');
  const floors: FloorKind[] = new Array(COLS * ROWS).fill('plain');
  const clearings = options.sealed || boxes ? new Set<number>() : arrivalClearings(theme, layout);
  if (!options.sealed) {
    for (const [i, kind] of specialFloors(theme, layout)) {
      if (!isLayoutWall(layout, idxX(i), idxY(i))) floors[i] = kind;
    }
  }
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const i = idx(x, y);
      if (!inInterior(x, y)) tiles[i] = 'border';
      else if (isLayoutWall(layout, x, y)) tiles[i] = 'hard';
      else if (isSafeZone(x, y)) tiles[i] = 'floor';
      else if (layout === 'four_rooms' && FOUR_ROOMS_DOORWAYS.some((d) => d.x === x && d.y === y)) {
        floors[i] = 'plain';
        tiles[i] = 'soft';
      } else if (!softAllowed(floors[i]) || clearings.has(i)) tiles[i] = 'floor';
      else if (boxes || random(rng) < density) tiles[i] = 'soft';
    }
  }
  return { tiles, floors };
}

/**
 * Interior tiles in clockwise inward spiral order starting at the top-left: right along the top row, down
 * the right column, left along the bottom, up the left column, then the next ring in. Hard walls on the
 * built board are skipped because they are already solid.
 */
export function spiralOrder(tiles: readonly TileKind[]): number[] {
  const order: number[] = [];
  let left = INTERIOR_MIN;
  let right = INTERIOR_MAX_X;
  let top = INTERIOR_MIN;
  let bottom = INTERIOR_MAX_Y;
  const push = (x: number, y: number) => {
    if (tiles[idx(x, y)] !== 'hard') order.push(idx(x, y));
  };
  while (left <= right && top <= bottom) {
    for (let x = left; x <= right; x++) push(x, top);
    for (let y = top + 1; y <= bottom; y++) push(right, y);
    if (top < bottom) for (let x = right - 1; x >= left; x--) push(x, bottom);
    if (left < right) for (let y = bottom - 1; y > top; y--) push(left, y);
    left++;
    right--;
    top++;
    bottom--;
  }
  return order;
}
