/** Grid layouts and frame names of every replaceable sprite sheet (spec section 8). No DOM here. */
import type { CupId, ItemType, PropKind, RacerId, TrackId } from '../engine/types';

/** Every sheet uses 128 x 128 cells. */
export const CELL = 128;
/** Karts sit with their wheels on this line of each cell, centred on FOOT_X. */
export const FOOT_Y = 116;
export const FOOT_X = 64;
/** World units one 128 px cell spans when drawn as a billboard (a kart is ~12 units wide). */
export const KART_CELL_WORLD = 16;
export const OBJECT_CELL_WORLD = 16;

export const KART_FRAMES = [
  'rear_0',
  'rear_right_1',
  'rear_right_2',
  'side_right',
  'front_right_1',
  'front_0',
  'rear_drift_hard',
  'hop_air',
  'hit_spin_1',
  'hit_spin_2',
  'boost_lean',
  'use_item',
  'victory_1',
  'victory_2',
  'portrait_happy',
  'portrait_sad',
] as const;
export type KartFrame = (typeof KART_FRAMES)[number];

export const ITEM_FRAMES = [
  'mushroom',
  'banana',
  'green_shell',
  'red_shell',
  'star',
  'lightning',
  'feather',
  'coin',
  'pao_de_queijo',
  'rojao',
] as const satisfies readonly ItemType[];

export const OBJECT_FRAMES = [
  'item_box_1',
  'item_box_2',
  'coin_spin_1',
  'coin_spin_2',
  'soccer_ball',
  'd20_pillar',
  'coffee_cup',
  'utility_pole',
  'botijao_gas',
  'araucaria',
  'churrasqueira',
  'void_crystal',
  // Rows 4-5: shared props added with the 4-cup tour.
  'traffic_cone',
  'lamp_post',
  'plastic_chair',
  'broad_tree',
  'giant_speaker',
] as const satisfies readonly (PropKind | `item_box_${1 | 2}` | `coin_spin_${1 | 2}`)[];
export type ObjectFrame = (typeof OBJECT_FRAMES)[number];

/** Marks the cell a 2x1 frame spills into (and spare cells): nothing is drawn or looked up there. */
const SPAN = '';
/** Frames two cells wide (banners and barriers); the cell to their right is theirs too. */
export const WIDE_FRAMES: ReadonlySet<string> = new Set(['flaviane_banner', 'sponsor_barrier']);

/** Each cup's exclusive props (shared ones are on the objects sheet), 4x3 per cup and 4x1 for Rainbow. */
export const PROP_SHEET_FRAMES = {
  props_cup_1: [
    'tire_stack',
    'soccer_goal',
    'marigold_cluster',
    'terracotta_planter',
    'garden_arch',
    'beach_umbrella',
    'coconut_palm',
    'surfboard',
    'beach_ball',
  ],
  props_cup_2: [
    'flaviane_banner',
    SPAN,
    'chalkboard_menu',
    'caixa_dagua',
    'laundry_facade',
    'samambaia',
    'checkered_pylon',
    'racing_light',
    'sponsor_barrier',
    SPAN,
  ],
  props_cup_3: [
    'mandacaru',
    'wagon_fence',
    'hay_bale',
    'storm_tree',
    'tesla_coil',
    'stage_truss',
    'snowy_pine',
    'gift_boxes',
    'snowman',
  ],
  props_cup_4: [
    'd6_pillar',
    'd6_tree',
    'crystal_cluster',
    'crystal_tree',
    'tarot_card',
    'magma_spire',
    'flaming_barrel',
    'dead_tree',
  ],
  props_rainbow: ['arcade_cabinet', 'neon_totem', 'crt_stack'],
} as const satisfies Record<string, readonly (PropKind | typeof SPAN)[]>;
export type PropSheetKind = keyof typeof PROP_SHEET_FRAMES;
export const PROP_SHEET_KINDS = Object.keys(PROP_SHEET_FRAMES) as PropSheetKind[];
export type PropFrame = Exclude<(typeof PROP_SHEET_FRAMES)[PropSheetKind][number], typeof SPAN>;
/** Which cup a props sheet belongs to. */
export const PROP_SHEET_CUP: Record<PropSheetKind, CupId> = {
  props_cup_1: 'cup_1',
  props_cup_2: 'cup_2',
  props_cup_3: 'cup_3',
  props_cup_4: 'cup_4',
  props_rainbow: 'rainbow',
};

/** Particles, item flight frames and bursts, kept apart from the roadside objects so either can be redrawn alone. */
export const EFFECT_FRAMES = [
  'dust_puff',
  'drift_spark',
  'boost_flame',
  'hit_burst',
  'flying_pao_1',
  'flying_pao_2',
  'rojao_rocket',
  'pao_blast',
] as const;
export type EffectFrame = (typeof EFFECT_FRAMES)[number];
/** Any frame drawn in the world: objects, effects and props. */
export type WorldFrame = ObjectFrame | EffectFrame | PropFrame;

/** The four dog race officials, in the order of `DOGS` in `shared/dogs.tsx` (dog-1 starts the race, and so on). */
export const OFFICIAL_FRAMES = ['starter', 'wrong_way', 'rescue', 'finish_flag'] as const;
export type OfficialFrame = (typeof OFFICIAL_FRAMES)[number];
/** Officials are drawn large over the stage, so their cells are bigger than the 128 px game sprites. */
export const OFFICIAL_CELL = 256;
/** Width of the rescue official on screen, in percent of the stage width. */
export const RESCUE_OFFICIAL_WIDTH_PCT = 14;
/**
 * Where the game's fishing line leaves the rescue cell (the bottom of the drawn hook), in cell pixels.
 * The rescue dog is placed so this point sits above the middle of the stage, over the player's kart.
 */
