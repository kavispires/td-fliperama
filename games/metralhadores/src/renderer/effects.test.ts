import { describe, expect, it } from 'vitest';
import { FLOOR_Y } from '../engine/constants';
import {
  EFFECT_COLUMNS,
  EFFECT_IDS,
  EFFECT_SHEET_IDS,
  EFFECTS,
  effectCells,
  effectSlots,
  patchBand,
  patchRect,
  shotSize,
  stripPieces,
} from './effects';

describe('effect strips', () => {
  it('cover the hazard exactly: start cap, tiled middle with the last tile cropped, end cap', () => {
    const pieces = stripPieces(100, 110, 16);
    expect(pieces[0]).toEqual({ cell: 0, at: 100, len: 16, part: 1 });
    expect(pieces.at(-1)).toEqual({ cell: 2, at: 194, len: 16, part: 1 });
    const middle = pieces.slice(1, -1);
    expect(middle.every((p) => p.cell === 1)).toBe(true);
    // 110 - 2 × 16 = 78 px of middle: four full tiles and a 14 px crop.
    expect(middle.map((p) => p.len)).toEqual([16, 16, 16, 16, 14]);
    expect(middle.at(-1)?.part).toBeCloseTo(14 / 16);
    let at = 100;
    for (const p of pieces) {
      expect(p.at).toBeCloseTo(at);
      at += p.len;
    }
    expect(at).toBeCloseTo(210);
  });

  it('squeeze the caps and drop the middle when the hazard is shorter than two caps', () => {
    expect(stripPieces(0, 10, 8)).toEqual([
      { cell: 0, at: 0, len: 5, part: 1 },
      { cell: 2, at: 5, len: 5, part: 1 },
    ]);
  });
});

describe('effect patches', () => {
  it('use a band of the cell at their aspect, on its bottom edge for floor hazards', () => {
    expect(patchBand(128, 4, 'floor')).toEqual({ x: 0, y: 96, w: 128, h: 32 });
    expect(patchBand(128, 4, 'center')).toEqual({ x: 0, y: 48, w: 128, h: 32 });
    expect(patchBand(128, 0.5, 'floor')).toEqual({ x: 32, y: 0, w: 64, h: 128 });
  });

  it("span the hazard's width at that aspect, standing on the floor or centred on the hazard", () => {
    const z = { x: 40, w: 60, y: FLOOR_Y - 10, h: 10 };
    expect(patchRect(z, 2.5, 'floor')).toEqual({ x: 40, y: FLOOR_Y - 24, w: 60, h: 24 });
    expect(patchRect(z, 5, 'center')).toEqual({ x: 40, y: FLOOR_Y - 11, w: 60, h: 12 });
    // A growing shock ring stays centred on its hazard.
    expect(patchRect(z, 5, 'center', 0.5)).toEqual({ x: 55, y: FLOOR_Y - 8, w: 30, h: 6 });
  });
});

it("sizes a shot's cell from its hitbox's larger side", () => {
  expect(shotSize({ radius: 5, halfH: 0 }, {})).toBe(16);
  expect(shotSize({ radius: 10, halfH: 18 }, { scale: 1.3 })).toBeCloseTo(46.8);
});

describe('effect sheets', () => {
  it('hold every effect exactly once, each in one row without overlapping another', () => {
    const seen = new Set<string>();
    for (const sheet of EFFECT_SHEET_IDS) {
      const taken = new Set<string>();
      for (const slot of effectSlots(sheet)) {
        expect(seen.has(slot.id), slot.id).toBe(false);
        seen.add(slot.id);
        expect(slot.cells).toBe(effectCells(EFFECTS[slot.id]));
        expect(slot.column + slot.cells).toBeLessThanOrEqual(EFFECT_COLUMNS);
        for (let i = 0; i < slot.cells; i++) {
          const cell = `${slot.column + i},${slot.row}`;
          expect(taken.has(cell), `${sheet} ${cell}`).toBe(false);
          taken.add(cell);
        }
      }
    }
    expect([...seen].sort()).toEqual([...EFFECT_IDS].sort());
  });
});
