/**
 * Labeled `#FF00FF` drop-in templates: each cell shows a faint copy of the procedural art, the frame name,
 * the red floor guide (feet go here) and the dashed cyan hitbox the art should roughly fill.
 */
import { BOSSES } from '../engine/bosses';
import { FLOOR_Y, HEADROOM, PLAYER_HEIGHT, PLAYER_WIDTH, VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { ENEMIES } from '../engine/enemies';
import type { StageId } from '../engine/types';
import { BACKDROP_LAYERS, paintProceduralLayer } from './backdropArt';
import {
  EFFECTS,
  type EffectId,
  type EffectSheet,
  type EffectSpec,
  effectSheetSize,
  effectSlots,
  patchBand,
} from './effects';
import { type Ctx2D, paintBossSheet, paintEnemySheet, paintPlayerSheet } from './procedural';
import {
  CELL,
  cellOrigin,
  drawnFacingLeft,
  enemyCell,
  FOOT_PAD,
  FRAMES,
  GUN_FRAMES,
  GUN_PIVOT,
  GUN_SHEET,
  gunCell,
  PICKUP_FRAMES,
  PICKUP_SHEET,
  PLAYER_CELL,
  type SheetKey,
  sheetRows,
  sheetSize,
} from './sheets';

function hitbox(key: SheetKey): { w: number; h: number; cell: number } {
  if (key.kind === 'player') return { w: PLAYER_WIDTH, h: PLAYER_HEIGHT, cell: PLAYER_CELL };
  const spec = key.kind === 'enemy' ? ENEMIES[key.id] : BOSSES[key.id];
  const cell = enemyCell(spec.width, spec.height, key.kind === 'boss', sheetRows(key));
  return { w: spec.width, h: spec.height, cell };
}

/** Logical px the HUD covers at the top (hearts, bombs, score) and bottom (boss bar). */
const HUD_TOP = 34;
const HUD_BOTTOM = 22;

export function templatePath(key: SheetKey): string {
  const folder = key.kind === 'player' ? 'characters' : key.kind === 'enemy' ? 'enemies' : 'bosses';
  return key.kind === 'player' ? `${folder}/_template/player.png` : `${folder}/_template/${key.id}.png`;
}

/** The procedural sheet on its own (transparent) context, so its tints never touch the template's magenta. */
export function paintGhost(ctx: Ctx2D, key: SheetKey) {
  if (key.kind === 'player') paintPlayerSheet(ctx, key.id);
  else if (key.kind === 'enemy') paintEnemySheet(ctx, key.id);
  else paintBossSheet(ctx, key.id);
}

/** A labeled guide over `ghost`, a canvas holding `paintGhost`'s output for the same key. */
export function paintTemplate(ctx: Ctx2D, key: SheetKey, ghost: CanvasImageSource) {
  const rows = sheetRows(key);
  const cellH = CELL * rows;
  const { width, height } = sheetSize(key.kind, rows);
  ctx.fillStyle = '#FF00FF';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalAlpha = 0.3;
  FRAMES[key.kind].forEach((_, i) => {
    const { x, y } = cellOrigin(key.kind, i, rows);
    ctx.save();
    if (drawnFacingLeft(key, i)) {
      ctx.translate(x * 2 + CELL, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(ghost, x, y, CELL, cellH, x, y, CELL, cellH);
    ctx.restore();
  });
  ctx.restore();
  const box = hitbox(key);
  const scale = CELL / box.cell;
  const floor = cellH - FOOT_PAD;
  FRAMES[key.kind].forEach((frame, i) => {
    const { x: x0, y: y0 } = cellOrigin(key.kind, i, rows);
    ctx.strokeStyle = '#a000a0';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, CELL - 1, cellH - 1);
    const portrait = frame === 'portrait' || frame === 'portrait_sad';
    // Portraits fill their cell freely; lying-down frames have no standing hitbox.
    const flat = frame === 'down' || frame === 'remains';
    if (!portrait) {
      ctx.strokeStyle = '#ff2020';
      ctx.beginPath();
      ctx.moveTo(x0, y0 + floor + 0.5);
      ctx.lineTo(x0 + CELL, y0 + floor + 0.5);
      ctx.stroke();
    }
    if (!portrait && !flat) {
      ctx.strokeStyle = '#00e5ff';
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(
        x0 + CELL / 2 - (box.w * scale) / 2,
        y0 + floor - box.h * scale,
        box.w * scale,
        box.h * scale,
      );
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(frame, x0 + 4, y0 + 13);
  });
}

/**
 * The pickups guide (512×128): `ghost` holds `paintPickupSheet`'s output. Items stand on the red line at the
 * bottom of each cell.
 */
export function paintPickupTemplate(ctx: Ctx2D, ghost: CanvasImageSource) {
  ctx.fillStyle = '#FF00FF';
  ctx.fillRect(0, 0, PICKUP_SHEET.width, PICKUP_SHEET.height);
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.drawImage(ghost, 0, 0);
  ctx.restore();
  PICKUP_FRAMES.forEach((frame, i) => {
    const x0 = i * CELL;
    ctx.strokeStyle = '#a000a0';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 + 0.5, 0.5, CELL - 1, CELL - 1);
    ctx.strokeStyle = '#ff2020';
    ctx.beginPath();
    ctx.moveTo(x0, CELL - 1.5);
    ctx.lineTo(x0 + CELL, CELL - 1.5);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(frame, x0 + 4, 14);
  });
}

/**
 * The guns guide (512×384): `ghost` holds `paintGunSheet`'s output. Each gun cell marks the hand (red cross)
 * and the barrel line (cyan) running right from it; each muzzle-flash cell marks its centre.
 */
export function paintGunTemplate(ctx: Ctx2D, ghost: CanvasImageSource) {
  ctx.fillStyle = '#FF00FF';
  ctx.fillRect(0, 0, GUN_SHEET.width, GUN_SHEET.height);
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.drawImage(ghost, 0, 0);
  ctx.restore();
  for (const frame of GUN_FRAMES) {
    const { x: x0, y: y0 } = gunCell(frame);
    ctx.strokeStyle = '#a000a0';
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, CELL - 1, CELL - 1);
    const flash = frame.startsWith('muzzle');
    const px = x0 + (flash ? 0.5 : GUN_PIVOT.x) * CELL;
    const py = y0 + GUN_PIVOT.y * CELL;
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(flash ? x0 : px, py + 0.5);
    ctx.lineTo(x0 + CELL, py + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ff2020';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - 6, py);
    ctx.lineTo(px + 6, py);
    ctx.moveTo(px, py - 6);
    ctx.lineTo(px, py + 6);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(frame, x0 + 4, y0 + 14);
  }
}

/** Stage layers are authored at 2× the 480×360 view. */
export const STAGE_TEMPLATE_SCALE = 2;

/**
 * A stage guide at 960×720: the procedural layers composited, with the floor (red), the top of the playfield
 * (blue) and the HUD bands (shaded) marked.
 */
export function paintStageTemplate(ctx: Ctx2D, id: StageId) {
  const k = STAGE_TEMPLATE_SCALE;
  ctx.save();
  ctx.scale(k, k);
  for (const layer of BACKDROP_LAYERS) paintProceduralLayer(ctx, id, layer);
  ctx.restore();
  const width = VIEW_WIDTH * k;
  const line = (y: number, color: string, label: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(label, 10, y - 6);
  };
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(0, 0, width, HUD_TOP * k);
  ctx.fillRect(0, (VIEW_HEIGHT - HUD_BOTTOM) * k, width, HUD_BOTTOM * k);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(`${id}: HUD covers this band`, 10, 24);
  line(HEADROOM * k, '#38bdf8', 'playfield top (fliers reach up here)');
  line((FLOOR_Y + HEADROOM) * k, '#ff2020', 'floor: feet stand here');
}

/** The names of an effect template's cells. */
export function effectCellNames(id: EffectId): string[] {
  const spec = EFFECTS[id];
  if (spec.kind === 'strip') return ['start', 'middle (repeats)', 'end'];
  if (id === 'snap_trap_set') return ['open', 'shut'];
  return spec.frames === 2 ? ['frame 1', 'frame 2'] : [id];
}

/**
 * An effects sheet's guide (4 columns of 128×128 cells): each effect's cells are labeled with its name. Shots
 * mark the hitbox (dashed cyan) and which way the art points; floor and melee patches mark the band the game
 * uses; strips label start, middle and end. Unused cells are crossed out.
 */
export function paintEffectSheetTemplate(ctx: Ctx2D, sheet: EffectSheet) {
  const { columns, rows } = effectSheetSize(sheet);
  ctx.fillStyle = '#FF00FF';
  ctx.fillRect(0, 0, columns * CELL, rows * CELL);
  const taken = new Set<string>();
  for (const slot of effectSlots(sheet)) {
    const spec = EFFECTS[slot.id];
    const names = effectCellNames(slot.id);
    for (let i = 0; i < slot.cells; i++) {
      taken.add(`${slot.column + i},${slot.row}`);
      paintEffectCell(ctx, (slot.column + i) * CELL, slot.row * CELL, slot.id, spec, names[i], i === 0);
    }
  }
  // Cells no effect uses yet.
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++) {
      if (taken.has(`${column},${row}`)) continue;
      const x0 = column * CELL;
      const y0 = row * CELL;
      ctx.strokeStyle = '#a000a0';
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, CELL - 1, CELL - 1);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + CELL, y0 + CELL);
      ctx.moveTo(x0 + CELL, y0);
      ctx.lineTo(x0, y0 + CELL);
      ctx.stroke();
    }
}

