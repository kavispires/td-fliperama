/**
 * The drop-in effects sheet (`assets/effects/effects.png`, see that folder's README): a 4×2 grid in
 * `EFFECT_CELLS` order. Each cell with art replaces that effect's procedural look on its own; particle cells
 * are painted white and tinted with each effect's colour.
 */
import type { Ctx2D } from './draw';
import { EFFECT_CELLS, EFFECT_GRID, EFFECT_SPAN, type EffectCellId, UNTINTED_EFFECTS } from './effectArt';
import { CellSheet } from './sheet';

const SHEETS = import.meta.glob('../../assets/effects/effects.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** The effects sheet, preloaded behind the loading screen (empty without one). */
export const EFFECT_SPRITE_URLS: readonly string[] = Object.values(SHEETS);

const sheet = new CellSheet(EFFECT_SPRITE_URLS[0], EFFECT_GRID);

export function hasEffectCell(id: EffectCellId): boolean {
  return sheet.has(EFFECT_CELLS.indexOf(id));
}

/**
 * Draws the effect's sheet cell centred on (0, 0) so its art span covers `w`×`h` logical px, tinted with
 * `color` for particle cells; false if it has none.
 */
export function drawEffectCell(ctx: Ctx2D, id: EffectCellId, w: number, h = w, color?: string): boolean {
  const k = EFFECT_GRID.cell / EFFECT_SPAN;
  return sheet.draw(
    ctx,
    EFFECT_CELLS.indexOf(id),
    w * k,
    h * k,
    UNTINTED_EFFECTS.has(id) ? undefined : color,
  );
}
