/** The procedural campaign city, kept free of Vite-only imports so the template script can paint it too. */
import { VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import { MAP_NODES } from '../engine/overworld';
import { FINAL_STAGE, STAGES } from '../engine/stages';
import { PALETTES } from './backdropArt';

export const MAP_SIZE = { width: VIEW_WIDTH * 2, height: VIEW_HEIGHT * 2 } as const;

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
