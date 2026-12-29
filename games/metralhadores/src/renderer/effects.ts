/**
 * Drop-in sprites for mutant and boss attacks, on three sheets by who uses them (`EFFECT_SHEETS`): normal
 * mutants, elite mutants and bosses, each `assets/effects/<sheet>.png`, a 4-column grid of 128 px cells on
 * transparent or #FF00FF. Each effect owns 1–3 cells in one row (`effectSlots`); a missing sheet or an empty
 * cell keeps the code-drawn effect, so art can arrive one effect at a time.
 *
 * Three layouts:
 * - **shot**: a flying projectile, its cells cycled as frames, centred on the shot and sized from its hitbox.
 *   `turn` says how it follows its flight: `aim` points along the velocity (art points right), `face` flips to
 *   the travel direction (art faces right), `spin` rotates, `none` stays upright.
 * - **patch**: a floor or melee hazard drawn across the hazard's width. Only the cell's **band** (`aspect` w:h,
 *   bottom-aligned for `floor`, centred for `center`) is used, so the art keeps its proportions.
 * - **strip**: a long hazard of three cells: start, middle (tiled to the length), end. `x` strips run along the
 *   floor `thick` px tall; `y` strips run down from the sky as wide as the hazard.
 */
import { FLOOR_Y } from '../engine/constants';
import type { Bullet, EnemyShotKind, Zone, ZoneKind } from '../engine/types';

export type ShotTurn = 'aim' | 'face' | 'spin' | 'none';
export type Anchor = 'floor' | 'center';

export type EffectLayout =
  | { kind: 'shot'; frames: 1 | 2; turn: ShotTurn; scale?: number }
  | { kind: 'patch'; frames: 1 | 2; aspect: number; anchor: Anchor }
  | { kind: 'strip'; axis: 'x' | 'y'; thick?: number; anchor: Anchor };

type Guide = {
  /** Who uses it (English names), for the guide. */
  users: string;
  /** What to draw: appearance only, for the artist (or an image generator). */
  look: string;
};
export type ShotSpec = Extract<EffectLayout, { kind: 'shot' }> & Guide;
export type PatchSpec = Extract<EffectLayout, { kind: 'patch' }> & Guide;
export type StripSpec = Extract<EffectLayout, { kind: 'strip' }> & Guide;
export type EffectSpec = ShotSpec | PatchSpec | StripSpec;

const shot = (frames: 1 | 2, turn: ShotTurn, users: string, look: string, scale?: number): ShotSpec => ({
  kind: 'shot',
  frames,
  turn,
  users,
  look,
  ...(scale ? { scale } : {}),
});
const patch = (frames: 1 | 2, aspect: number, anchor: Anchor, users: string, look: string): PatchSpec => ({
  kind: 'patch',
  frames,
  aspect,
  anchor,
  users,
  look,
});
const strip = (axis: 'x' | 'y', anchor: Anchor, users: string, look: string, thick?: number): StripSpec => ({
  kind: 'strip',
  axis,
  anchor,
  users,
  look,
  ...(thick ? { thick } : {}),
});

/** Enemy shots that never fly in the game today (kept in the type for old saves and debug). */
export const UNUSED_SHOTS: readonly EnemyShotKind[] = ['water', 'dust'];

