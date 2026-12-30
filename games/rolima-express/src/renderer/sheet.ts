/**
 * A drop-in sprite sheet cut into a fixed grid. Which cells hold art is worked out once, the first time the
 * loaded sheet is used, by checking each cell for any non-transparent pixel; empty cells keep the procedural
 * art. Cell size comes from the image (width / columns, height / rows), so any resolution works.
 */
import { loadedImage } from '@shared/preload';
import type { Ctx2D } from './draw';

type Grid = { columns: number; rows: number };

export class CellSheet {
  private present: boolean[] | null = null;
  private tints = new Map<string, HTMLCanvasElement>();

  constructor(
    private readonly url: string | undefined,
    private readonly grid: Grid,
  ) {}

  private image(): HTMLImageElement | undefined {
    if (!this.url) return undefined;
    const img = loadedImage(this.url);
    if (!img?.naturalWidth) return undefined;
    this.present ??= scanCells(img, this.grid);
    return img;
  }

  /** True when cell `index` holds art. */
  has(index: number): boolean {
    return !!this.image() && this.present?.[index] === true;
  }

  /**
   * Draws cell `index` centred on (0, 0) at `w`×`h` logical px, optionally tinted (white art takes the colour,
   * shading kept). Returns false (drawing nothing) when the cell is empty or the sheet is missing.
   */
  draw(ctx: Ctx2D, index: number, w: number, h = w, tint?: string): boolean {
    const img = this.image();
    if (!img || !this.present?.[index]) return false;
    const cw = img.naturalWidth / this.grid.columns;
    const ch = img.naturalHeight / this.grid.rows;
    const col = index % this.grid.columns;
    const row = Math.floor(index / this.grid.columns);
    if (tint) {
      const tinted = this.tinted(img, index, tint, cw, ch, col, row);
      if (tinted) {
        ctx.drawImage(tinted, -w / 2, -h / 2, w, h);
        return true;
      }
    }
    ctx.drawImage(img, col * cw, row * ch, cw, ch, -w / 2, -h / 2, w, h);
    return true;
  }

  private tinted(
    img: HTMLImageElement,
    index: number,
    color: string,
    cw: number,
    ch: number,
    col: number,
    row: number,
  ): HTMLCanvasElement | null {
    const key = `${index}|${color}`;
    const hit = this.tints.get(key);
    if (hit) return hit;
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(cw));
    canvas.height = Math.max(1, Math.round(ch));
    const c = canvas.getContext('2d');
    if (!c) return null;
    c.drawImage(img, col * cw, row * ch, cw, ch, 0, 0, canvas.width, canvas.height);
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = color;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(img, col * cw, row * ch, cw, ch, 0, 0, canvas.width, canvas.height);
    this.tints.set(key, canvas);
    return canvas;
  }
}

function scanCells(img: HTMLImageElement, grid: Grid): boolean[] {
  const count = grid.columns * grid.rows;
  const all = Array.from({ length: count }, () => true);
  if (typeof document === 'undefined') return all;
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return all;
  ctx.drawImage(img, 0, 0);
  const cw = img.naturalWidth / grid.columns;
  const ch = img.naturalHeight / grid.rows;
  try {
    return all.map((_, index) => {
      const x = Math.floor((index % grid.columns) * cw);
      const y = Math.floor(Math.floor(index / grid.columns) * ch);
      const data = ctx.getImageData(x, y, Math.max(1, Math.floor(cw)), Math.max(1, Math.floor(ch))).data;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) return true;
      return false;
    });
  } catch {
    return all;
  }
}
