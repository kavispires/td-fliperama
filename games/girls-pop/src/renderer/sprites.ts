import {
  ARENA_BOTTOM,
  ARENA_TOP,
  FREEZE_WARNING,
  LADDER_WIDTH,
  PICKUP_BLINK,
  PICKUP_SIZE,
  SKY_HEIGHT,
} from '../engine/constants';

/** Full arena canvas height, frame included. */
const VIEW_H = ARENA_BOTTOM + 8;

import type {
  Balloon,
  BalloonColor,
  Block,
  Ladder,
  Pickup,
  PickupType,
  Player,
  Projectile,
  Theme,
} from '../engine/types';

type Ctx = CanvasRenderingContext2D;

export const BALLOON_PALETTE: Record<BalloonColor, { base: string; dark: string; light: string }> = {
  red: { base: '#ff4d6d', dark: '#a4133c', light: '#ffd6de' },
  blue: { base: '#4cc9f0', dark: '#1b5fa8', light: '#e0f7ff' },
  green: { base: '#5ee07a', dark: '#1a7f37', light: '#ddffe2' },
  gold: { base: '#ffd166', dark: '#b7791f', light: '#fff8dc' },
};

export interface ThemePalette {
  sky: [string, string, string];
  far: string;
  mid: string;
  near: string;
  glow: string;
  stone: [string, string];
  frame: string;
  accent: string;
}

export const THEMES: Record<Theme, ThemePalette> = {
  sunset: {
    sky: ['#2b1650', '#d9576b', '#ffc37a'],
    far: '#a2486a',
    mid: '#6b2f5a',
    near: '#3a1a3f',
    glow: '#ffe29a',
    stone: ['#8a5a7a', '#4a2848'],
    frame: '#251238',
    accent: '#ff9e7a',
  },
  night: {
    sky: ['#05071c', '#16205a', '#3b3d8c'],
    far: '#26306e',
    mid: '#1a1f4f',
    near: '#0d1030',
    glow: '#dfe8ff',
    stone: ['#46508f', '#232a5a'],
    frame: '#0a0c26',
    accent: '#8ea2ff',
  },
  temple: {
    sky: ['#2f7f8c', '#8fd0bf', '#f2e4b4'],
    far: '#7aa59a',
    mid: '#5b7f6f',
    near: '#3c5246',
    glow: '#fff7d6',
    stone: ['#b59a72', '#6e5634'],
    frame: '#2b2a22',
    accent: '#ffd38a',
  },
  glacier: {
    sky: ['#3d7fc4', '#a8dcff', '#eefaff'],
    far: '#c6e6fb',
    mid: '#90c6ea',
    near: '#5d9cc9',
    glow: '#ffffff',
    stone: ['#cfeaff', '#7fb3dc'],
    frame: '#1a3e62',
    accent: '#bdf0ff',
  },
  city: {
    sky: ['#120b33', '#5b1f73', '#ff5f9e'],
    far: '#3a1a63',
    mid: '#261247',
    near: '#140a2a',
    glow: '#ffb3d9',
    stone: ['#5d4b9a', '#2c2260'],
    frame: '#0d0820',
    accent: '#ff5f9e',
  },
  beach: {
    sky: ['#2f8fdc', '#9fe0ff', '#fff2c8'],
    far: '#5fb6b0',
    mid: '#2ec4d6',
    near: '#f2d49b',
    glow: '#fff4b0',
    stone: ['#ecd09a', '#a8814a'],
    frame: '#0f4c6b',
    accent: '#7ff0ff',
  },
  desert: {
    sky: ['#3b1f4a', '#e0794a', '#ffd08a'],
    far: '#b5603e',
    mid: '#c9803f',
    near: '#7f4326',
    glow: '#ffe0a0',
    stone: ['#e0a868', '#8a5a2e'],
    frame: '#2a1422',
    accent: '#ffb070',
  },
  carnival: {
    sky: ['#140a3a', '#3d1f7a', '#8a4fb8'],
    far: '#3a2070',
    mid: '#2a1556',
    near: '#180b36',
    glow: '#ffd6f5',
    stone: ['#c06bd8', '#5a2a7a'],
    frame: '#120828',
    accent: '#ff7ae0',
  },
  forest: {
    sky: ['#0b2a1e', '#1f5a3c', '#6fae7a'],
    far: '#2a6a48',
    mid: '#1d4a33',
    near: '#0f2e20',
    glow: '#e6ffb0',
    stone: ['#7a9a5a', '#3d5a2e'],
    frame: '#0a1f14',
    accent: '#b8ff7a',
  },
  volcano: {
    sky: ['#1a0508', '#7a1a10', '#ff7a2a'],
    far: '#4a1010',
    mid: '#2e0b0b',
    near: '#160404',
    glow: '#ffb060',
    stone: ['#6a4a44', '#2a1818'],
    frame: '#140404',
    accent: '#ff8a3a',
  },
  cosmos: {
    sky: ['#02010c', '#0c0a2e', '#2a1a5a'],
    far: '#1a1450',
    mid: '#120e3a',
    near: '#080624',
    glow: '#c9f7ff',
    stone: ['#6a7ad8', '#2a2a6a'],
    frame: '#05041a',
    accent: '#7df9ff',
  },
};

/** Themes added by the Encore and Superstar Tours; each paints its own scenery. */
const TOUR_THEMES = new Set<Theme>(['beach', 'desert', 'carnival', 'forest', 'volcano', 'cosmos']);

/** Deterministic pseudo-random for decorative layouts (not game logic). */
function hash(n: number): number {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function silhouette(
  ctx: Ctx,
  color: string,
  baseY: number,
  seed: number,
  draw: (x: number, i: number) => void,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 208);
  for (let i = 0, x = -10; x < 400; i++) {
    draw(x, seed + i);
    x += 24 + hash(seed + i) * 40;
  }
  ctx.lineTo(400, baseY);
  ctx.lineTo(400, 208);
  ctx.closePath();
  ctx.fill();
}