export const SHOT_EFFECTS = {
  spark: shot(
    2,
    'aim',
    'Toadapter, Lanterantula',
    'A crackling electric spark: a white-yellow core trailing jagged blue-white tendrils, pointing right.',
  ),
  arc_spark: shot(
    2,
    'aim',
    'Showercan',
    'A sputtering ball of blue electric arcs with a white-hot centre, trailing a short spark tail to the left.',
  ),
  gust: shot(
    2,
    'face',
    'Fanwolf',
    'A burst of wind: three curved pale-blue air streaks with a few specks of dust, blowing right.',
    1.3,
  ),
  beer: shot(1, 'aim', 'Brewbat', 'A falling drop of golden beer with a white foam cap, pointing right.'),
  flood: shot(
    2,
    'face',
    'Tankgator',
    'A rolling wave of blue water, taller than wide, with a curling white foam crest, rushing right.',
    1.3,
  ),
  sludge: shot(1, 'none', 'Manhole-Roach', 'A dripping blob of dark green sewer sludge with a few bubbles.'),
  hubcap: shot(1, 'spin', 'Vanpossum', 'A chrome car hubcap seen face-on, with spokes and a rusty rim.'),
  pressure_cooker: shot(
    1,
    'spin',
    'Mega-Carthog',
    'A steel pressure cooker seen from the side: a black handle, a locked lid and a red whistling valve puffing steam.',
  ),
  ember: shot(
    2,
    'none',
    'Grillture',
    'A glowing barbecue coal, orange-hot with yellow cracks and a few flying sparks.',
  ),
  sawdust: shot(
    2,
    'face',
    'Sawpecker',
    'A rolling wave of tan sawdust and brown wood chips, taller than wide, rushing right.',
    1.3,
  ),
  goo: shot(1, 'none', 'Crablender', 'A wobbly glob of glowing purple goo.'),
  energy_wave: shot(
    2,
    'face',
    'Yvolanda',
    'A tall crescent of magenta energy with a white-hot core line, rushing right.',
    1.3,
  ),
  capsule: shot(
    1,
    'spin',
    'Yvolanda',
    'A yellow pill-shaped mutation capsule with a small glowing green window and a dark seam.',
  ),
  bottlecap: shot(1, 'spin', 'Chairmoset', 'A gold crown bottle cap with a red top, seen face-on.'),
  token: shot(1, 'spin', 'Payphigeon', 'A brass payphone token with a groove across its face, seen face-on.'),
  zap: shot(2, 'aim', 'Zapsquito', 'A short zig-zag bolt of pale green lightning, pointing right.'),
  snap_trap: shot(1, 'spin', 'Snaprat', 'A small wooden mousetrap with its steel bar sprung open.'),
  quill: shot(
    1,
    'aim',
    'Crystalpine',
    'A sharp violet amethyst crystal shard, its point to the right, with a light glint.',
  ),
  spool: shot(1, 'spin', 'Kitecaw', 'A wooden kite-string spool wound with yellow string, seen face-on.'),
  stinger: shot(
    1,
    'aim',
    'Plierpion',
    'A grey steel stinger tip on an amber segmented tail, the point to the right.',
  ),
  paint: shot(1, 'none', 'Paintant', 'A glossy blob of hot-pink paint with a dripping tail.'),
  static: shot(
    2,
    'none',
    'Owlevision',
    'A round burst of TV static: grey and lavender snow noise inside soft concentric rings.',
  ),
  foam: shot(1, 'none', 'Pipestork', 'A ball of teal pipe foam with a darker rim and small white bubbles.'),
  nut: shot(1, 'spin', 'Pylonkey', 'A steel hex nut seen face-on, with a round hole in the middle.'),
  splinter: shot(1, 'aim', 'Pegshopper', 'A jagged brown wooden splinter, its point to the right.'),
  ice: shot(1, 'spin', 'Fridguin', 'A frosty pale-blue ice cube with a bright highlight.'),
  frost: shot(
    2,
    'face',
    'Fridguin',
    'A low, wide drifting cloud of white-blue frosty mist with tiny snowflakes, drifting right.',
    2,
  ),
  wasp: shot(
    2,
    'face',
    'Chimnwasp',
    'A glowing ember-wasp: an amber and black striped body, blurred wings and a faint orange glow, facing right.',
  ),
} satisfies Record<Exclude<EnemyShotKind, 'water' | 'dust'>, ShotSpec>;

/** Zone effect ids: the zone kind, except where a shot already owns the name. */
export const ZONE_EFFECT_ID = {
  fire_ring: 'fire_ring',
  beer: 'beer_puddle',
  stink: 'stink',
  rock: 'rock',
  pillar: 'pillar',
  whip: 'whip',
  saw: 'saw',
  bite: 'bite',
  jet: 'jet',
  swipe: 'swipe',
  snap_trap: 'snap_trap_set',
  soap: 'soap',
  paint: 'paint_puddle',
  shock_ring: 'shock_ring',
  lightning: 'lightning',
  chop: 'chop',
} as const satisfies Record<ZoneKind, string>;

