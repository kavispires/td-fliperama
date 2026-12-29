/**
 * Loads drop-in sprite sheets from `games/metralhadores/assets/`, falling back to procedural art per sheet.
 * Missing files are simply absent from the glob, so the game always has something to draw.
 */
import { loadedImage, loadImage } from '@shared/preload';
import { chromaKey, hasMagentaBackground } from './chroma';
import {
  EFFECT_COLUMNS,
  type EffectId,
  type EffectSheet,
  effectSheetPath,
  effectSlot,
  effectSlots,
} from './effects';
import { dominantColors } from './palette';
import {
  paintBossSheet,
  paintEnemySheet,
  paintGunSheet,
  paintPickupSheet,
  paintPlayerSheet,
} from './procedural';
import {
  CELL,
  cellOrigin,
  drawnFacingLeft,
  FRAMES,
  GUN_FRAMES,
  GUN_PATH,
  GUN_SHEET,
  gunCell,
  PICKUP_FRAMES,
  PICKUP_PATH,
  PICKUP_SHEET,
  type SheetKey,
  sheetPath,
  sheetRows,
  sheetSize,
} from './sheets';

const URLS = import.meta.glob(['../../assets/**/*.{png,jpg}', '!../../assets/**/_template/**'], {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Every finished image (templates are excluded from the glob), fetched behind the loading screen. */
export const SPRITE_SHEET_URLS: readonly string[] = Object.values(URLS);

export function customAssetUrl(path: string): string | undefined {
  return URLS[`../../assets/${path}`];
}

export type LoadedSheet = { canvas: HTMLCanvasElement; custom: boolean };

/** An attack effect's cells on its drop-in sheet (`SpriteBank.effect`). */
export type EffectArt = { canvas: HTMLCanvasElement; x: number; y: number; cell: number; cells: number };

/** How many cells of each effect on a keyed effects sheet are painted, counting from its first cell. */
function paintedEffectCells(canvas: HTMLCanvasElement, sheet: EffectSheet): Map<EffectId, number> {
  const read = canvas.getContext('2d', { willReadFrequently: true });
  const cell = canvas.width / EFFECT_COLUMNS;
  const size = Math.floor(cell);
  const result = new Map<EffectId, number>();
  for (const slot of effectSlots(sheet)) {
    let count = 0;
    for (let i = 0; i < slot.cells; i++) {
      const x = Math.floor((slot.column + i) * cell);
      const y = Math.floor(slot.row * cell);
      if (!read || x + size > canvas.width || y + size > canvas.height) break;
      const pixels = read.getImageData(x, y, size, size).data;
      let painted = false;
      for (let j = 3; j < pixels.length && !painted; j += 4) painted = pixels[j] > 0;
      if (!painted) break;
      count++;
    }
    result.set(slot.id, count);
  }
  return result;
}

function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

/** Draws an image onto a canvas, removing a #FF00FF background when the corner pixel is magenta. */
export function keyedCanvas(img: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const c = makeCanvas(width, height);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return c;
  ctx.drawImage(img, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height);
  if (hasMagentaBackground(data.data)) {
    chromaKey(data.data);
    ctx.putImageData(data, 0, 0);
  }
  return c;
}

export function proceduralSheet(key: SheetKey): HTMLCanvasElement {
  const { width, height } = sheetSize(key.kind, sheetRows(key));
  const c = makeCanvas(width, height);
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  if (key.kind === 'player') paintPlayerSheet(ctx, key.id);
  else if (key.kind === 'enemy') paintEnemySheet(ctx, key.id);
  else paintBossSheet(ctx, key.id);
  return c;
}

/**
 * A drop-in sheet laid over the procedural one cell by cell: cells the image covers and paints replace the
 * fallback; cells it leaves empty or doesn't reach (an older, shorter sheet) keep the procedural art.
 */
function mergedSheet(key: SheetKey, img: HTMLImageElement): HTMLCanvasElement {
  const rows = sheetRows(key);
  return overlayCells(
    proceduralSheet(key),
    img,
    FRAMES[key.kind].map((_, frame) => cellOrigin(key.kind, frame, rows)),
    (frame) => drawnFacingLeft(key, frame),
    CELL * rows,
  );
}

function proceduralPickups(): HTMLCanvasElement {
  const c = makeCanvas(PICKUP_SHEET.width, PICKUP_SHEET.height);
  const ctx = c.getContext('2d');
  if (ctx) paintPickupSheet(ctx);
  return c;
}

function proceduralGuns(): HTMLCanvasElement {
  const c = makeCanvas(GUN_SHEET.width, GUN_SHEET.height);
  const ctx = c.getContext('2d');
  if (ctx) paintGunSheet(ctx);
  return c;
}

/** Copies each painted cell of `img` over `base`; `mirrored` cells are flipped (art drawn facing left). */
function overlayCells(
  base: HTMLCanvasElement,
  img: HTMLImageElement,
  cells: { x: number; y: number }[],
  mirrored: (frame: number) => boolean = () => false,
  cellH = CELL,
): HTMLCanvasElement {
  const ctx = base.getContext('2d');
  if (!ctx) return base;
  const custom = keyedCanvas(img, img.width, img.height);
  const read = custom.getContext('2d', { willReadFrequently: true });
  for (let frame = 0; frame < cells.length; frame++) {
    const { x, y } = cells[frame];
    if (x + CELL > custom.width || y + cellH > custom.height) continue;
    const pixels = read?.getImageData(x, y, CELL, cellH).data;
    let painted = false;
    if (pixels) for (let i = 3; i < pixels.length && !painted; i += 4) painted = pixels[i] > 0;
    if (!painted) continue;
    ctx.clearRect(x, y, CELL, cellH);
    if (mirrored(frame)) {
      ctx.save();
      ctx.translate(x * 2 + CELL, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(custom, x, y, CELL, cellH, x, y, CELL, cellH);
      ctx.restore();
    } else ctx.drawImage(custom, x, y, CELL, cellH, x, y, CELL, cellH);
  }
  return base;
}

export class SpriteBank {
  private sheets = new Map<string, LoadedSheet>();
  private loading = new Set<string>();
  private palettes = new WeakMap<HTMLCanvasElement, string[]>();
  private effectCells = new WeakMap<HTMLCanvasElement, Map<EffectId, number>>();

  /** The main colors of a sheet's first (idle/move) frame, recomputed when the sheet is swapped. */
  palette(key: SheetKey): string[] {
    const { canvas } = this.get(key);
    const cached = this.palettes.get(canvas);
    if (cached) return cached;
    const rows = sheetRows(key);
    const { x, y } = cellOrigin(key.kind, 0, rows);
    const pixels = canvas
      .getContext('2d', { willReadFrequently: true })
      ?.getImageData(x, y, CELL, CELL * rows).data;
    const colors = pixels ? dominantColors(pixels) : [];
    this.palettes.set(canvas, colors);
    return colors;
  }

  get(key: SheetKey): LoadedSheet {
    return this.resolve(
      sheetPath(key),
      () => {
        const { width, height } = sheetSize(key.kind, sheetRows(key));
        return { width, height, fallback: () => proceduralSheet(key) };
      },
      (img) => mergedSheet(key, img),
    );
  }

  /** The pickups row (`PICKUP_FRAME` picks the cell), drop-in cells over the procedural ones. */
  pickups(): HTMLCanvasElement {
    return this.resolve(
      PICKUP_PATH,
      () => ({ ...PICKUP_SHEET, fallback: proceduralPickups }),
      (img) =>
        overlayCells(
          proceduralPickups(),
          img,
          PICKUP_FRAMES.map((_, i) => ({ x: i * CELL, y: 0 })),
        ),
    ).canvas;
  }

  /** Every friend's gun and the muzzle flashes (`gunCell` picks the cell), drop-in cells over the procedural ones. */
  guns(): HTMLCanvasElement {
    return this.resolve(
      GUN_PATH,
      () => ({ ...GUN_SHEET, fallback: proceduralGuns }),
      (img) => overlayCells(proceduralGuns(), img, GUN_FRAMES.map(gunCell)),
    ).canvas;
  }

  /**
   * A mutant or boss attack's drop-in art (`effects.ts`): its sheet, where its first cell starts, the cell size
   * and how many of its cells are painted (from the first), or null so the caller draws the effect in code.
   */
  effect(id: EffectId): EffectArt | null {
    const slot = effectSlot(id);
    const canvas = this.prop(effectSheetPath(slot.sheet));
    if (!canvas) return null;
    let painted = this.effectCells.get(canvas);
    if (!painted) {
      painted = paintedEffectCells(canvas, slot.sheet);
      this.effectCells.set(canvas, painted);
    }
    const cells = painted.get(id) ?? 0;
    if (!cells) return null;
    const cell = canvas.width / EFFECT_COLUMNS;
    return { canvas, x: slot.column * cell, y: slot.row * cell, cell, cells };
  }

  /** An optional drop-in prop image (keyed), or null when there is none so the caller draws its own. */
  prop(path: string): HTMLCanvasElement | null {
    if (!customAssetUrl(path)) return null;
    const sheet = this.resolve(path, (img) => ({
      width: img?.width ?? 1,
      height: img?.height ?? 1,
      fallback: () => makeCanvas(1, 1),
    }));
    return sheet.custom ? sheet.canvas : null;
  }

  private resolve(
    path: string,
    layout: (img?: HTMLImageElement) => { width: number; height: number; fallback: () => HTMLCanvasElement },
    build?: (img: HTMLImageElement) => HTMLCanvasElement,
  ): LoadedSheet {
    const cached = this.sheets.get(path);
    if (cached) return cached;
    const url = customAssetUrl(path);
    const img = url ? loadedImage(url) : undefined;
    let sheet: LoadedSheet;
    if (img) {
      const { width, height } = layout(img);
      sheet = { canvas: build ? build(img) : keyedCanvas(img, width, height), custom: true };
    } else {
      sheet = { canvas: layout().fallback(), custom: false };
      if (url && !this.loading.has(path)) {
        // Not preloaded yet (e.g. hot-reloaded art): swap it in once it arrives.
        this.loading.add(path);
        loadImage(url)
          .then(() => {
            this.sheets.delete(path);
            this.loading.delete(path);
          })
          .catch(() => undefined);
      }
    }
    this.sheets.set(path, sheet);
    return sheet;
  }
}