function paintEffectCell(
  ctx: Ctx2D,
  x0: number,
  y0: number,
  id: EffectId,
  spec: EffectSpec,
  name: string,
  first: boolean,
) {
  const arrow = (x: number, y: number, down = false) => {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (down) {
      ctx.moveTo(x, y - 14);
      ctx.lineTo(x, y + 14);
      ctx.moveTo(x - 5, y + 8);
      ctx.lineTo(x, y + 14);
      ctx.lineTo(x + 5, y + 8);
    } else {
      ctx.moveTo(x - 14, y);
      ctx.lineTo(x + 14, y);
      ctx.moveTo(x + 8, y - 5);
      ctx.lineTo(x + 14, y);
      ctx.lineTo(x + 8, y + 5);
    }
    ctx.stroke();
  };
  ctx.strokeStyle = first ? '#ffffff' : '#a000a0';
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, CELL - 1, CELL - 1);
  ctx.strokeStyle = '#00e5ff';
  ctx.setLineDash([3, 3]);
  if (spec.kind === 'shot') {
    // The hitbox's larger side spans 1/scale of the cell.
    const r = CELL / (spec.scale ?? 1.6) / 2;
    ctx.beginPath();
    ctx.arc(x0 + CELL / 2, y0 + CELL / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  } else if (spec.kind === 'patch') {
    const band = patchBand(CELL, spec.aspect, spec.anchor);
    ctx.strokeRect(x0 + band.x + 0.5, y0 + band.y + 0.5, band.w - 1, band.h - 1);
  }
  ctx.setLineDash([]);
  if (spec.kind !== 'shot' && spec.anchor === 'floor') {
    ctx.strokeStyle = '#ff2020';
    ctx.beginPath();
    ctx.moveTo(x0, y0 + CELL - 1.5);
    ctx.lineTo(x0 + CELL, y0 + CELL - 1.5);
    ctx.stroke();
  }
  if (spec.kind === 'shot' && (spec.turn === 'aim' || spec.turn === 'face'))
    arrow(x0 + CELL - 22, y0 + CELL - 14);
  if (spec.kind === 'strip') {
    if (spec.axis === 'x') arrow(x0 + CELL - 22, y0 + 40);
    else arrow(x0 + CELL - 16, y0 + CELL / 2, true);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(id, x0 + 4, y0 + 13);
  if (name !== id) ctx.fillText(name, x0 + 4, y0 + 26);
  if (spec.kind === 'shot' && spec.turn === 'spin') ctx.fillText('spins', x0 + 4, y0 + CELL - 6);
}
