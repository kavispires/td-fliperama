/**
 * Draws a stage's parallax backdrop: a fixed sky, far (×0.15), mid (×0.45) and ground (×1) layers. Each layer
 * is a drop-in image from `assets/stages/<stage>/` when one exists, otherwise the procedural tile from
 * `backdropArt.ts`, painted once per stage.
 */
import { loadedImage, loadImage } from '@shared/preload';
import { VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import type { StageId } from '../engine/types';
import { BACKDROP_LAYERS, type BackdropLayer, paintProceduralLayer, TILE } from './backdropArt';
import type { Ctx2D } from './procedural';
import { customAssetUrl, keyedCanvas } from './spriteBank';

const RES = 2;

function canvas(): [HTMLCanvasElement, Ctx2D | null] {
  const c = document.createElement('canvas');
  c.width = TILE * RES;
  c.height = VIEW_HEIGHT * RES;
  const ctx = c.getContext('2d');
  ctx?.scale(RES, RES);
  return [c, ctx];
}

/** How fast each layer scrolls with the camera (the sky stays put). */
const PARALLAX: Record<BackdropLayer, number> = { sky: 0, far: 0.15, mid: 0.45, ground: 1 };

/** One layer canvas and the logical width it repeats every (480 for the procedural tiles). */
type Layer = { canvas: HTMLCanvasElement; tile: number };
type Backdrop = Record<BackdropLayer, Layer>;

export function stageLayerPath(id: StageId, layer: BackdropLayer, ext: 'png' | 'jpg'): string {
  return `stages/${id}/${layer}.${ext}`;
}

const cache = new Map<StageId, Backdrop>();

/** A drop-in layer image, or null (none, or still loading: the stage repaints once it arrives). */
function customLayer(id: StageId, layer: BackdropLayer): Layer | null {
  const url =
    customAssetUrl(stageLayerPath(id, layer, 'png')) ?? customAssetUrl(stageLayerPath(id, layer, 'jpg'));
  if (!url) return null;
  const img = loadedImage(url);
  if (!img) {
    loadImage(url)
      .then(() => cache.delete(id))
      .catch(() => undefined);
    return null;
  }
  return { canvas: keyedCanvas(img, img.width, img.height), tile: (img.width * VIEW_HEIGHT) / img.height };
}

function backdropFor(id: StageId): Backdrop {
  const hit = cache.get(id);
  if (hit) return hit;
  const made = {} as Backdrop;
  for (const layer of BACKDROP_LAYERS) {
    const custom = customLayer(id, layer);
    if (custom) {
      made[layer] = custom;
      continue;
    }
    const [c, ctx] = canvas();
    if (ctx) paintProceduralLayer(ctx, id, layer);
    made[layer] = { canvas: c, tile: TILE };
  }
  cache.set(id, made);
  return made;
}

function drawLayer(ctx: Ctx2D, { canvas: layer, tile }: Layer, scroll: number) {
  for (let x = -(((scroll % tile) + tile) % tile); x < VIEW_WIDTH; x += tile)
    ctx.drawImage(layer, x, 0, tile, VIEW_HEIGHT);
}

/** Paints the full backdrop for a camera position (screen space). */
export function drawBackdrop(ctx: Ctx2D, id: StageId, cameraX: number) {
  const b = backdropFor(id);
  for (const layer of BACKDROP_LAYERS) drawLayer(ctx, b[layer], cameraX * PARALLAX[layer]);
}