export const RESCUE_LINE_START = { x: 211, y: 224 };

export type SheetKind = 'racer' | 'items' | 'objects' | 'effects' | 'officials' | PropSheetKind;
export type SheetKey =
  | { kind: 'racer'; id: RacerId }
  | { kind: 'items' }
  | { kind: 'objects' }
  | { kind: 'effects' }
  | { kind: 'officials' }
  | { kind: PropSheetKind };

export const SHEET_LAYOUTS: Record<
  SheetKind,
  { cols: number; rows: number; cell: number; frames: readonly string[] }
> = {
  racer: { cols: 4, rows: 4, cell: CELL, frames: KART_FRAMES },
  // Row 3 of the items sheet holds the two newer items and two spare cells.
  items: { cols: 4, rows: 3, cell: CELL, frames: ITEM_FRAMES },
  // Rows 4-5 hold the newer shared props (and three spare cells).
  objects: { cols: 4, rows: 5, cell: CELL, frames: OBJECT_FRAMES },
  effects: { cols: 4, rows: 2, cell: CELL, frames: EFFECT_FRAMES },
  officials: { cols: 2, rows: 2, cell: OFFICIAL_CELL, frames: OFFICIAL_FRAMES },
  props_cup_1: { cols: 4, rows: 3, cell: CELL, frames: PROP_SHEET_FRAMES.props_cup_1 },
  props_cup_2: { cols: 4, rows: 3, cell: CELL, frames: PROP_SHEET_FRAMES.props_cup_2 },
  props_cup_3: { cols: 4, rows: 3, cell: CELL, frames: PROP_SHEET_FRAMES.props_cup_3 },
  props_cup_4: { cols: 4, rows: 3, cell: CELL, frames: PROP_SHEET_FRAMES.props_cup_4 },
  props_rainbow: { cols: 4, rows: 1, cell: CELL, frames: PROP_SHEET_FRAMES.props_rainbow },
};

export function sheetSize(kind: SheetKind): { width: number; height: number } {
  const l = SHEET_LAYOUTS[kind];
  return { width: l.cols * l.cell, height: l.rows * l.cell };
}

/**
 * How many whole rows of a sheet a custom PNG of `width` x `height` covers. A PNG drawn before the sheet
 * grew (e.g. a 4x2 items sheet once it became 4x3) covers fewer rows; the rest stays procedural.
 */
export function customRows(kind: SheetKind, width: number, height: number): number {
  const l = SHEET_LAYOUTS[kind];
  if (width <= 0 || height <= 0) return 0;
  const rows = Math.round((height * l.cols) / width);
  return Math.max(1, Math.min(l.rows, rows));
}

/** Path under `games/td-kart/assets/`. */
export function sheetPath(key: SheetKey): string {
  switch (key.kind) {
    case 'racer':
      return `racers/${key.id}/sheet.png`;
    case 'items':
      return 'items/items.png';
    case 'objects':
      return 'objects/objects.png';
    case 'effects':
      return 'effects/effects.png';
    case 'officials':
      return 'officials/officials.png';
    default:
      return `props/${PROP_SHEET_CUP[key.kind]}.png`;
  }
}

export function sheetName(key: SheetKey): string {
  return key.kind === 'racer' ? `racer:${key.id}` : key.kind;
}

export function trackVisualPath(id: TrackId): string {
  return `tracks/${id}`;
}

/** Cell (column, row) of a frame in its sheet. */
export function frameCell(kind: SheetKind, frame: string): { col: number; row: number } {
  const l = SHEET_LAYOUTS[kind];
  const i = Math.max(0, l.frames.indexOf(frame));
  return { col: i % l.cols, row: Math.floor(i / l.cols) };
}

/** How many cells wide a frame is (2 for banners). */
export function frameSpan(frame: string): 1 | 2 {
  return WIDE_FRAMES.has(frame) ? 2 : 1;
}

export type WorldSheetKind = 'objects' | 'effects' | PropSheetKind;
const WORLD_SHEET = new Map<string, WorldSheetKind>();
for (const kind of ['objects', 'effects', ...PROP_SHEET_KINDS] as const)
  for (const frame of SHEET_LAYOUTS[kind].frames) if (frame) WORLD_SHEET.set(frame, kind);

/** Which sheet a world frame (object, effect or prop) lives on. */
export function worldSheet(frame: WorldFrame): WorldSheetKind {
  return WORLD_SHEET.get(frame) ?? 'objects';
}

/**
 * Picks the kart frame for a heading relative to the camera ray (`rel`, radians: 0 = seen from behind,
 * +pi/2 = heading to the camera's right). Returns the frame and whether to mirror it.
 */
export function directionFrame(rel: number): { frame: KartFrame; flip: boolean } {
  let a = rel;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  const flip = a < 0;
  const deg = (Math.abs(a) * 180) / Math.PI;
  const frame: KartFrame =
    deg < 12
      ? 'rear_0'
      : deg < 34
        ? 'rear_right_1'
        : deg < 62
          ? 'rear_right_2'
          : deg < 115
            ? 'side_right'
            : deg < 160
              ? 'front_right_1'
              : 'front_0';
  return { frame, flip };
}
