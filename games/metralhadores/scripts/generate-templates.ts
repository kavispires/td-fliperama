/**
 * Writes Metralhadores' labeled #FF00FF sprite-sheet templates (one per friend sheet, mutant and mini-boss,
 * since hitboxes differ), one 960×720 guide per stage backdrop, the pickups row, the guns, the three attack-effect sheets and the campaign map. Run with `yarn templates:metralhadores`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { BOSSES } from '../src/engine/bosses';
import { VIEW_HEIGHT, VIEW_WIDTH } from '../src/engine/constants';
import { ENEMIES } from '../src/engine/enemies';
import { MAP_NODES } from '../src/engine/overworld';
import { STAGES } from '../src/engine/stages';
import type { BossId, EnemyKind } from '../src/engine/types';
import { EFFECT_SHEET_IDS, effectSheetSize } from '../src/renderer/effects';
import { MAP_SIZE, paintMapScenery } from '../src/renderer/mapScenery';
import type { Ctx2D } from '../src/renderer/procedural';
import { paintGunSheet, paintPickupSheet } from '../src/renderer/procedural';
import { GUN_SHEET, PICKUP_SHEET, type SheetKey, sheetRows, sheetSize } from '../src/renderer/sheets';
import {
  paintEffectSheetTemplate,
  paintGhost,
  paintGunTemplate,
  paintPickupTemplate,
  paintStageTemplate,
  paintTemplate,
  STAGE_TEMPLATE_SCALE,
  templatePath,
} from '../src/renderer/templates';

const here = dirname(fileURLToPath(import.meta.url));

const keys: SheetKey[] = [
  { kind: 'player', id: 'flaviane' },
  ...(Object.keys(ENEMIES) as EnemyKind[]).map((id): SheetKey => ({ kind: 'enemy', id })),
  ...(Object.keys(BOSSES) as BossId[]).map((id): SheetKey => ({ kind: 'boss', id })),
];

for (const key of keys) {
  const { width, height } = sheetSize(key.kind, sheetRows(key));
  const ghost = createCanvas(width, height);
  paintGhost(ghost.getContext('2d') as unknown as Ctx2D, key);
  const canvas = createCanvas(width, height);
  paintTemplate(canvas.getContext('2d') as unknown as Ctx2D, key, ghost as unknown as CanvasImageSource);
  const out = resolve(here, '../assets', templatePath(key));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, canvas.toBuffer('image/png'));
  console.log(`Wrote ${out}`);
}

for (const stage of STAGES) {
  const canvas = createCanvas(VIEW_WIDTH * STAGE_TEMPLATE_SCALE, VIEW_HEIGHT * STAGE_TEMPLATE_SCALE);
  paintStageTemplate(canvas.getContext('2d') as unknown as Ctx2D, stage.id);
  const out = resolve(here, '../assets/stages/_template', `${stage.id}.png`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, canvas.toBuffer('image/png'));
  console.log(`Wrote ${out}`);
}

{
  const ghost = createCanvas(PICKUP_SHEET.width, PICKUP_SHEET.height);
  paintPickupSheet(ghost.getContext('2d') as unknown as Ctx2D);
  const canvas = createCanvas(PICKUP_SHEET.width, PICKUP_SHEET.height);
  paintPickupTemplate(canvas.getContext('2d') as unknown as Ctx2D, ghost as unknown as CanvasImageSource);
  const out = resolve(here, '../assets/pickups/_template/pickups.png');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, canvas.toBuffer('image/png'));
  console.log(`Wrote ${out}`);
}

{
  const ghost = createCanvas(GUN_SHEET.width, GUN_SHEET.height);
  paintGunSheet(ghost.getContext('2d') as unknown as Ctx2D);
  const canvas = createCanvas(GUN_SHEET.width, GUN_SHEET.height);
  paintGunTemplate(canvas.getContext('2d') as unknown as Ctx2D, ghost as unknown as CanvasImageSource);
  const out = resolve(here, '../assets/guns/_template/guns.png');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, canvas.toBuffer('image/png'));
  console.log(`Wrote ${out}`);
}

for (const sheet of EFFECT_SHEET_IDS) {
  const { columns, rows } = effectSheetSize(sheet);
  const canvas = createCanvas(columns * 128, rows * 128);
  paintEffectSheetTemplate(canvas.getContext('2d') as unknown as Ctx2D, sheet);
  const out = resolve(here, '../assets/effects/_template', `${sheet}.png`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, canvas.toBuffer('image/png'));
  console.log(`Wrote ${out}`);
}

{
  // The campaign map at 2×: the procedural city as a guide, with the node spots the game draws on top.
  const canvas = createCanvas(MAP_SIZE.width, MAP_SIZE.height);
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  paintMapScenery(ctx as unknown as CanvasRenderingContext2D);
  ctx.globalAlpha = 0.85;
  MAP_NODES.forEach(({ x, y }, i) => {
    ctx.strokeStyle = '#ff00ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y - 4, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(`Stage ${i + 1}`, x - 16, y + 22);
  });
  const out = resolve(here, '../assets/overworld/_template/map.png');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, canvas.toBuffer('image/png'));
  console.log(`Wrote ${out}`);
}
