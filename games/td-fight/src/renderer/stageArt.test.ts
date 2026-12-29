import { createCanvas } from '@napi-rs/canvas';
import { describe, expect, it } from 'vitest';
import { STAGES } from '../engine/progression';
import type { StageId } from '../engine/types';
import {
  FLOOR_BOTTOM,
  FLOOR_X0,
  FLOOR_X1,
  HORIZON_Y,
  LAYER_H,
  LAYERS,
  type LayerId,
  layerWidth,
  MARGIN,
  paintFloor,
  paintLayer,
  stageAnim,
} from './stageArt';

type Ctx = CanvasRenderingContext2D;

function renderLayer(id: StageId, layer: LayerId) {
  const canvas = createCanvas(layerWidth(layer) + MARGIN * 2, LAYER_H + MARGIN);
  const ctx = canvas.getContext('2d') as unknown as Ctx;
  ctx.translate(MARGIN, MARGIN);
  paintLayer(ctx, id, layer);
  return canvas.data();
}

function renderFloor(id: StageId) {
  const canvas = createCanvas(FLOOR_X1 - FLOOR_X0, FLOOR_BOTTOM - HORIZON_Y);
  const ctx = canvas.getContext('2d') as unknown as Ctx;
  ctx.translate(-FLOOR_X0, -HORIZON_Y);
  paintFloor(ctx, id);
  return canvas.data();
}

const ids = [...new Set(STAGES.map((stage) => stage.id))] as StageId[];

describe('stage art', () => {
  it('covers every stage', () => {
    expect(ids.length).toBe(21);
  });

  it.each(ids)('%s paints the same layers on every visit, with an opaque sky and floor', (id) => {
    for (const layer of LAYERS) {
      const first = renderLayer(id, layer);
      expect(renderLayer(id, layer).equals(first)).toBe(true);
      if (layer === 'sky') expect(first.every((_, i) => i % 4 !== 3 || first[i] === 255)).toBe(true);
    }
    const floor = renderFloor(id);
    expect(renderFloor(id).equals(floor)).toBe(true);
    expect(floor.every((_, i) => i % 4 !== 3 || floor[i] === 255)).toBe(true);
  });

  it.each(ids)('%s animations run across the camera range', (id) => {
    const canvas = createCanvas(360, 270);
    const ctx = canvas.getContext('2d') as unknown as Ctx;
    for (const slot of [...LAYERS, 'floor'] as const)
      for (const [cam, frame] of [
        [0, 0],
        [220, 1234],
        [440, 98765],
      ])
        expect(() => stageAnim(id, slot)?.(ctx, cam, frame)).not.toThrow();
  });
});
