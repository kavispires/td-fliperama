/**
 * Writes the template for Flaviane's LIVE spokesperson-cam sprite sheet.
 * Run with `yarn templates:flaviane-mugs`, paint over the copy, then save it as
 * `assets/spokesperson/flaviane.png` to replace the procedural SVG cam.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { SPOKESPERSON_CELL, SPOKESPERSON_EXPRESSIONS } from '../src/art/spokespersonSheet';

const here = dirname(fileURLToPath(import.meta.url));

const HINTS: Record<(typeof SPOKESPERSON_EXPRESSIONS)[number], string> = {
  idle: 'smiling, mug up',
  combo: 'thumbs up / wink',
  miss: 'awkward grimace',
  frenzy: 'shouting, sparkles',
  one_star: 'panicked, sweating',
};

const cell = SPOKESPERSON_CELL;
const canvas = createCanvas(cell * SPOKESPERSON_EXPRESSIONS.length, cell);
const ctx = canvas.getContext('2d');

SPOKESPERSON_EXPRESSIONS.forEach((name, i) => {
  const x = i * cell;
  ctx.fillStyle = i % 2 === 0 ? '#fef9c3' : '#fde68a';
  ctx.fillRect(x, 0, cell, cell);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, 1, cell - 2, cell - 2);

  // Head-and-shoulders guide: the cam crops to a TV-style bust shot.
  ctx.strokeStyle = '#a16207';
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.ellipse(x + cell / 2, cell * 0.42, cell * 0.17, cell * 0.21, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + cell * 0.18, cell);
  ctx.quadraticCurveTo(x + cell * 0.22, cell * 0.68, x + cell / 2, cell * 0.66);
  ctx.quadraticCurveTo(x + cell * 0.78, cell * 0.68, x + cell * 0.82, cell);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#1f1206';
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`${i + 1}. ${name}`, x + cell / 2, 26);
  ctx.font = '13px sans-serif';
  ctx.fillText(HINTS[name], x + cell / 2, cell - 12);
});

const out = resolve(here, '../assets/spokesperson/_template/flaviane.png');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, canvas.toBuffer('image/png'));
console.log(`Wrote ${out}`);
