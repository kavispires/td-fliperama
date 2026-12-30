/**
 * The drop-in objects sheet (`assets/objects/objects.png`, see that folder's README): a 6×3 grid in
 * `OBJECT_CELLS` order. Each cell with art replaces that object's procedural look on its own.
 */
import type { Ctx2D } from './draw';
import { OBJECT_CELLS, OBJECT_GRID, type ObjectCellId } from './objectArt';
import { CellSheet } from './sheet';

const SHEETS = import.meta.glob('../../assets/objects/objects.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** The objects sheet, preloaded behind the loading screen (empty without one). */
export const OBJECT_SPRITE_URLS: readonly string[] = Object.values(SHEETS);

const sheet = new CellSheet(OBJECT_SPRITE_URLS[0], OBJECT_GRID);

/** Draws the object's sheet cell centred on (0, 0) at its 32×32 logical size; false if it has none. */
export function drawObjectCell(ctx: Ctx2D, id: ObjectCellId): boolean {
  return sheet.draw(ctx, OBJECT_CELLS.indexOf(id), OBJECT_GRID.cell);
}