/**
 * Static backdrop for a theme, drawn once into a cache canvas. The scenery is painted for a 208 px tall
 * screen and sits on the floor; the sky above it stretches over the extra `SKY_HEIGHT`.
 */
export function drawBackdrop(ctx: Ctx, theme: Theme): void {
  const p = THEMES[theme];
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, p.sky[0]);
  sky.addColorStop(0.7, p.sky[1]);
  sky.addColorStop(1, p.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 384, VIEW_H);

  if (theme === 'night' || theme === 'city' || theme === 'carnival' || theme === 'cosmos') {
    for (let i = 0; i < (theme === 'cosmos' ? 90 : 40); i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.25 + hash(i + 300) * 0.6})`;
      const s = hash(i + 309) < 0.15 ? 1.4 : 0.8;
      ctx.fillRect(hash(i + 301) * 384, hash(i + 302) * SKY_HEIGHT, s, s);
    }
  }

  ctx.save();
  ctx.translate(0, SKY_HEIGHT);
  drawScenery(ctx, theme);
  ctx.restore();
}

function drawScenery(ctx: Ctx, theme: Theme): void {
  const p = THEMES[theme];
  if (TOUR_THEMES.has(theme)) {
    drawTourScenery(ctx, theme, p);
    return;
  }

  const orbX = theme === 'night' ? 300 : theme === 'city' ? 192 : 90;
  const orbY = theme === 'city' ? 150 : 60;
  const orb = ctx.createRadialGradient(orbX, orbY, 0, orbX, orbY, 90);
  orb.addColorStop(0, `${p.glow}ee`);
  orb.addColorStop(0.18, `${p.glow}aa`);
  orb.addColorStop(0.22, `${p.glow}44`);
  orb.addColorStop(1, `${p.glow}00`);
  ctx.fillStyle = orb;
  ctx.fillRect(0, -SKY_HEIGHT, 384, VIEW_H);

  if (theme === 'night' || theme === 'city') {
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.25 + hash(i) * 0.6})`;
      const s = hash(i + 9) < 0.15 ? 1.4 : 0.8;
      ctx.fillRect(hash(i + 1) * 384, hash(i + 2) * 120, s, s);
    }
  }

  if (theme === 'city') {
    ctx.strokeStyle = '#ff5f9e55';
    ctx.lineWidth = 0.6;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 150 + i * i * 1.2);
      ctx.lineTo(384, 150 + i * i * 1.2);
      ctx.stroke();
    }
  }

  // Far layer.
  silhouette(ctx, p.far, 140, 1, (x, i) => {
    if (theme === 'city') {
      const h = 50 + hash(i) * 70;
      ctx.lineTo(x, 208 - h);
      ctx.lineTo(x + 22, 208 - h);
    } else if (theme === 'glacier') {
      ctx.lineTo(x + 14, 208 - 70 - hash(i) * 60);
      ctx.lineTo(x + 30, 150);
    } else {
      ctx.quadraticCurveTo(x + 18, 120 - hash(i) * 40, x + 36, 140);
    }
  });

  // Mid layer: themed landmarks.
  silhouette(ctx, p.mid, 168, 20, (x, i) => {
    const r = hash(i);
    if (theme === 'temple') {
      const w = 12 + r * 6;
      const h = 60 + r * 55;
      ctx.lineTo(x, 168);
      ctx.lineTo(x + 2, 208 - h + 10);
      ctx.quadraticCurveTo(x + w / 2, 208 - h - 6, x + w - 2, 208 - h + 10);
      ctx.lineTo(x + w, 168);
    } else if (theme === 'sunset') {
      ctx.lineTo(x, 170);
      ctx.lineTo(x + 6, 150 - r * 20);
      ctx.lineTo(x + 10, 120 - r * 30);
      ctx.lineTo(x + 14, 150 - r * 20);
      ctx.lineTo(x + 20, 170);
    } else if (theme === 'city') {
      const h = 40 + r * 60;
      ctx.lineTo(x, 208 - h);
      ctx.lineTo(x + 18, 208 - h);
      ctx.lineTo(x + 18, 175);
    } else {
      ctx.lineTo(x + 12, 160 - r * 40);
      ctx.lineTo(x + 26, 172);
    }
  });

  if (theme === 'city') {
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = hash(i + 40) < 0.5 ? '#ffd16688' : '#7df9ff66';
      ctx.fillRect(hash(i + 41) * 384, 120 + hash(i + 42) * 70, 1.2, 1.6);
    }
  }

  // Near layer.
  silhouette(ctx, p.near, 188, 50, (x, i) => {
    ctx.quadraticCurveTo(x + 15, 176 - hash(i) * 14, x + 30, 188);
  });

  const haze = ctx.createLinearGradient(0, 150, 0, 208);
  haze.addColorStop(0, `${p.sky[2]}00`);
  haze.addColorStop(1, `${p.sky[2]}55`);
  ctx.fillStyle = haze;
  ctx.fillRect(0, 150, 384, 58);
}