export const ZONE_EFFECTS = {
  fire_ring: patch(
    2,
    2.5,
    'floor',
    'Stoveguar, Grillture',
    'A low patch of flames licking up from glowing coals on the ground.',
  ),
  beer_puddle: patch(
    1,
    5,
    'floor',
    'Brewbat, Manhole-Roach',
    'A flat amber puddle seen from a low angle, with a foamy white rim.',
  ),
  stink: patch(
    2,
    1,
    'floor',
    'Vanpossum',
    'A puffy, lumpy cloud of sickly green stink gas with a few flies.',
  ),
  rock: patch(
    1,
    0.6,
    'floor',
    'Lanterantula',
    'A grey stone stalactite, point down, crashing into the floor with a few chips flying.',
  ),
  pillar: strip(
    'y',
    'center',
    'Yvolanda',
    'A column of purple energy. Start: its glowing top; middle: the beam (repeats); end: its flare on the floor.',
  ),
  whip: strip(
    'x',
    'center',
    'Fernaconda',
    'A lashing green vine. Start and end: leafy curled tips; middle: the vine (repeats).',
    18,
  ),
  saw: strip(
    'x',
    'center',
    'Sawpecker',
    'A horizontal chainsaw slash. Start and end: fading spark trails; middle: a blurred blade streak (repeats).',
    24,
  ),
  bite: patch(1, 4 / 3, 'center', 'Plungeranha', 'A pair of snapping jaws full of sharp teeth, mid-chomp.'),
  jet: strip(
    'x',
    'center',
    'Filtortoise',
    'A high-pressure water jet. Start: a splash at the nozzle; middle: the stream (repeats); end: the spray tip.',
    16,
  ),
  swipe: patch(1, 1.1, 'center', 'Broomeater', 'A curved yellow slash arc, like a broom swept fast.'),
  snap_trap_set: patch(
    2,
    2,
    'floor',
    'Snaprat',
    'A wooden mousetrap lying on the floor. Frame 1: set and open; frame 2: snapped shut.',
  ),
  soap: strip(
    'x',
    'floor',
    'Squeegoati',
    'A thin streak of soapy water on the floor. Start and end: rounded ends; middle: suds and bubbles (repeats).',
    8,
  ),
  paint_puddle: patch(
    1,
    4,
    'floor',
    'Paintant',
    'A flat, glossy puddle of hot-pink paint seen from a low angle.',
  ),
  shock_ring: patch(
    1,
    5,
    'center',
    'Stoplight Rhea',
    'A flat ring of red electricity on the ground, seen from a low angle, crackling.',
  ),
  lightning: strip(
    'y',
    'center',
    'Pylonkey',
    'A lightning bolt from the sky. Start: a crackle at the top; middle: the zig-zag bolt (repeats); end: the flash where it hits the floor.',
  ),
  chop: strip(
    'x',
    'floor',
    'Laddertis',
    'A telescoping metal ladder slammed along the floor. Start: its base; middle: rungs (repeats); end: a hooked claw, pointing right.',
    30,
  ),
} satisfies Record<(typeof ZONE_EFFECT_ID)[ZoneKind], EffectSpec>;

export type ShotEffectId = keyof typeof SHOT_EFFECTS;
export type ZoneEffectId = keyof typeof ZONE_EFFECTS;
export type EffectId = ShotEffectId | ZoneEffectId;

export const EFFECTS: Record<EffectId, EffectSpec> = { ...SHOT_EFFECTS, ...ZONE_EFFECTS };
export const EFFECT_IDS = Object.keys(EFFECTS) as EffectId[];

export type EffectSheet = 'normal' | 'elite' | 'boss';

/**
 * Which sheet holds each effect, in placement order: long strips first, then two-frame effects, then single
 * cells. Effects shared across tiers sit with their first user (spark: Toadapter; fire ring: Stoveguar; beer
 * puddle: Brewbat). Append new effects at the end of a list so the cells already drawn keep their spots.
 */
export const EFFECT_SHEETS = {
  normal: [
    'whip',
    'soap',
    'snap_trap_set',
    'spark',
    'arc_spark',
    'gust',
    'zap',
    'beer',
    'bottlecap',
    'token',
    'snap_trap',
    'quill',
    'spool',
    'stinger',
    'paint',
    'splinter',
    'beer_puddle',
    'bite',
    'swipe',
    'paint_puddle',
  ],
  elite: [
    'jet',
    'lightning',
    'chop',
    'fire_ring',
    'flood',
    'static',
    'frost',
    'wasp',
    'shock_ring',
    'foam',
    'nut',
    'ice',
  ],
  boss: [
    'saw',
    'pillar',
    'stink',
    'ember',
    'sawdust',
    'energy_wave',
    'sludge',
    'hubcap',
    'pressure_cooker',
    'goo',
    'capsule',
    'rock',
  ],
} as const satisfies Record<EffectSheet, readonly EffectId[]>;

