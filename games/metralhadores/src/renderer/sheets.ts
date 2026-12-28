/**
 * Drop-in sprite sheet layout: 128 px square cells on a `#FF00FF` background, left to right then top to bottom.
 * Friends are a 4×4 grid (moves, the four-frame jump, actions, then the cage and portraits); mutants and
 * mini-bosses a 4×2 grid (walk, wind-up, strike, recover, death burst, remains, trophy portrait).
 * Yvolanda uses the same 4×2 boss layout. Tall mutants (`cellRows` 2 or 3) keep the 4×2 grid with cells
 * 128 px wide and 256 or 384 px tall, so their sheets are 512×512 or 512×768. Pickups share one 4×1 sheet, the guns one 4×3 sheet.
 */
import { ENEMIES } from '../engine/enemies';
import type { BossId, CharacterId, Enemy, EnemyKind, PickupKind, ShotKind } from '../engine/types';

export const CELL = 128;

/** Mutants and mini-bosses: walk, a three-beat attack, the death burst, what's left on the floor, a trophy. */
const MONSTER_FRAMES = [
  'move1',
  'move2',
  'attack1',
  'attack2',
  'attack3',
  'burst',
  'remains',
  'portrait',
] as const;

export const FRAMES = {
  player: [
    'idle',
    'run1',
    'run2',
    'dash',
    'jump_rise',
    'jump_peak',
    'jump_fall',
    'jump_land',
    'bomb',
    'hurt',
    'down',
    'cheer',
    'caged1',
    'caged2',
    'portrait',
    'portrait_sad',
  ],
  enemy: MONSTER_FRAMES,
  boss: MONSTER_FRAMES,
} as const;

/** Cells per row of each sheet. */
export const COLUMNS = { player: 4, enemy: 4, boss: 4 } as const;

export type PlayerFrame = (typeof FRAMES.player)[number];

/** A friend frame's cell index by name. */
export const PLAYER_FRAME = Object.fromEntries(FRAMES.player.map((name, i) => [name, i])) as Record<
  PlayerFrame,
  number
>;

export type MonsterFrame = (typeof MONSTER_FRAMES)[number];

/** A mutant or mini-boss frame's cell index by name. */
export const MONSTER_FRAME = Object.fromEntries(MONSTER_FRAMES.map((name, i) => [name, i])) as Record<
  MonsterFrame,
  number
>;

export type SheetKey =
  { kind: 'player'; id: CharacterId } | { kind: 'enemy'; id: EnemyKind } | { kind: 'boss'; id: BossId };

export const sheetFolder = { player: 'characters', enemy: 'enemies', boss: 'bosses' } as const;

export function sheetPath(key: SheetKey): string {
  return `${sheetFolder[key.kind]}/${key.id}.png`;
}

/** How many 128 px squares tall a sheet's cells are: 2 or 3 for tall mutants, 1 for everything else. */
export function sheetRows(key: SheetKey): number {
  return key.kind === 'enemy' ? (ENEMIES[key.id].cellRows ?? 1) : 1;
}

export function sheetSize(kind: SheetKey['kind'], rows = 1): { width: number; height: number } {
  const columns = COLUMNS[kind];
  return { width: columns * CELL, height: Math.ceil(FRAMES[kind].length / columns) * CELL * rows };
}

/** Top-left pixel of a frame's cell (`rows`: the sheet's cell height in 128 px squares). */
export function cellOrigin(kind: SheetKey['kind'], frame: number, rows = 1): { x: number; y: number } {
  const columns = COLUMNS[kind];
  return { x: (frame % columns) * CELL, y: Math.floor(frame / columns) * CELL * rows };
}

/**
 * How many game pixels one 128 px cell covers (its width; a tall cell is `rows` times that tall). Friends: a
 * 34 px tall figure fills the bottom two thirds of a 52 px cell. Mutants and bosses scale with their hitbox so
 * the art can overhang it a little.
 */
