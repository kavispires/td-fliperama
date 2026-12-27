import { loadedImage, loadImage } from '@shared/preload';
import { GIRL_OUTFITS, type Look } from '../engine/girls';
import type { GamePhase, Player } from '../engine/types';
import { BIA_CELL, BIA_COLUMNS, BIA_DRAW_SIZE, biaFrame } from './biaSheet';

/** Bia's outfits; each is `assets/bia/sheet-<skin>.png`. */
export const BIA_SKINS = ['dress', 'shorts'] as const;
export type BiaSkin = (typeof BIA_SKINS)[number];

const SHEET_URLS = import.meta.glob('../../assets/*/sheet-*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** A girl's outfit sheet, `assets/<girl>/sheet-<outfit>.png`, when it has been drawn. */
export function girlSheetUrl(look: Look): string | undefined {
  return SHEET_URLS[`../../assets/${look.girl}/sheet-${look.outfit}.png`];
}

export function biaSheetUrl(skin: BiaSkin): string | undefined {
  return girlSheetUrl({ girl: 'bia', outfit: skin });
}

/** Every outfit sheet that exists, for the loading screen to fetch before the title appears. */
export const BIA_SHEET_URLS: readonly string[] = Object.values(SHEET_URLS);

function sheetFor(look: Look): HTMLImageElement | undefined {
  const url = girlSheetUrl(look);
  if (!url) return undefined;
  const image = loadedImage(url);
  if (!image) loadImage(url).catch(() => undefined);
  return image;
}

/**
 * Draws the girl from her outfit's sprite sheet (or another of her outfits' while it loads) with her feet
 * at (x, y), mirrored when she faces left. Returns false while she has no sheet, so the caller can draw the
 * vector placeholder instead.
 */
export function drawBiaSprite(
  ctx: CanvasRenderingContext2D,
  player: Player,
  phase: GamePhase,
  x: number,
  y: number,
  time: number,
  look: Look = { girl: 'bia', outfit: 'dress' },
): boolean {
  const sheet =
    sheetFor(look) ??
    GIRL_OUTFITS[look.girl].map((outfit) => sheetFor({ girl: look.girl, outfit })).find(Boolean);
  if (!sheet) return false;
  const index = biaFrame(player, phase, y, time);
  const sx = (index % BIA_COLUMNS) * BIA_CELL;
  const sy = Math.floor(index / BIA_COLUMNS) * BIA_CELL;
  ctx.save();
  if (player.invulnTimer > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.translate(Math.round(x), Math.round(y));
  if (player.facing < 0) ctx.scale(-1, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(
    sheet,
    sx,
    sy,
    BIA_CELL,
    BIA_CELL,
    -BIA_DRAW_SIZE / 2,
    -BIA_DRAW_SIZE,
    BIA_DRAW_SIZE,
    BIA_DRAW_SIZE,
  );
  ctx.restore();
  return true;
}
