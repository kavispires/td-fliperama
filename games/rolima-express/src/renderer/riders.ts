/**
 * Seated riders. Each friend has 3 frames (riding, hands up, scared), drawn procedurally from `RIDER_LOOKS`
 * unless a drop-in sheet `assets/riders/<id>.png` exists (see that folder's README): 3 equal cells side by
 * side, 3:4 each, the hip point at 50 % across and 87.5 % down.
 */
import { loadedImage } from '@shared/preload';
import type { FriendId, VillainId } from '../engine/types';
import type { Ctx2D } from './draw';
import { RIDER_LOOKS } from './looks';
import { drawRiderArt, RIDER_CELL, type RiderFrame } from './riderArt';

export { RIDER_CELL, RIDER_FRAME, type RiderFrame } from './riderArt';

const SHEETS = import.meta.glob('../../assets/riders/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Drop-in rider sheets, preloaded behind the loading screen. */
export const RIDER_SPRITE_URLS: readonly string[] = Object.values(SHEETS);

function sheetFor(id: string): HTMLImageElement | undefined {
  const url = SHEETS[`../../assets/riders/${id}.png`];
  return url ? loadedImage(url) : undefined;
}

/**
 * Draws a seated rider with the hip point at (`x`, `y`) in the current transform. Uses the drop-in sheet when
 * one is loaded, otherwise the procedural look.
 */
export function drawRider(ctx: Ctx2D, id: FriendId | VillainId, frame: RiderFrame, x: number, y: number) {
  const sheet = sheetFor(id);
  if (sheet) {
    const cw = sheet.width / 3;
    ctx.drawImage(
      sheet,
      cw * frame,
      0,
      cw,
      sheet.height,
      x - RIDER_CELL.hipX,
      y - RIDER_CELL.hipY,
      RIDER_CELL.width,
      RIDER_CELL.height,
    );
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  drawRiderArt(ctx, RIDER_LOOKS[id], frame);
  ctx.restore();
}