export const PLAYER_CELL = 52;
export function enemyCell(w: number, h: number, boss: boolean, rows = 1): number {
  return Math.round(Math.max(w, h / rows) * (boss ? 1.5 : 1.8));
}

/** Feet sit this many cell pixels above the bottom edge (the template's floor guide). */
export const FOOT_PAD = 4;

/** Which mutant / mini-boss frame its state shows: wind-up while telegraphing, strike, then recover. */
export function monsterFrame(e: Pick<Enemy, 'state' | 'id'>, clock: number): MonsterFrame {
  if (e.state === 'telegraph') return 'attack1';
  if (e.state === 'attack') return 'attack2';
  if (e.state === 'recover') return 'attack3';
  return Math.floor(clock * 6 + e.id) % 2 ? 'move2' : 'move1';
}

/**
 * Mutant and mini-boss art is drawn facing left (they walk in from the right), friends facing right. The
 * game works facing right, so those cells are mirrored on load; the trophy portrait is shown as drawn.
 */
export function drawnFacingLeft(key: SheetKey, frame: number): boolean {
  return key.kind !== 'player' && FRAMES[key.kind][frame] !== 'portrait';
}

/** Pickups share one sheet: a 4×1 row of 128 px cells, the item standing on the bottom edge of its cell. */
export const PICKUP_FRAMES = ['heart', 'bomb', 'brigadeiro', 'biotonico'] as const;
export const PICKUP_PATH = 'pickups/pickups.png';
export const PICKUP_SHEET = { width: PICKUP_FRAMES.length * CELL, height: CELL } as const;
/** Game px one pickup cell covers (a friend is 34 px tall). */
export const PICKUP_CELL = 26;
/** Which cell each pickup uses: TURBO is the brigadeiro, the tonic is the Biotônico Fontoura bottle. */
export const PICKUP_FRAME: Record<PickupKind, number> = { health: 0, bomb: 1, overcharge: 2, tonic: 3 };
/** Each pickup's accent: its glow in the stage and its pickup splash. */
export const PICKUP_COLORS: Record<PickupKind, string> = {
  health: '#4ade80',
  bomb: '#f87171',
  overcharge: '#facc15',
  tonic: '#fb923c',
};

/**
 * Every friend's gun on one sheet, a 4×4 grid of 128 px cells: the nine Classic guns in roster order, the
 * three muzzle flashes, then the Extended Roster's three guns (an older 4×3 sheet still works; the new guns
 * stay procedural). Guns lie flat pointing right with the hand on `GUN_PIVOT`; the game rotates them to the aim.
 */
export const GUN_FRAMES = [
  'flaviane',
  'maris',
  'didigo',
  'bia',
  'mariana',
  'marcelo',
  'drica',
  'astephanie',
  'kavis',
  'muzzle',
  'muzzle_sonic',
  'muzzle_flame',
  'alessia',
  'liana',
  'mateus',
] as const;
export type GunFrame = (typeof GUN_FRAMES)[number];
export const GUN_PATH = 'guns/guns.png';
export const GUN_SHEET = { width: 4 * CELL, height: 4 * CELL } as const;
/** Game px one gun cell covers (a friend is 34 px tall). */
export const GUN_CELL = 28;
/** Where the hand holds the gun, as a fraction of the cell; the barrel runs right along this line. */
export const GUN_PIVOT = { x: 0.28, y: 0.5 } as const;
/** Game px one muzzle-flash cell covers, centred on the muzzle and pointing along the shot. */
export const MUZZLE_CELL = 16;

export function gunCell(frame: GunFrame): { x: number; y: number } {
  const i = GUN_FRAMES.indexOf(frame);
  return { x: (i % 4) * CELL, y: Math.floor(i / 4) * CELL };
}

export function muzzleFrame(shot: ShotKind): GunFrame {
  return shot === 'sonic' ? 'muzzle_sonic' : shot === 'flame' ? 'muzzle_flame' : 'muzzle';
}
