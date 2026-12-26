/**
 * The campaign map. A drop-in `assets/overworld/map.jpg` (or `.png`, 960×720, drawn at 480×360) replaces the procedural
 * city; the road, nodes and hero are always drawn on top so the art only needs the scenery.
 */
import { VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { MAP_NODES } from '../engine/overworld';
import { isStageUnlocked } from '../engine/progress';
import { FINAL_STAGE, STAGES } from '../engine/stages';
import type { CharacterId, SaveData } from '../engine/types';
import { PALETTES } from './backdropArt';
import { CELL, cellOrigin, PLAYER_FRAME } from './sheets';
import { customAssetUrl, type SpriteBank } from './spriteBank';

/** Painted scenery has no transparency, so a JPEG is fine (and much lighter); a PNG works too. */
export const MAP_PATH = customAssetUrl('overworld/map.jpg') ? 'overworld/map.jpg' : 'overworld/map.png';
export const MAP_SIZE = { width: VIEW_WIDTH * 2, height: VIEW_HEIGHT * 2 } as const;

const HERO_SIZE = 46;
const NODE_R = 10;

export type MapScene = {
  save: SaveData;
  node: number;
  heroX: number;
  heroY: number;
  heroId: CharacterId;
  facing: 1 | -1;
  /** 0 standing, (0, 1) mid-hop. */
  hop: number;
  t: number;
  reducedMotion: boolean;
};

/** A tiny deterministic hash so the procedural skyline is the same every frame. */
const noise = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** The procedural city: a district per stage in its biome colours, the road between them, the tower. */
export function paintMapScenery(ctx: CanvasRenderingContext2D) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  sky.addColorStop(0, '#0b1023');
  sky.addColorStop(1, '#1c1917');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // Yvolanda's green haze over the north.
  const haze = ctx.createRadialGradient(380, 60, 10, 380, 60, 220);
  haze.addColorStop(0, '#a3e63555');
  haze.addColorStop(1, '#a3e63500');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  STAGES.forEach((stage, i) => {
    const p = PALETTES[stage.id];
    const { x, y } = MAP_NODES[i];
    ctx.fillStyle = `${p.ground}cc`;
    ctx.beginPath();
    ctx.ellipse(x, y - 14, 58, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    if (i === FINAL_STAGE) return;
    // A few blocks of the district's skyline behind the node.
    for (let b = 0; b < 6; b++) {
      const bx = x - 50 + b * 17 + noise(i * 10 + b) * 6;
      const h = 14 + noise(i * 31 + b) * 26;
      const by = y - 22 - Math.abs(b - 2.5) * -2;
      ctx.fillStyle = b % 2 ? p.far : p.mid;
      ctx.fillRect(bx, by - h, 13, h);
      ctx.fillStyle = `${p.glow}99`;
      for (let w = 0; w < h / 8 - 1; w++)
        if (noise(i * 97 + b * 7 + w) > 0.45) ctx.fillRect(bx + 4, by - h + 4 + w * 8, 3, 3);
    }
  });

  // The tower.
  const top = MAP_NODES[FINAL_STAGE];
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.moveTo(top.x - 22, top.y - 14);
  ctx.lineTo(top.x - 12, top.y - 86);
  ctx.lineTo(top.x + 12, top.y - 86);
  ctx.lineTo(top.x + 22, top.y - 14);
  ctx.fill();
  ctx.fillStyle = '#a3e635';
  for (let w = 0; w < 6; w++) ctx.fillRect(top.x - 3, top.y - 78 + w * 10, 6, 4);
}

function paintRoad(ctx: CanvasRenderingContext2D) {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(MAP_NODES[0].x - 40, MAP_NODES[0].y + 10);
    for (const { x, y } of MAP_NODES) ctx.lineTo(x, y);
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  path();
  ctx.strokeStyle = '#0c0a09';
  ctx.lineWidth = 15;
  ctx.stroke();
  path();
  ctx.strokeStyle = '#44403c';
  ctx.lineWidth = 11;
  ctx.stroke();
  path();
  ctx.setLineDash([6, 7]);
  ctx.strokeStyle = '#facc15aa';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);
}

function paintLock(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.strokeStyle = '#d4d4d8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y - 2, 3, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#d4d4d8';
  ctx.fillRect(x - 4, y - 2, 8, 6);
}

function paintNode(ctx: CanvasRenderingContext2D, scene: MapScene, i: number) {
  const { x, y } = MAP_NODES[i];
  const open = isStageUnlocked(scene.save, i);
  const cleared = scene.save.clearedStages.includes(i);
  const cy = y - 4;
  ctx.fillStyle = '#00000088';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, NODE_R + 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (open && !cleared) {
    const pulse = scene.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(scene.t * 4);
    ctx.strokeStyle = `rgba(45, 212, 191, ${0.35 + pulse * 0.5})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, cy, NODE_R + 3 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = !open ? '#3f3f46' : cleared ? '#f59e0b' : i === FINAL_STAGE ? '#a3e635' : '#14b8a6';
  ctx.strokeStyle = '#0c0a09';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, cy, NODE_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!open) paintLock(ctx, x, cy);
  else {
    ctx.fillStyle = cleared ? '#451a03' : '#042f2e';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cleared ? '★' : String(i + 1), x, cy + 1);
  }
  if (i === scene.node) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, cy, NODE_R + 1, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function paintHero(ctx: CanvasRenderingContext2D, scene: MapScene, bank: SpriteBank) {
  const sheet = bank.get({ kind: 'player', id: scene.heroId }).canvas;
  const hopping = scene.hop > 0;
  const lift = hopping ? Math.sin(Math.PI * scene.hop) * 16 : 0;
  const frame = hopping ? PLAYER_FRAME.run1 : PLAYER_FRAME.idle;
  const { x: sx, y: sy } = cellOrigin('player', frame);
  ctx.save();
  ctx.translate(scene.heroX, scene.heroY - 10 - lift);
  ctx.scale(scene.facing, 1);
  ctx.drawImage(sheet, sx, sy, CELL, CELL, -HERO_SIZE / 2, -HERO_SIZE, HERO_SIZE, HERO_SIZE);
  ctx.restore();
}

let scenery: { canvas: HTMLCanvasElement; custom: boolean } | null = null;

/** The map's scenery, cached: the drop-in image when present, the procedural city otherwise. */
function mapScenery(bank: SpriteBank): HTMLCanvasElement {
  const custom = bank.prop(MAP_PATH);
  if (custom) return custom;
  if (!scenery) {
    const canvas = document.createElement('canvas');
    canvas.width = VIEW_WIDTH;
    canvas.height = VIEW_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (ctx) paintMapScenery(ctx);
    scenery = { canvas, custom: false };
  }
  return scenery.canvas;
}

export function drawOverworld(ctx: CanvasRenderingContext2D, scene: MapScene, bank: SpriteBank) {
  ctx.drawImage(mapScenery(bank), 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  paintRoad(ctx);
  for (let i = 0; i <= FINAL_STAGE; i++) paintNode(ctx, scene, i);
  paintHero(ctx, scene, bank);
}