export const EFFECT_SHEET_IDS = Object.keys(EFFECT_SHEETS) as EffectSheet[];
export const EFFECT_COLUMNS = 4;

export function effectSheetPath(sheet: EffectSheet): string {
  return `effects/${sheet}.png`;
}

/** An effect's spot on its sheet: its first cell (column, row) and how many cells run right from it. */
export type EffectSlot = { id: EffectId; sheet: EffectSheet; column: number; row: number; cells: number };

/** Each effect in the first row with room for all its cells, so no effect wraps. */
export function effectSlots(sheet: EffectSheet): EffectSlot[] {
  const used: number[] = [];
  return EFFECT_SHEETS[sheet].map((id) => {
    const cells = effectCells(EFFECTS[id]);
    let row = used.findIndex((n) => n + cells <= EFFECT_COLUMNS);
    if (row < 0) row = used.push(0) - 1;
    const slot = { id, sheet, column: used[row], row, cells };
    used[row] += cells;
    return slot;
  });
}

const SLOTS = new Map(EFFECT_SHEET_IDS.flatMap((sheet) => effectSlots(sheet).map((slot) => [slot.id, slot])));

export function effectSlot(id: EffectId): EffectSlot {
  const slot = SLOTS.get(id);
  if (!slot) throw new Error(`No sheet holds effect ${id}`);
  return slot;
}

/** A sheet's size in 128 px cells. */
export function effectSheetSize(sheet: EffectSheet): { columns: number; rows: number } {
  return { columns: EFFECT_COLUMNS, rows: Math.max(...effectSlots(sheet).map((slot) => slot.row)) + 1 };
}

/** How many cells a finished effect has on its template. */
export function effectCells(spec: EffectSpec): number {
  return spec.kind === 'strip' ? 3 : spec.frames;
}

export function shotEffect(shot: Bullet['shot']): ShotEffectId | null {
  return shot in SHOT_EFFECTS ? (shot as ShotEffectId) : null;
}

/** Game px a shot's cell covers (art fills most of it): the hitbox's larger side, padded. */
export function shotSize(b: Pick<Bullet, 'radius' | 'halfH'>, spec: { scale?: number }): number {
  return 2 * Math.max(b.radius, b.halfH || 0) * (spec.scale ?? 1.6);
}

export type Rect = { x: number; y: number; w: number; h: number };

/** The part of a `cell`-px square a patch uses: full width (or height), aspect `w:h`, placed per the anchor. */
export function patchBand(cell: number, aspect: number, anchor: Anchor): Rect {
  const w = aspect >= 1 ? cell : cell * aspect;
  const h = aspect >= 1 ? cell / aspect : cell;
  return { x: (cell - w) / 2, y: anchor === 'floor' ? cell - h : (cell - h) / 2, w, h };
}

/** Where a patch lands in the world: the zone's width at the band's aspect, on the floor or the zone's centre. */
export function patchRect(
  z: Pick<Zone, 'x' | 'w' | 'y' | 'h'>,
  aspect: number,
  anchor: Anchor,
  grow = 1,
): Rect {
  const w = z.w * grow;
  const h = w / aspect;
  const x = z.x + (z.w - w) / 2;
  return { x, y: anchor === 'floor' ? FLOOR_Y - h : z.y + z.h / 2 - h / 2, w, h };
}

/**
 * A strip's pieces along `length` px (from `start`), each `thick` px across: the start cap, middle tiles (the
 * last one cropped, `part` < 1) and the end cap. Short hazards squeeze the caps and drop the middle.
 */
export function stripPieces(
  start: number,
  length: number,
  thick: number,
): { cell: 0 | 1 | 2; at: number; len: number; part: number }[] {
  const cap = Math.min(thick, length / 2);
  const pieces: { cell: 0 | 1 | 2; at: number; len: number; part: number }[] = [
    { cell: 0, at: start, len: cap, part: 1 },
  ];
  const end = start + length - cap;
  for (let at = start + cap; at < end - 0.01; at += thick) {
    const len = Math.min(thick, end - at);
    pieces.push({ cell: 1, at, len, part: len / thick });
  }
  pieces.push({ cell: 2, at: end, len: cap, part: 1 });
  return pieces;
}
