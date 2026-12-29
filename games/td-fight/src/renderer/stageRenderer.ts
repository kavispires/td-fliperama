import { FLOOR_Y, VIEW_WIDTH } from '../engine/constants';
import type { StageId } from '../engine/types';
import {
  FLOOR_BOTTOM,
  FLOOR_X0,
  FLOOR_X1,
  floorScale,
  HORIZON_Y,
  LAYER_H,
  LAYERS,
  type LayerId,
  layerWidth,
  MARGIN,
  PARALLAX,
  paintFloor,
  paintLayer,
  stageAnim,
} from './stageArt';

type Ctx = CanvasRenderingContext2D;

/** Cached layers are painted at twice the logical resolution so fine detail survives devicePixelRatio. */
const RES = 2;
/** Floor rows are re-projected every frame in strips this tall (logical px). */
const ROW_H = 0.5;
/** How many stages keep their cached canvases around. */
const MAX_CACHED = 3;

interface StageCanvases {
  layers: Record<LayerId, HTMLCanvasElement>;
  floor: HTMLCanvasElement;
}

const cache = new Map<StageId, StageCanvases>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * RES);
  canvas.height = Math.ceil(h * RES);
  const ctx = canvas.getContext('2d') as Ctx;
  ctx.scale(RES, RES);
  return [canvas, ctx];
}

/** Layers span y ∈ [-MARGIN, LAYER_H]; painters start at y = 0, so stretch row 0 up to cover screen shake. */
function extendTop(canvas: HTMLCanvasElement, ctx: Ctx) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(canvas, 0, MARGIN * RES, canvas.width, 1, 0, 0, canvas.width, MARGIN * RES);
  ctx.restore();
}

function buildLayer(id: StageId, layer: LayerId): HTMLCanvasElement {
  const w = layerWidth(layer);
  const [canvas, ctx] = makeCanvas(w + MARGIN * 2, LAYER_H + MARGIN);
  ctx.translate(MARGIN, MARGIN);
  paintLayer(ctx, id, layer);
  if (layer !== 'sky') extendTop(canvas, ctx);
  return canvas;
}

function buildFloor(id: StageId): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(FLOOR_X1 - FLOOR_X0, FLOOR_BOTTOM - HORIZON_Y);
  ctx.translate(-FLOOR_X0, -HORIZON_Y);
  paintFloor(ctx, id);
  return canvas;
}

function canvases(id: StageId): StageCanvases {
  let found = cache.get(id);
  if (found) {
    // Refresh LRU order.
    cache.delete(id);
    cache.set(id, found);
    return found;
  }
  found = {
    layers: {
      sky: buildLayer(id, 'sky'),
      far: buildLayer(id, 'far'),
      mid: buildLayer(id, 'mid'),
      near: buildLayer(id, 'near'),
    },
    floor: buildFloor(id),
  };
  cache.set(id, found);
  while (cache.size > MAX_CACHED) {
    const oldest = cache.keys().next().value as StageId;
    cache.delete(oldest);
  }
  return found;
}

/** Floor rows re-sampled from the world-space strip so its lines converge toward the horizon. */
function drawFloor(ctx: Ctx, strip: HTMLCanvasElement, cameraX: number) {
  const center = VIEW_WIDTH / 2;
  const left = -MARGIN;
  const width = VIEW_WIDTH + MARGIN * 2;
  for (let y = HORIZON_Y; y < FLOOR_BOTTOM; y += ROW_H) {
    const s = floorScale(y + ROW_H / 2);
    const wx = cameraX + center + (left - center) / s;
    ctx.drawImage(
      strip,
      (wx - FLOOR_X0) * RES,
      (y - HORIZON_Y) * RES,
      (width / s) * RES,
      ROW_H * RES,
      left,
      y,
      width,
      ROW_H + 0.25,
    );
  }
}

/** Draws the full background (sky, 3 parallax layers, floor and their animations) for the given camera. */
export function drawStage(ctx: Ctx, stageId: StageId, cameraX: number, frame: number): void {
  const c = canvases(stageId);
  const smoothing = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  for (const layer of LAYERS) {
    const w = layerWidth(layer);
    ctx.drawImage(
      c.layers[layer],
      -MARGIN - cameraX * PARALLAX[layer],
      -MARGIN,
      w + MARGIN * 2,
      LAYER_H + MARGIN,
    );
    stageAnim(stageId, layer)?.(ctx, cameraX, frame);
  }
  drawFloor(ctx, c.floor, cameraX);
  stageAnim(stageId, 'floor')?.(ctx, cameraX, frame);
  ctx.imageSmoothingEnabled = smoothing;
}

/** Ground shadow that shrinks as the caster rises. */
export function drawShadow(ctx: Ctx, screenX: number, height: number, width = 26): void {
  const k = Math.max(0.35, 1 - height / 160);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * k})`;
  ctx.beginPath();
  ctx.ellipse(screenX, FLOOR_Y + 1, width * k, 5 * k, 0, 0, Math.PI * 2);
  ctx.fill();
}