export function drawClouds(ctx: Ctx, theme: Theme, time: number): void {
  if (theme === 'forest' || theme === 'volcano') {
    drawMotes(ctx, theme, time);
    return;
  }
  if (theme === 'city' || theme === 'carnival' || theme === 'cosmos') return;
  ctx.save();
  ctx.globalAlpha = theme === 'night' ? 0.08 : 0.22;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) {
    const x = ((hash(i + 70) * 480 + time * (4 + i * 2)) % 480) - 60;
    const y = 24 + hash(i + 71) * (60 + SKY_HEIGHT);
    ctx.beginPath();
    ctx.ellipse(x, y, 34, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 14, y - 3, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Arena border: dark glass bricks with a lit inner edge. A conveyor floor shows its belt. */
export function drawFrame(ctx: Ctx, theme: Theme, iceFloor: boolean, conveyorFloor = 0, time = 0): void {
  const p = THEMES[theme];
  ctx.fillStyle = p.frame;
  ctx.fillRect(0, 0, 384, 8);
  ctx.fillRect(0, 0, 8, VIEW_H);
  ctx.fillRect(376, 0, 8, VIEW_H);
  ctx.fillRect(0, ARENA_BOTTOM, 384, 8);
  ctx.fillStyle = `${p.accent}33`;
  for (let x = 0; x < 384; x += 24) {
    ctx.fillRect(x + 1, 1, 22, 2);
    ctx.fillRect(x + 1, ARENA_BOTTOM + 1, 22, 2);
  }
  for (let y = 8; y < ARENA_BOTTOM; y += 24) {
    ctx.fillRect(1, y + 1, 2, 22);
    ctx.fillRect(377, y + 1, 2, 22);
  }
  ctx.strokeStyle = `${p.accent}aa`;
  ctx.lineWidth = 0.75;
  ctx.strokeRect(7.6, 7.6, 368.8, ARENA_BOTTOM - 8 + 0.8);
  if (iceFloor) {
    const ice = ctx.createLinearGradient(0, ARENA_BOTTOM, 0, VIEW_H);
    ice.addColorStop(0, '#f4fdff');
    ice.addColorStop(1, '#8fd3ff');
    ctx.fillStyle = ice;
    ctx.fillRect(8, ARENA_BOTTOM, 368, 8);
    ctx.fillStyle = '#ffffffaa';
    for (let x = 14; x < 376; x += 37) ctx.fillRect(x, ARENA_BOTTOM + 1.5, 12, 0.8);
  }
  if (conveyorFloor) drawBelt(ctx, 8, ARENA_BOTTOM, 368, 8, conveyorFloor, time, p.accent);
}

/** A conveyor belt: dark rubber with chevrons scrolling the way it pushes. */
function drawBelt(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  dir: number,
  time: number,
  accent: string,
) {
  ctx.save();
  ctx.fillStyle = '#26232e';
  ctx.fillRect(x, y, w, h);
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 1;
  const step = 8;
  const shift = (((time * 24 * dir) % step) + step) % step;
  for (let cx = x - step + shift; cx < x + w + step; cx += step) {
    ctx.beginPath();
    ctx.moveTo(cx - dir * 1.5, y + h * 0.25);
    ctx.lineTo(cx + dir * 1.5, y + h * 0.5);
    ctx.lineTo(cx - dir * 1.5, y + h * 0.75);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y, w, 0.6);
}

/** The rail a moving block slides along, drawn behind it. */
export function drawMoveTrack(ctx: Ctx, block: Block): void {
  const move = block.move;
  if (!move) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.setLineDash([1.5, 2.5]);
  ctx.beginPath();
  if (move.axis === 'x') {
    const y = block.y + block.h / 2;
    ctx.moveTo(move.originX + 2, y);
    ctx.lineTo(move.originX + move.span + block.w - 2, y);
  } else {
    const x = block.x + block.w / 2;
    ctx.moveTo(x, move.originY + 2);
    ctx.lineTo(x, move.originY + move.span + block.h - 2);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  const ends =
    move.axis === 'x'
      ? [
          [move.originX + 2, block.y + block.h / 2],
          [move.originX + move.span + block.w - 2, block.y + block.h / 2],
        ]
      : [
          [block.x + block.w / 2, move.originY + 2],
          [block.x + block.w / 2, move.originY + move.span + block.h - 2],
        ];
  for (const [ex, ey] of ends) {
    ctx.beginPath();
    ctx.arc(ex, ey, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Broken regenerating glass: a blinking wireframe that blinks faster right before it grows back. */
export function drawBrokenGlass(ctx: Ctx, block: Block, timer: number, time: number): void {
  const rate = timer < 1 ? 16 : 6;
  const alpha = 0.25 + (0.5 + Math.sin(time * rate) * 0.5) * 0.45;
  ctx.save();
  ctx.strokeStyle = `rgba(200, 250, 255, ${alpha})`;
  ctx.lineWidth = 0.8;
  ctx.setLineDash([2, 1.5]);
  ctx.strokeRect(block.x + 0.5, block.y + 0.5, block.w - 1, block.h - 1);
  ctx.restore();
}

/** Blinking arrow at the ceiling where a delayed balloon is about to drop in. */
export function drawDropWarning(ctx: Ctx, x: number, timer: number, time: number): void {
  if (Math.sin(time * 18) < -0.2 && timer > 0.4) return;
  ctx.save();
  ctx.fillStyle = '#ffd166';
  ctx.strokeStyle = '#7a3b00';
  ctx.lineWidth = 0.8;
  for (const dy of [0, 5]) {
    ctx.beginPath();
    ctx.moveTo(x - 5, ARENA_TOP + 3 + dy);
    ctx.lineTo(x + 5, ARENA_TOP + 3 + dy);
    ctx.lineTo(x, ARENA_TOP + 7 + dy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBlock(ctx: Ctx, block: Block, theme: Theme, time: number): void {
  const { x, y, w, h } = block;
  if (block.type === 'invisible' && !block.revealed) return;
  ctx.save();
  if (block.type === 'breakable') {
    const glass = ctx.createLinearGradient(x, y, x + w, y + h);
    glass.addColorStop(0, 'rgba(160, 240, 255, 0.55)');
    glass.addColorStop(1, 'rgba(80, 170, 255, 0.35)');
    ctx.fillStyle = glass;
    roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 1.5);
    ctx.fill();
    ctx.strokeStyle = '#d8fbff';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1;
    for (let sx = x + 4; sx < x + w; sx += 14) {
      ctx.beginPath();
      ctx.moveTo(sx, y + h - 1.5);
      ctx.lineTo(Math.min(sx + h, x + w - 1), y + 1.5);
      ctx.stroke();
    }
    if (block.hp < block.maxHp) {
      ctx.strokeStyle = 'rgba(20, 40, 80, 0.8)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.3, y);
      ctx.lineTo(x + w * 0.45, y + h * 0.6);
      ctx.lineTo(x + w * 0.38, y + h);
      ctx.moveTo(x + w * 0.45, y + h * 0.6);
      ctx.lineTo(x + w * 0.62, y + h * 0.4);
      ctx.stroke();
    }
  } else if (block.type === 'ice') {
    const ice = ctx.createLinearGradient(x, y, x, y + h);
    ice.addColorStop(0, '#f6feff');
    ice.addColorStop(1, '#7cc4f0');
    ctx.fillStyle = ice;
    roundRect(ctx, x, y, w, h, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(x + 2, y + 1, w - 4, 1);
  } else {
    const [light, dark] = THEMES[theme].stone;
    const stone = ctx.createLinearGradient(x, y, x, y + h);
    stone.addColorStop(0, light);
    stone.addColorStop(1, dark);
    ctx.fillStyle = stone;
    if (block.type === 'invisible') {
      ctx.globalAlpha = 0.65 + Math.sin(time * 6) * 0.15;
    }
    roundRect(ctx, x, y, w, h, 1.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x + 1, y + 0.5, w - 2, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let sx = x + 8; sx < x + w; sx += 8) ctx.fillRect(sx, y + 1.5, 0.5, h - 2);
    for (let sy = y + 8; sy < y + h; sy += 8) ctx.fillRect(x + 0.5, sy, w - 1, 0.5);
    if (block.type === 'invisible') {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = `rgba(255,255,255,${0.5 + Math.sin(time * 6) * 0.3})`;
      ctx.setLineDash([2, 2]);
      ctx.lineWidth = 0.8;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    }
  }
  ctx.restore();
  if (block.conveyor) drawBelt(ctx, x, y, w, Math.min(3, h), block.conveyor, time, THEMES[theme].accent);
}

export function drawLadder(ctx: Ctx, ladder: Ladder): void {
  const { x, top, bottom } = ladder;
  ctx.save();
  ctx.strokeStyle = '#f2c46d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + 2.5, top);
  ctx.lineTo(x + 2.5, bottom);
  ctx.moveTo(x + LADDER_WIDTH - 2.5, top);
  ctx.lineTo(x + LADDER_WIDTH - 2.5, bottom);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#d99a3e';
  for (let y = top + 4; y < bottom; y += 6) {
    ctx.beginPath();
    ctx.moveTo(x + 2.5, y);
    ctx.lineTo(x + LADDER_WIDTH - 2.5, y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBalloonShadow(ctx: Ctx, x: number, y: number, r: number): void {
  const height = ARENA_BOTTOM - (y + r);
  const spread = Math.max(0.25, 1 - height / 180);
  ctx.fillStyle = `rgba(0,0,0,${0.22 * spread})`;
  ctx.beginPath();
  ctx.ellipse(x, ARENA_BOTTOM - 1, r * 0.9 * spread + 2, 1.6 * spread + 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawBalloon(
  ctx: Ctx,
  balloon: Balloon,
  x: number,
  y: number,
  time: number,
  frozen: boolean,
): void {
  const r = balloon.radius;
  const palette = BALLOON_PALETTE[balloon.color];
  ctx.save();
  if (balloon.special !== 'none') {
    const pulse = 0.5 + Math.sin(time * 10) * 0.5;
    const halo = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.8);
    halo.addColorStop(0, `rgba(255, 220, 120, ${0.5 * pulse})`);
    halo.addColorStop(1, 'rgba(255, 220, 120, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  if (balloon.kind === 'hexagon') {
    drawHexagonBody(ctx, x, y, r, balloon.rotation, palette);
  } else {
    const body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    body.addColorStop(0, palette.light);
    body.addColorStop(0.35, palette.base);
    body.addColorStop(1, palette.dark);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = Math.max(0.5, r * 0.05);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.38, y - r * 0.45, r * 0.22, r * 0.13, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(x + r * 0.35, y + r * 0.4, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  if (balloon.armored) drawArmor(ctx, x, y, r, balloon.kind === 'hexagon' ? balloon.rotation : time * 0.6);
  if (balloon.special === 'clock') drawClockIcon(ctx, x, y, r * 0.55, '#7a4b00');
  if (balloon.special === 'star') drawStarIcon(ctx, x, y, r * 0.6, '#fffbe6');
  if (frozen) {
    ctx.fillStyle = 'rgba(180, 230, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHexagonBody(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  rotation: number,
  palette: { base: string; dark: string; light: string },
) {
  const points = Array.from({ length: 6 }, (_, i) => {
    const angle = rotation + (i * Math.PI) / 3;
    return [x + Math.cos(angle) * r, y + Math.sin(angle) * r] as const;
  });
  const body = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  body.addColorStop(0, palette.light);
  body.addColorStop(0.45, palette.base);
  body.addColorStop(1, palette.dark);
  ctx.fillStyle = body;
  ctx.beginPath();
  for (const [i, [px, py]] of points.entries()) {
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(0.5, r * 0.06);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  for (const [px, py] of points) {
    ctx.moveTo(x, y);
    ctx.lineTo(px, py);
  }
  ctx.stroke();
}

/** Metallic rim with rivets and a sliding shine. */
function drawArmor(ctx: Ctx, x: number, y: number, r: number, spin: number) {
  const rim = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  rim.addColorStop(0, '#ffffff');
  rim.addColorStop(0.35, '#c9d2dc');
  rim.addColorStop(0.65, '#6e7a88');
  rim.addColorStop(1, '#e6ecf2');
  ctx.strokeStyle = rim;
  ctx.lineWidth = Math.max(1.2, r * 0.2);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#4a5562';
  const rivets = r > 10 ? 8 : 6;
  for (let i = 0; i < rivets; i++) {
    const a = spin + (i * Math.PI * 2) / rivets;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9, Math.max(0.5, r * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = Math.max(0.6, r * 0.08);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.9, -2.4, -1.6);
  ctx.stroke();
}

function drawClockIcon(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.6, r * 0.18);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - r * 0.7);
  ctx.moveTo(x, y);
  ctx.lineTo(x + r * 0.5, y);
  ctx.stroke();
}

function drawStarIcon(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawProjectile(ctx: Ctx, projectile: Projectile, time: number): void {
  ctx.save();
  if (projectile.kind === 'bullet') {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255, 200, 90, 0.35)';
    ctx.beginPath();
    ctx.ellipse(
      projectile.x,
      projectile.tipY,
      2.6,
      4.5,
      Math.atan2(projectile.vx, -projectile.vy),
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.fillStyle = '#fff4d0';
    ctx.beginPath();
    ctx.ellipse(
      projectile.x,
      projectile.tipY,
      1,
      2.6,
      Math.atan2(projectile.vx, -projectile.vy),
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
    return;
  }
  const { x, tipY, baseY } = projectile;
  const grapple = projectile.kind === 'grapple';
  const color = grapple ? '#ffd166' : '#7df9ff';
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = grapple ? 'rgba(255, 209, 102, 0.3)' : 'rgba(125, 249, 255, 0.3)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x, tipY);
  ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (grapple) {
    ctx.moveTo(x - 0.8, baseY);
    ctx.lineTo(x - 0.8, tipY);
    ctx.moveTo(x + 0.8, baseY);
    ctx.lineTo(x + 0.8, tipY);
  } else {
    const phase = time * 40;
    ctx.moveTo(x, baseY);
    for (let y = baseY; y > tipY + 3; y -= 3) {
      ctx.lineTo(x + Math.sin(y * 0.9 + phase) * 1.2, y);
    }
    ctx.lineTo(x, tipY + 3);
  }
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  if (grapple) {
    ctx.moveTo(x - 3.5, tipY + 4);
    ctx.lineTo(x, tipY);
    ctx.lineTo(x + 3.5, tipY + 4);
    ctx.lineTo(x + 2, tipY + 4);
    ctx.lineTo(x, tipY + 2);
    ctx.lineTo(x - 2, tipY + 4);
  } else {
    ctx.moveTo(x, tipY);
    ctx.lineTo(x - 2.5, tipY + 5);
    ctx.lineTo(x + 2.5, tipY + 5);
  }
  ctx.closePath();
  ctx.fill();
  if (grapple && projectile.anchored && projectile.anchorTimer < 1) {
    ctx.globalAlpha = Math.sin(time * 30) > 0 ? 0.4 : 0;
    ctx.fillRect(x - 2, tipY, 4, baseY - tipY);
  }
  ctx.restore();
}

export function drawPlayer(ctx: Ctx, player: Player, x: number, y: number, time: number): void {
  ctx.save();
  if (player.invulnTimer > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  const f = player.facing;
  const climbing = player.state === 'climb';
  const shooting = player.state === 'shoot' || player.shootLockTimer > 0 || player.spraying;
  const hit = player.state === 'hit';
  const running = player.state === 'run';
  const step = running ? Math.sin(time * 18) : 0;
  const climbStep = climbing ? Math.sin(y * 0.5) : 0;

  ctx.translate(x, y);
  if (hit) {
    ctx.rotate(-0.5 * f);
    ctx.translate(-4 * f, -2);
  }

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, -0.5, 7, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs.
  ctx.fillStyle = '#26315f';
  roundRect(ctx, -5 + step * 1.2, -8, 4, 8, 1.5);
  ctx.fill();
  roundRect(ctx, 1 - step * 1.2, -8, 4, 8, 1.5);
  ctx.fill();
  ctx.fillStyle = '#ff7b54';
  roundRect(ctx, -6 + step * 1.2, -2.2, 5.5, 2.4, 1);
  ctx.fill();
  roundRect(ctx, 0.5 - step * 1.2, -2.2, 5.5, 2.4, 1);
  ctx.fill();

  // Body.
  const suit = ctx.createLinearGradient(-7, -20, 7, -7);
  suit.addColorStop(0, '#5aa9ff');
  suit.addColorStop(1, '#2b5fd9');
  ctx.fillStyle = suit;
  roundRect(ctx, -7, -19, 14, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-7, -10.5, 14, 1.6);

  // Arms.
  ctx.strokeStyle = '#3d7cf0';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (climbing) {
    ctx.moveTo(-5, -16);
    ctx.lineTo(-6, -23 - climbStep * 2);
    ctx.moveTo(5, -16);
    ctx.lineTo(6, -23 + climbStep * 2);
  } else if (shooting) {
    ctx.moveTo(2 * f, -16);
    ctx.lineTo(1 * f, -24);
    ctx.moveTo(-5 * f, -15);
    ctx.lineTo(-7 * f, -11);
  } else {
    ctx.moveTo(-6, -16);
    ctx.lineTo(-7 - step, -10);
    ctx.moveTo(6, -16);
    ctx.lineTo(7 + step, -10);
  }
  ctx.stroke();

  // Head + helmet.
  ctx.fillStyle = '#ffe0c2';
  ctx.beginPath();
  ctx.arc(0, -23, 5.2, 0, Math.PI * 2);
  ctx.fill();
  const helmet = ctx.createLinearGradient(0, -29, 0, -22);
  helmet.addColorStop(0, '#ff6b8b');
  helmet.addColorStop(1, '#d6336c');
  ctx.fillStyle = helmet;
  ctx.beginPath();
  ctx.arc(0, -23.5, 5.8, Math.PI, 0);
  ctx.lineTo(5.8 + 1.5 * f, -23);
  ctx.lineTo(-5.8, -23);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-2 * f, -27, 1.2, 0, Math.PI * 2);
  ctx.fill();
  if (!climbing) {
    ctx.fillStyle = '#1b1b2f';
    ctx.fillRect(1.2 * f - 0.6, -22.5, 1.2, 1.8);
    ctx.fillRect(3.4 * f - 0.6, -22.5, 1.2, 1.8);
  }
  ctx.restore();
}

/** The blue bubble around Bia while she has a shield; drawn over either the sprite sheet or the vector Bia. */
export function drawShield(ctx: Ctx, player: Player, x: number, y: number, time: number): void {
  if (!player.hasShield) return;
  const cy = y - 16;
  const r = 20;
  const pulse = 0.75 + Math.sin(time * 5) * 0.25;
  ctx.save();
  const bubble = ctx.createRadialGradient(x, cy, r * 0.35, x, cy, r);
  bubble.addColorStop(0, 'rgba(56, 189, 248, 0)');
  bubble.addColorStop(0.75, `rgba(56, 189, 248, ${0.22 * pulse})`);
  bubble.addColorStop(1, `rgba(125, 211, 252, ${0.5 * pulse})`);
  ctx.fillStyle = bubble;
  ctx.beginPath();
  ctx.arc(x, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = `rgba(147, 220, 255, ${0.6 + 0.4 * pulse})`;
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 6;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(x, cy, r - 4, Math.PI * 1.1, Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();
}

export function drawPickup(ctx: Ctx, pickup: Pickup, time: number): void {
  if (pickup.ttl < PICKUP_BLINK && Math.floor(time * 10) % 2 === 0) return;
  const s = PICKUP_SIZE;
  const x = pickup.x - s / 2;
  const y = pickup.y - s;
  const cx = pickup.x;
  const cy = pickup.y - s / 2;
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, s);
  glow.addColorStop(0, 'rgba(255,255,255,0.35)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - s, cy - s, s * 2, s * 2);
  ctx.fillStyle = 'rgba(18, 12, 36, 0.85)';
  roundRect(ctx, x, y, s, s, 3);
  ctx.fill();
  ctx.strokeStyle = PICKUP_COLORS[pickup.type];
  ctx.lineWidth = 1;
  ctx.stroke();
  drawPickupIcon(ctx, pickup.type, cx, cy);
  ctx.restore();
}

export const PICKUP_COLORS: Record<PickupType, string> = {
  double: '#7df9ff',
  grapple: '#ffd166',
  machine_gun: '#ff9f43',
  shield: '#5eead4',
  hourglass: '#c4b5fd',
  clock: '#93c5fd',
  dynamite: '#ff4d6d',
  fruit: '#ff6b8b',
  extra_life: '#ff4d8d',
};

export function drawPickupIcon(ctx: Ctx, type: PickupType, cx: number, cy: number, scale = 1): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const color = PICKUP_COLORS[type];
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  switch (type) {
    case 'double':
      for (const dx of [-1.8, 1.8]) {
        ctx.moveTo(dx, 3.5);
        ctx.lineTo(dx, -3);
        ctx.moveTo(dx - 1.5, -1.5);
        ctx.lineTo(dx, -3.5);
        ctx.lineTo(dx + 1.5, -1.5);
      }
      ctx.stroke();
      break;
    case 'grapple':
      ctx.moveTo(0, 3.5);
      ctx.lineTo(0, -3);
      ctx.moveTo(-2.5, -0.5);
      ctx.lineTo(0, -3.5);
      ctx.lineTo(2.5, -0.5);
      ctx.moveTo(-2.5, 3.5);
      ctx.lineTo(2.5, 3.5);
      ctx.stroke();
      break;
    case 'machine_gun':
      for (const [dx, dy] of [
        [-2.5, -1],
        [0, -3],
        [2.5, -1],
        [-1.2, 2],
        [1.2, 2],
      ]) {
        ctx.moveTo(dx + 0.9, dy);
        ctx.arc(dx, dy, 0.9, 0, Math.PI * 2);
      }
      ctx.fill();
      break;
    case 'shield':
      ctx.moveTo(0, -3.8);
      ctx.lineTo(3.2, -2.5);
      ctx.quadraticCurveTo(3, 2, 0, 3.8);
      ctx.quadraticCurveTo(-3, 2, -3.2, -2.5);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'hourglass':
      ctx.moveTo(-2.8, -3.5);
      ctx.lineTo(2.8, -3.5);
      ctx.lineTo(-2.8, 3.5);
      ctx.lineTo(2.8, 3.5);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'clock':
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -2.4);
      ctx.moveTo(0, 0);
      ctx.lineTo(1.8, 0.6);
      ctx.stroke();
      break;
    case 'dynamite':
      ctx.fillRect(-1.6, -2, 3.2, 5.5);
      ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(1.5, -3.5, 2.5, -3.8);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(2.6, -3.9, 0.9, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'fruit':
      ctx.arc(-1.6, 1.6, 1.9, 0, Math.PI * 2);
      ctx.moveTo(3.5, 1.2);
      ctx.arc(1.8, 1.2, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5ee07a';
      ctx.beginPath();
      ctx.moveTo(-1.4, 0);
      ctx.quadraticCurveTo(0, -3, 2.2, -3.6);
      ctx.moveTo(1.8, -0.5);
      ctx.lineTo(2.2, -3.6);
      ctx.stroke();
      break;
    case 'extra_life':
      ctx.moveTo(0, 3.5);
      ctx.bezierCurveTo(-5, -0.5, -2.5, -4.5, 0, -1.8);
      ctx.bezierCurveTo(2.5, -4.5, 5, -0.5, 0, 3.5);
      ctx.fill();
      break;
  }
  ctx.restore();
}

export function freezeBlinkOff(freezeTimer: number, time: number): boolean {
  return freezeTimer > 0 && freezeTimer < FREEZE_WARNING && Math.floor(time * 8) % 2 === 0;
}

export function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** Scenery for the Encore and Superstar themes, on the same 384 × 208 floor-based canvas. */
function drawTourScenery(ctx: Ctx, theme: Theme, p: ThemePalette): void {
  const orbAt: Partial<Record<Theme, [number, number, number]>> = {
    beach: [300, 52, 90],
    desert: [96, 128, 110],
    carnival: [300, 40, 60],
    forest: [200, 30, 120],
    volcano: [250, 120, 140],
    cosmos: [80, 60, 50],
  };
  const [ox, oy, or] = orbAt[theme] ?? [90, 60, 90];
  const orb = ctx.createRadialGradient(ox, oy, 0, ox, oy, or);
  orb.addColorStop(0, `${p.glow}ee`);
  orb.addColorStop(0.18, `${p.glow}aa`);
  orb.addColorStop(0.24, `${p.glow}44`);
  orb.addColorStop(1, `${p.glow}00`);
  ctx.fillStyle = orb;
  ctx.fillRect(0, -SKY_HEIGHT, 384, VIEW_H);

  switch (theme) {
    case 'beach':
      drawBeach(ctx, p);
      break;
    case 'desert':
      drawDesert(ctx, p);
      break;
    case 'carnival':
      drawCarnival(ctx, p);
      break;
    case 'forest':
      drawForest(ctx, p);
      break;
    case 'volcano':
      drawVolcano(ctx, p);
      break;
    default:
      drawCosmos(ctx, p);
  }

  const haze = ctx.createLinearGradient(0, 150, 0, 208);
  haze.addColorStop(0, `${p.sky[2]}00`);
  haze.addColorStop(1, `${p.sky[2]}44`);
  ctx.fillStyle = haze;
  ctx.fillRect(0, 150, 384, 58);
}

function drawBeach(ctx: Ctx, p: ThemePalette) {
  silhouette(ctx, p.far, 150, 3, (x, i) => {
    ctx.lineTo(x, 150);
    if (hash(i) < 0.3) ctx.quadraticCurveTo(x + 20, 136 - hash(i + 5) * 10, x + 40, 150);
  });
  const sea = ctx.createLinearGradient(0, 148, 0, 182);
  sea.addColorStop(0, '#5fe3ee');
  sea.addColorStop(1, '#0e7c9a');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 148, 384, 34);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 26; i++)
    ctx.fillRect(hash(i + 80) * 384, 150 + hash(i + 81) * 28, 6 + hash(i + 82) * 10, 0.7);
  silhouette(ctx, p.near, 184, 60, (x, i) => {
    ctx.quadraticCurveTo(x + 20, 178 - hash(i) * 6, x + 40, 184);
  });
  ctx.fillRect(0, 184, 384, 24);
  for (const [px, lean] of [
    [34, 1],
    [70, 0.6],
    [348, -1],
  ] as const)
    drawPalm(ctx, px, 196, lean);
}

function drawPalm(ctx: Ctx, x: number, baseY: number, lean: number) {
  const topX = x + lean * 16;
  const topY = baseY - 70;
  ctx.strokeStyle = '#5a3a1e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + lean * 2, baseY - 40, topX, topY);
  ctx.stroke();
  ctx.strokeStyle = '#2f7d3a';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.55;
    const ex = topX + Math.cos(a) * 26;
    const ey = topY + Math.sin(a) * 12 + 14;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + Math.cos(a) * 16, topY + Math.sin(a) * 16 - 6, ex, ey);
    ctx.stroke();
  }
}

function drawDesert(ctx: Ctx, p: ThemePalette) {
  ctx.fillStyle = p.far;
  for (const [cx, w, h] of [
    [262, 96, 58],
    [330, 64, 40],
    [205, 44, 26],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, 170);
    ctx.lineTo(cx, 170 - h);
    ctx.lineTo(cx + w / 2, 170);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.moveTo(cx, 170 - h);
    ctx.lineTo(cx + w / 2, 170);
    ctx.lineTo(cx + w * 0.1, 170);
    ctx.fill();
    ctx.fillStyle = p.far;
  }
  silhouette(ctx, p.mid, 176, 30, (x, i) => {
    ctx.quadraticCurveTo(x + 30, 156 - hash(i) * 14, x + 60, 176);
  });
  silhouette(ctx, p.near, 192, 44, (x, i) => {
    ctx.quadraticCurveTo(x + 26, 182 - hash(i) * 10, x + 52, 192);
  });
  ctx.fillStyle = p.near;
  for (const [cx, h] of [
    [40, 34],
    [140, 22],
    [330, 28],
  ] as const) {
    ctx.fillRect(cx - 2.5, 192 - h, 5, h);
    ctx.fillRect(cx - 10, 192 - h * 0.65, 3.5, h * 0.3);
    ctx.fillRect(cx - 10, 192 - h * 0.4, 10, 3);
    ctx.fillRect(cx + 6.5, 192 - h * 0.8, 3.5, h * 0.35);
    ctx.fillRect(cx, 192 - h * 0.5, 10, 3);
  }
}

function drawCarnival(ctx: Ctx, p: ThemePalette) {
  silhouette(ctx, p.far, 170, 12, (x, i) => {
    const h = 20 + hash(i) * 30;
    ctx.lineTo(x, 208 - h);
    ctx.lineTo(x + 16, 208 - h);
  });
  const cx = 112;
  const cy = 108;
  const wheel = 58;
  ctx.strokeStyle = p.mid;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 34, 200);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx + 34, 200);
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#6a4aa8';
  ctx.beginPath();
  ctx.arc(cx, cy, wheel, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * wheel, cy + Math.sin(a) * wheel);
    ctx.stroke();
  }
  const bulbs = ['#ffd166', '#ff7ae0', '#7df9ff', '#5ee07a'];
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    ctx.fillStyle = bulbs[i % bulbs.length];
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * wheel, cy + Math.sin(a) * wheel, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.fillStyle = bulbs[(i + 1) % bulbs.length];
    ctx.fillRect(cx + Math.cos(a) * wheel - 3, cy + Math.sin(a) * wheel + 1, 6, 5);
  }
  silhouette(ctx, p.near, 196, 70, (x, i) => {
    const w = 30 + hash(i) * 16;
    ctx.lineTo(x, 196);
    ctx.lineTo(x + w / 2, 168 - hash(i + 3) * 12);
    ctx.lineTo(x + w, 196);
  });
  const flagColors = ['#ff4d6d', '#ffd166', '#5ee07a', '#4cc9f0', '#ff7ae0'];
  for (const [y0, sag, seed] of [
    [-SKY_HEIGHT + 6, 22, 0],
    [-SKY_HEIGHT + 22, 30, 7],
  ] as const) {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.quadraticCurveTo(192, y0 + sag * 2, 384, y0);
    ctx.stroke();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const fx = t * 384;
      const fy = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag * 2) + t * t * y0;
      ctx.fillStyle = flagColors[(i + seed) % flagColors.length];
      ctx.beginPath();
      ctx.moveTo(fx - 3, fy);
      ctx.lineTo(fx + 3, fy);
      ctx.lineTo(fx, fy + 6);
      ctx.fill();
    }
  }
}

function drawForest(ctx: Ctx, p: ThemePalette) {
  silhouette(ctx, p.far, 120, 5, (x, i) => {
    ctx.quadraticCurveTo(x + 14, 60 - hash(i) * 40, x + 28, 110);
  });
  ctx.fillStyle = p.far;
  ctx.fillRect(0, 110, 384, 98);
  ctx.fillStyle = p.mid;
  for (let i = 0; i < 14; i++) {
    const x = hash(i + 90) * 384;
    const w = 6 + hash(i + 91) * 8;
    ctx.fillRect(x, 40 + hash(i + 92) * 40, w, 170);
  }
  const mist = ctx.createLinearGradient(0, 130, 0, 180);
  mist.addColorStop(0, 'rgba(220,255,230,0)');
  mist.addColorStop(0.5, 'rgba(220,255,230,0.18)');
  mist.addColorStop(1, 'rgba(220,255,230,0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 130, 384, 50);
  silhouette(ctx, p.near, 190, 33, (x, i) => {
    ctx.quadraticCurveTo(x + 8, 170 - hash(i) * 18, x + 16, 190);
  });
  ctx.fillStyle = p.near;
  for (let i = 0; i < 5; i++) {
    const x = 20 + i * 86 + hash(i + 95) * 30;
    ctx.fillRect(x, -SKY_HEIGHT, 10 + hash(i + 96) * 6, 208 + SKY_HEIGHT);
  }
  silhouette(ctx, p.near, -SKY_HEIGHT + 10, 120, (x, i) => {
    ctx.lineTo(x, -SKY_HEIGHT);
    ctx.quadraticCurveTo(x + 18, -SKY_HEIGHT + 22 + hash(i) * 16, x + 36, -SKY_HEIGHT);
  });
}

function drawVolcano(ctx: Ctx, p: ThemePalette) {
  silhouette(ctx, p.far, 150, 8, (x, i) => {
    ctx.lineTo(x + 10, 120 - hash(i) * 40);
    ctx.lineTo(x + 22, 150);
  });
  ctx.fillStyle = p.mid;
  ctx.beginPath();
  ctx.moveTo(140, 208);
  ctx.lineTo(232, 70);
  ctx.lineTo(268, 70);
  ctx.lineTo(370, 208);
  ctx.fill();
  const lava = ctx.createLinearGradient(250, 70, 250, 160);
  lava.addColorStop(0, '#ffd27a');
  lava.addColorStop(1, '#ff4a1a00');
  ctx.strokeStyle = lava;
  ctx.lineWidth = 2;
  for (const [sx, ex] of [
    [240, 214],
    [252, 262],
    [262, 300],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(sx, 72);
    ctx.quadraticCurveTo((sx + ex) / 2 + 6, 120, ex, 165);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffb060';
  ctx.fillRect(232, 68, 36, 3);
  silhouette(ctx, p.near, 186, 40, (x, i) => {
    ctx.lineTo(x + 8, 168 - hash(i) * 22);
    ctx.lineTo(x + 18, 186);
  });
  const magma = ctx.createLinearGradient(0, 192, 0, 208);
  magma.addColorStop(0, '#ff5a1a00');
  magma.addColorStop(1, '#ff7a2acc');
  ctx.fillStyle = magma;
  ctx.fillRect(0, 186, 384, 22);
}

function drawCosmos(ctx: Ctx, p: ThemePalette) {
  for (let i = 0; i < 80; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.2 + hash(i + 400) * 0.7})`;
    const s = hash(i + 401) < 0.12 ? 1.4 : 0.7;
    ctx.fillRect(hash(i + 402) * 384, hash(i + 403) * 140, s, s);
  }
  const px = 286;
  const py = 70;
  const pr = 26;
  ctx.strokeStyle = 'rgba(255, 200, 240, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(px, py, pr * 1.9, pr * 0.45, -0.3, Math.PI, Math.PI * 2);
  ctx.stroke();
  const planet = ctx.createRadialGradient(px - 9, py - 9, 2, px, py, pr);
  planet.addColorStop(0, '#ffe3f6');
  planet.addColorStop(0.5, '#f29ad8');
  planet.addColorStop(1, '#5a4ab8');
  ctx.fillStyle = planet;
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(px, py, pr * 1.9, pr * 0.45, -0.3, 0, Math.PI);
  ctx.stroke();
  const horizon = 150;
  const glow = ctx.createLinearGradient(0, horizon - 10, 0, horizon + 6);
  glow.addColorStop(0, '#ff7ae000');
  glow.addColorStop(1, '#ff7ae088');
  ctx.fillStyle = glow;
  ctx.fillRect(0, horizon - 10, 384, 16);
  ctx.fillStyle = p.near;
  ctx.fillRect(0, horizon, 384, 208 - horizon);
  ctx.strokeStyle = '#ff7ae099';
  ctx.lineWidth = 0.6;
  for (let i = -10; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo(192 + i * 12, horizon);
    ctx.lineTo(192 + i * 60, 208);
    ctx.stroke();
  }
  for (let i = 1; i < 8; i++) {
    const y = horizon + i * i * 0.95;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(384, y);
    ctx.stroke();
  }
}

/** Fireflies drifting through the forest, embers rising over the volcano. */
function drawMotes(ctx: Ctx, theme: Theme, time: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ember = theme === 'volcano';
  for (let i = 0; i < 18; i++) {
    const baseX = hash(i + 500) * 384;
    const x = ember ? baseX + Math.sin(time + i) * 6 : baseX + Math.sin(time * 0.7 + i * 2) * 14;
    const span = VIEW_H - 16;
    const y = ember
      ? VIEW_H - (((time * (14 + hash(i + 501) * 18) + hash(i + 502) * span) % span) + 8)
      : 30 + hash(i + 503) * (VIEW_H - 60) + Math.cos(time * 0.9 + i) * 8;
    const flicker = 0.4 + 0.6 * (0.5 + Math.sin(time * (3 + hash(i + 504) * 3) + i) * 0.5);
    ctx.fillStyle = ember ? `rgba(255, 150, 60, ${flicker * 0.8})` : `rgba(210, 255, 120, ${flicker * 0.8})`;
    ctx.beginPath();
    ctx.arc(x, y, ember ? 0.9 : 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
