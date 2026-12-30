/**
 * The expansion's set pieces and hazards: walls, Barrel Cannons, pendulums, updraft columns, track switches,
 * the Kafla air raid (blimp, reticles, crates), the Rolling Snowball, power/flare/plunger/arrow barrels and
 * the power auras around the car. Pure drawing helpers for `gameRenderer.ts`; they never touch game state.
 */
import { BARREL_RADIUS, CRATE_HALF, RETICLE_SEC, WALL_HALF_W } from '../engine/constants';
import { cannonPath, pendulumBob } from '../engine/trackBuilder';
import type {
  BossState,
  Cannon,
  Crate,
  Pendulum,
  PowerState,
  PowerUpId,
  Reticle,
  SnowballState,
  TrackSwitch,
  Updraft,
  Wall,
} from '../engine/types';
import {
  alpha,
  type Ctx2D,
  circle,
  dark,
  glow,
  hash,
  hazard,
  line,
  oval,
  poly,
  rect,
  roundRect,
  star,
  TAU,
  text,
} from './draw';
import { drawRider, RIDER_FRAME } from './riders';

/** Accent colour and label glyph of each power barrel (shared with the HUD). */
export const POWER_LOOK: Record<PowerUpId, { color: string; glyph: string }> = {
  glitter_mug: { color: '#f472b6', glyph: '★' },
  magnet: { color: '#ef4444', glyph: 'U' },
  nitro: { color: '#f97316', glyph: 'N' },
  slow_mo: { color: '#38bdf8', glyph: '◷' },
  balloon: { color: '#e879f9', glyph: '●' },
};

/** A wooden barrel body (no spin) used by the pickup barrels. */
function barrelBody(ctx: Ctx2D, x: number, y: number, body: string, rim = '#451a03') {
  const r = BARREL_RADIUS;
  roundRect(ctx, x - r, y - r, r * 2, r * 2, r * 0.45, body, rim);
  rect(ctx, x - r, y - r * 0.55, r * 2, 1.4, alpha(rim, 0.8));
  rect(ctx, x - r, y + r * 0.45, r * 2, 1.4, alpha(rim, 0.8));
  rect(ctx, x - r * 0.6, y - r + 1, 1.4, r * 2 - 2, alpha('#ffffff', 0.25));
}

// --- Walls -------------------------------------------------------------------------------------------------

export function drawWall(ctx: Ctx2D, wall: Wall) {
  const { x, y, height: h } = wall;
  const w = WALL_HALF_W + 3;
  if (wall.broken) {
    // Stubs and rubble left behind.
    const c = wall.kind === 'glass' ? alpha('#a5f3fc', 0.7) : wall.kind === 'boulder' ? '#78716c' : '#a16207';
    for (let i = 0; i < 4; i++)
      poly(
        ctx,
        [x - w + i * 5, y, x - w + 2 + i * 5, y - 3 - hash(wall.id + i) * 6, x - w + 4 + i * 5, y],
        c,
      );
    return;
  }
  switch (wall.kind) {
    case 'barricade': {
      for (const side of [-1, 1]) rect(ctx, x + side * (w - 2) - 1.5, y - h, 3, h, '#78350f');
      const boards = Math.max(2, Math.round(h / 9));
      for (let k = 0; k < boards; k++) {
        const by = y - h + 2 + k * ((h - 4) / boards);
        roundRect(ctx, x - w - 2, by, w * 2 + 4, (h - 4) / boards - 1.5, 1, k % 2 ? '#b45309' : '#d97706');
      }
      hazard(ctx, x - w - 2, y - h - 5, w * 2 + 4, 5, '#facc15', '#111827');
      line(ctx, x - w, y - h + 4, x + w, y - 4, alpha('#78350f', 0.9), 1.6);
      break;
    }
    case 'glass': {
      rect(ctx, x - w, y - h, w * 2, h, alpha('#a5f3fc', 0.35));
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - w, y - h, w * 2, h);
      line(ctx, x - w + 3, y - h + 8, x - w + 3 + 6, y - h + 2, alpha('#ffffff', 0.8), 1.2);
      line(ctx, x - w + 3, y - h + 20, x + w - 3, y - h + 8, alpha('#ffffff', 0.5), 0.8);
      line(ctx, x - w + 3, y - 10, x + w - 4, y - 22, alpha('#ffffff', 0.4), 0.8);
      rect(ctx, x - w - 2, y - 3, w * 2 + 4, 3, '#94a3b8');
      text(ctx, '✦', x, y - h / 2, alpha('#f472b6', 0.8), 8);
      break;
    }
    case 'boulder': {
      // A pile of rocks with dynamite strapped on: the plunger blows it.
      const rows = Math.max(2, Math.round(h / 16));
      for (let k = 0; k < rows; k++) {
        const ry = y - 8 - k * (h / rows);
        const rr = 9 - k * 0.6;
        for (const dx of k % 2 ? [-4, 5] : [-6, 0, 6]) {
          circle(ctx, x + dx, ry, rr, '#78716c', '#44403c');
          circle(ctx, x + dx - rr * 0.3, ry - rr * 0.3, rr * 0.35, alpha('#ffffff', 0.15));
        }
      }
      for (let i = 0; i < 3; i++)
        roundRect(ctx, x - 7 + i * 5, y - h / 2 - 6, 4, 12, 1.5, '#dc2626', '#7f1d1d');
      rect(ctx, x - 8, y - h / 2 - 1, 16, 2, '#1f2937');
      text(ctx, 'TNT', x, y - h / 2 + 10, '#fef08a', 6, 'center', '900');
      break;
    }
  }
}

// --- Barrel Cannons ----------------------------------------------------------------------------------------

/** A Barrel Cannon at its current `angle`; `loaded` while the car is inside, `preview` dots its flight path. */
export function drawCannon(
  ctx: Ctx2D,
  cannon: Cannon,
  angle: number,
  loaded: boolean,
  groundY: number | null,
  clock: number,
  preview: boolean,
) {
  const { x, y } = cannon;
  if (preview) {
    const path = cannonPath(cannon.power, angle, 600);
    for (let i = 4; i < path.length && i < 160; i += 4) {
      const p = path[i];
      circle(ctx, x + p.x, y + p.y, 1.5, alpha('#fde047', 0.85 - i / 220));
    }
  }
  // Mount: a stout post to the ground, or chains for a hanging shortcut cannon.
  if (groundY !== null && groundY - y < 40) {
    poly(ctx, [x - 8, groundY, x - 4, y + 4, x + 4, y + 4, x + 8, groundY], '#57534e');
  } else {
    for (const dx of [-6, 6]) line(ctx, x + dx, y - 8, x + dx * 2, y - 70, '#57534e', 1.2);
  }
  if (cannon.mode === 'rotate') {
    ctx.beginPath();
    ctx.arc(x, y, 24, cannon.angle - cannon.sweep, cannon.angle + cannon.sweep);
    ctx.strokeStyle = alpha('#fde047', 0.5);
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const rumble = loaded ? Math.sin(clock * 60) * 0.6 : 0;
  ctx.save();
  ctx.translate(x + rumble, y);
  ctx.rotate(angle);
  // A banded wooden barrel, mouth forward.
  roundRect(ctx, -16, -11, 30, 22, 6, '#92400e', '#451a03');
  for (const bx of [-10, 0, 9]) rect(ctx, bx, -11, 2.5, 22, '#57534e');
  oval(ctx, 14, 0, 4, 10.5, '#1c1917');
  oval(ctx, 14, 0, 2.5, 8, '#0c0a09');
  rect(ctx, -14, -9, 26, 2, alpha('#ffffff', 0.18));
  ctx.restore();
  circle(ctx, x, y, 4, '#44403c', '#1c1917');
  if (loaded) {
    glow(ctx, x, y, 30, '#fde047', 0.35 + 0.15 * Math.sin(clock * 12));
    // Fuse spark on the back of the barrel.
    const fx = x - Math.cos(angle) * 17;
    const fy = y - Math.sin(angle) * 17;
    star(ctx, fx, fy, 3 + Math.sin(clock * 30), '#fde047');
  } else glow(ctx, x, y, 20, '#facc15', 0.15);
  // Arrow plate showing the launch direction.
  const ax = x + Math.cos(angle) * 30;
  const ay = y + Math.sin(angle) * 30;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(angle);
  poly(ctx, [-3, -3, 3, 0, -3, 3], alpha('#fde047', 0.9));
  ctx.restore();
}

// --- Pendulums ---------------------------------------------------------------------------------------------

export function drawPendulum(ctx: Ctx2D, p: Pendulum, time: number) {
  const bob = pendulumBob(p, time);
  // Telegraph: the full sweep as a dashed arc.
  ctx.beginPath();
  ctx.arc(p.pivotX, p.pivotY, p.length, Math.PI / 2 - p.amp, Math.PI / 2 + p.amp);
  ctx.strokeStyle = alpha('#fca5a5', 0.45);
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Gantry.
  for (const dx of [-22, 22]) line(ctx, p.pivotX, p.pivotY, p.pivotX + dx, p.pivotY - 40, '#334155', 3);
  rect(ctx, p.pivotX - 26, p.pivotY - 44, 52, 5, '#475569');
  ctx.save();
  ctx.translate(p.pivotX, p.pivotY);
  ctx.rotate(-bob.angle);
  if (p.style === 'hammer') {
    // A striped carnival hammer.
    for (let k = 0; k < p.length - p.radius; k += 8)
      rect(ctx, -1.8, k, 3.6, 8, k % 16 ? '#f8fafc' : '#ef4444');
    roundRect(
      ctx,
      -p.radius * 1.4,
      p.length - p.radius,
      p.radius * 2.8,
      p.radius * 2,
      4,
      '#dc2626',
      '#7f1d1d',
    );
    rect(ctx, -p.radius * 1.4, p.length - p.radius * 0.2, p.radius * 2.8, 3, '#fde047');
    rect(ctx, -p.radius * 1.2, p.length - p.radius + 2, p.radius * 2.4, 2, alpha('#ffffff', 0.3));
  } else {
    // A pirate-ship gondola on twin arms.
    line(ctx, -3, 0, -p.radius * 0.8, p.length - 6, '#78350f', 2.4);
    line(ctx, 3, 0, p.radius * 0.8, p.length - 6, '#78350f', 2.4);
    const r = p.radius;
    poly(
      ctx,
      [
        -r * 1.8,
        p.length - 6,
        r * 1.8,
        p.length - 6,
        r * 1.2,
        p.length + r * 0.9,
        -r * 1.2,
        p.length + r * 0.9,
      ],
      '#7c2d12',
      '#431407',
    );
    rect(ctx, -r * 1.7, p.length - 3, r * 3.4, 2, '#facc15');
    for (let i = -1; i <= 1; i++) circle(ctx, i * r * 0.8, p.length + r * 0.3, 1.6, '#fde68a');
    poly(ctx, [-r * 1.8, p.length - 6, -r * 2.3, p.length - 14, -r * 1.5, p.length - 6], '#7c2d12');
  }
  ctx.restore();
  circle(ctx, p.pivotX, p.pivotY, 4, '#94a3b8', '#334155');
}

// --- Updrafts and switches ---------------------------------------------------------------------------------

/** A glowing wind column; brighter while the car rides it. */
export function drawUpdraft(ctx: Ctx2D, u: Updraft, clock: number, active: boolean, viewBottom: number) {
  const bottom = Math.min(u.bottom, viewBottom);
  const w = u.x1 - u.x0;
  const g = ctx.createLinearGradient(0, u.top - 30, 0, bottom);
  g.addColorStop(0, alpha('#a5f3fc', 0));
  g.addColorStop(0.15, alpha('#a5f3fc', active ? 0.3 : 0.18));
  g.addColorStop(1, alpha('#e0f2fe', active ? 0.18 : 0.08));
  ctx.fillStyle = g;
  ctx.fillRect(u.x0, u.top - 30, w, bottom - u.top + 30);
  // Rising streaks.
  for (let i = 0; i < Math.max(4, w / 18); i++) {
    const sx = u.x0 + 6 + ((i * 37) % Math.max(1, w - 12));
    const len = 14 + (i % 3) * 6;
    const span = bottom - u.top + 30;
    const sy = bottom - ((clock * (60 + (i % 4) * 14) + i * 47) % span);
    line(ctx, sx, sy, sx, sy - len, alpha('#ffffff', active ? 0.75 : 0.5), 1.2);
    poly(ctx, [sx - 2, sy - len + 2, sx, sy - len - 2, sx + 2, sy - len + 2], alpha('#ffffff', 0.5));
  }
  // Top cap chevrons: how high the column lifts.
  for (let x = u.x0 + 8; x < u.x1 - 4; x += 16)
    poly(ctx, [x - 4, u.top + 2, x, u.top - 3, x + 4, u.top + 2], alpha('#e0f2fe', 0.7));
}

/** A junction lamp-post: green ↗ when the switch lifts onto the fast rail, amber → when it stays low. */
export function drawSwitch(ctx: Ctx2D, sw: TrackSwitch) {
  const { x, y } = sw;
  rect(ctx, x - 1.5, y - 34, 3, 34, '#334155');
  roundRect(ctx, x - 8, y - 48, 16, 16, 3, '#0f172a', sw.up ? '#22c55e' : '#f59e0b');
  glow(ctx, x, y - 40, 14, sw.up ? '#22c55e' : '#f59e0b', 0.4);
  text(ctx, sw.up ? '↗' : '→', x, y - 40, sw.up ? '#4ade80' : '#fbbf24', 11, 'center', '900');
  // The junction frog on the rail.
  poly(
    ctx,
    [x - 6, y - 1, x + 6, y - 1 - (sw.up ? 6 : 0), x + 6, y + 2, x - 6, y + 2],
    sw.up ? '#22c55e' : '#78716c',
  );
}

// --- Air raid ----------------------------------------------------------------------------------------------

/** Kafladidristemarmaris in a striped blimp, dangling a crate hook. */
export function drawBoss(ctx: Ctx2D, boss: BossState, clock: number) {
  const { x, y } = boss;
  glow(ctx, x, y, 60, '#a855f7', 0.2);
  // Envelope.
  oval(ctx, x, y - 16, 40, 16, '#6d28d9');
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y - 16, 40, 16, 0, 0, TAU);
  ctx.clip();
  for (let i = -4; i <= 4; i++) rect(ctx, x + i * 9 - 2, y - 34, 4, 36, i % 2 ? '#facc15' : '#a855f7');
  ctx.restore();
  oval(ctx, x - 10, y - 24, 16, 4, alpha('#ffffff', 0.25));
  poly(ctx, [x + 34, y - 18, x + 48, y - 30, x + 48, y - 4], '#4c1d95');
  // Gondola with the villain.
  line(ctx, x - 12, y - 2, x - 10, y + 8, '#1f2937', 1);
  line(ctx, x + 12, y - 2, x + 10, y + 8, '#1f2937', 1);
  drawRider(ctx, 'kafladidristemarmaris', RIDER_FRAME.handsUp, x, y + 12);
  roundRect(ctx, x - 14, y + 6, 28, 10, 3, '#18181b', '#71717a');
  for (let i = 0; i < 4; i++)
    rect(ctx, x - 12 + i * 6.5, y + 9, 4, 2.5, ['#06B6D4', '#EAB308', '#A855F7', '#EF4444'][i]);
  // Propeller.
  const blade = Math.cos(clock * 30) * 8;
  rect(ctx, x + 48, y - 18, 3, 3, '#334155');
  oval(ctx, x + 52, y - 16.5, 1.5, Math.abs(blade) + 0.5, '#e2e8f0');
  // Hook.
  line(ctx, x, y + 16, x, y + 26, '#475569', 1);
  ctx.beginPath();
  ctx.arc(x, y + 29, 3, -Math.PI / 2, Math.PI);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

/** A painted target on the rail: the ring shrinks to a solid dot as the crate's fall nears. */
export function drawReticle(ctx: Ctx2D, r: Reticle, clock: number, reducedMotion: boolean) {
  const t = 1 - Math.max(0, r.timer) / RETICLE_SEC;
  const blink = reducedMotion ? 1 : 0.6 + 0.4 * Math.sin(clock * (10 + t * 20));
  glow(ctx, r.x, r.y - 2, 26, '#ef4444', 0.35 * blink + t * 0.3);
  const rad = 18 - t * 9;
  ctx.beginPath();
  ctx.ellipse(r.x, r.y - 1, rad, rad * 0.35, 0, 0, TAU);
  ctx.strokeStyle = alpha('#ef4444', 0.9);
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const s of [-1, 1]) {
    line(ctx, r.x + s * (rad + 3), r.y - 1, r.x + s * (rad - 4), r.y - 1, '#fecaca', 1.4);
  }
  oval(ctx, r.x, r.y - 1, 3 + t * 5, 1.2 + t * 1.6, alpha('#ef4444', 0.6 + t * 0.4));
  // A faint drop line from the sky.
  line(ctx, r.x, r.y - 200, r.x, r.y - 10, alpha('#fca5a5', 0.15 + t * 0.25), 1);
}

export function drawCrate(ctx: Ctx2D, c: Crate) {
  const h = CRATE_HALF;
  roundRect(ctx, c.x - h, c.y - h, h * 2, h * 2, 2, '#b45309', '#451a03');
  rect(ctx, c.x - h, c.y - h, h * 2, 2.5, '#d97706');
  line(ctx, c.x - h + 2, c.y - h + 2, c.x + h - 2, c.y + h - 2, '#78350f', 2);
  line(ctx, c.x + h - 2, c.y - h + 2, c.x - h + 2, c.y + h - 2, '#78350f', 2);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1;
  ctx.strokeRect(c.x - h + 2, c.y - h + 2, h * 2 - 4, h * 2 - 4);
  if (!c.landed) {
    // A little parachute-less fall trail.
    for (let i = 1; i < 4; i++)
      line(
        ctx,
        c.x - 6 + i * 3,
        c.y - h - i * 6,
        c.x - 6 + i * 3,
        c.y - h - i * 6 - 6,
        alpha('#ffffff', 0.4 / i),
        1,
      );
  }
}

// --- Snowball ----------------------------------------------------------------------------------------------

export function drawSnowball(ctx: Ctx2D, s: SnowballState) {
  const r = s.radius;
  oval(ctx, s.x, s.y + r - 1, r * 0.9, 4, alpha('#0c4a6e', 0.25));
  circle(ctx, s.x, s.y, r, '#f1f5f9', '#94a3b8', 1.5);
  circle(ctx, s.x + r * 0.15, s.y + r * 0.2, r * 0.82, alpha('#cbd5e1', 0.6));
  circle(ctx, s.x - r * 0.3, s.y - r * 0.35, r * 0.35, alpha('#ffffff', 0.9));
  // Rolling bits: rocks and logs caught in the snow, turning with the spin.
  for (let i = 0; i < 6; i++) {
    const a = s.spin + (i * TAU) / 6;
    const rr = r * (0.45 + (i % 3) * 0.15);
    const px = s.x + Math.cos(a) * rr;
    const py = s.y + Math.sin(a) * rr;
    if (i % 2) circle(ctx, px, py, 2.6, '#64748b');
    else {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a);
      rect(ctx, -4, -1.2, 8, 2.4, '#78350f');
      ctx.restore();
    }
  }
  // Snow spray behind it.
  for (let i = 0; i < 5; i++)
    circle(
      ctx,
      s.x - r - 2 - i * 4,
      s.y + r - 4 - hash(i + Math.floor(s.spin * 4)) * 10,
      2.5 - i * 0.3,
      alpha('#ffffff', 0.7 - i * 0.12),
    );
}

// --- Pickups -----------------------------------------------------------------------------------------------

/** The glyph icon of a power, centred on (`x`, `y`). Shared by the barrel and the HUD-side canvas. */
export function drawPowerIcon(ctx: Ctx2D, id: PowerUpId, x: number, y: number, s = 1) {
  switch (id) {
    case 'glitter_mug':
      roundRect(ctx, x - 4 * s, y - 4 * s, 7 * s, 8 * s, 1.5 * s, '#facc15', '#a16207');
      ctx.beginPath();
      ctx.arc(x + 3 * s, y, 2.2 * s, -Math.PI / 2, Math.PI / 2);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();
      star(ctx, x + 4 * s, y - 5 * s, 2 * s, '#ffffff');
      break;
    case 'magnet':
      ctx.beginPath();
      ctx.arc(x, y - 0.5 * s, 4 * s, Math.PI, 0);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3 * s;
      ctx.stroke();
      rect(ctx, x - 5.5 * s, y - 0.5 * s, 3 * s, 4 * s, '#ef4444');
      rect(ctx, x + 2.5 * s, y - 0.5 * s, 3 * s, 4 * s, '#ef4444');
      rect(ctx, x - 5.5 * s, y + 2 * s, 3 * s, 1.6 * s, '#e5e7eb');
      rect(ctx, x + 2.5 * s, y + 2 * s, 3 * s, 1.6 * s, '#e5e7eb');
      break;
    case 'nitro':
      roundRect(ctx, x - 3 * s, y - 4 * s, 6 * s, 9 * s, 1.5 * s, '#f97316', '#7c2d12');
      rect(ctx, x - 1.5 * s, y - 6 * s, 3 * s, 2 * s, '#94a3b8');
      poly(ctx, [x, y - 2 * s, x + 2 * s, y + 1 * s, x, y + 3 * s, x - 2 * s, y + 1 * s], '#fde047');
      break;
    case 'slow_mo':
      circle(ctx, x, y, 4.6 * s, '#e0f2fe', '#0369a1', 1.2 * s);
      line(ctx, x, y, x, y - 3 * s, '#0369a1', 1.2 * s);
      line(ctx, x, y, x + 2.2 * s, y + 1 * s, '#0369a1', 1.2 * s);
      break;
    case 'balloon':
      oval(ctx, x, y - 1.5 * s, 3.8 * s, 4.6 * s, '#e879f9');
      oval(ctx, x - 1.2 * s, y - 3 * s, 1.2 * s, 1.6 * s, alpha('#ffffff', 0.6));
      poly(ctx, [x - 1 * s, y + 3 * s, x + 1 * s, y + 3 * s, x, y + 4.4 * s], '#c026d3');
      line(ctx, x, y + 4.4 * s, x + 1 * s, y + 6 * s, '#f5f5f4', 0.8);
      break;
  }
}

export function drawPowerBarrel(ctx: Ctx2D, x: number, y: number, id: PowerUpId, clock: number) {
  const c = POWER_LOOK[id].color;
  glow(ctx, x, y, 20, c, 0.4 + 0.15 * Math.sin(clock * 5));
  barrelBody(ctx, x, y, dark(c, 0.25), dark(c, 0.65));
  circle(ctx, x, y, BARREL_RADIUS * 0.68, '#0f172a');
  drawPowerIcon(ctx, id, x, y, 0.9);
  const tw = (Math.sin(clock * 6 + x) + 1) / 2;
  star(ctx, x + BARREL_RADIUS - 1, y - BARREL_RADIUS + 1, 1.2 + tw * 1.4, '#ffffff');
}

export function drawFlareBarrel(ctx: Ctx2D, x: number, y: number, clock: number) {
  const flick = 0.5 + 0.5 * Math.sin(clock * 14);
  glow(ctx, x, y - 4, 30, '#fde047', 0.45 + flick * 0.2);
  barrelBody(ctx, x, y, '#b91c1c');
  // A sparkler fizzing out of the lid.
  line(ctx, x, y - BARREL_RADIUS, x, y - BARREL_RADIUS - 5, '#e5e7eb', 1.2);
  for (let i = 0; i < 5; i++) {
    const a = clock * 9 + (i * TAU) / 5;
    line(
      ctx,
      x,
      y - BARREL_RADIUS - 6,
      x + Math.cos(a) * 4,
      y - BARREL_RADIUS - 6 + Math.sin(a) * 4,
      '#fef08a',
      0.8,
    );
  }
  text(ctx, '☀', x, y + 0.5, '#fef08a', 9, 'center', '900');
}

/** A TNT detonator box: touching its plunger blasts the linked boulder wall. */
export function drawPlunger(ctx: Ctx2D, x: number, y: number, clock: number) {
  const push = Math.max(0, Math.sin(clock * 3)) * 2;
  glow(ctx, x, y, 18, '#ef4444', 0.3);
  rect(ctx, x - 1, y - 14 + push, 2, 8, '#57534e');
  rect(ctx, x - 6, y - 15 + push, 12, 2.5, '#1f2937');
  roundRect(ctx, x - 8, y - 6, 16, 12, 2, '#dc2626', '#7f1d1d');
  text(ctx, 'TNT', x, y + 0.5, '#fef08a', 6, 'center', '900');
  sag(ctx, x + 8, y + 3, x + 26, y + 10, 4);
}

function sag(ctx: Ctx2D, x1: number, y1: number, x2: number, y2: number, drop: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + drop, x2, y2);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

/** A track-switch arrow barrel: ↗ lifts the junction onto the fast rail, ↘ drops it back. */
export function drawArrowBarrel(ctx: Ctx2D, x: number, y: number, dir: 'up' | 'down') {
  const c = dir === 'up' ? '#22c55e' : '#f59e0b';
  glow(ctx, x, y, 16, c, 0.4);
  barrelBody(ctx, x, y, dark(c, 0.2));
  text(ctx, dir === 'up' ? '↗' : '↘', x, y + 0.5, '#ffffff', 11, 'center', '900');
}

// --- Power auras -------------------------------------------------------------------------------------------

/** Effects drawn behind the car while a power is active (`timer` real seconds left). */
export function drawAuraBack(
  ctx: Ctx2D,
  x: number,
  y: number,
  power: PowerState,
  clock: number,
  still: boolean,
) {
  const fading = power.timer < 1 && !still && Math.floor(clock * 10) % 2 === 0;
  if (fading) ctx.globalAlpha = 0.5;
  switch (power.id) {
    case 'magnet': {
      // A pulsing magnetic field: rings rolling outward.
      for (let i = 0; i < 3; i++) {
        const t = still ? i / 3 : (clock * 0.9 + i / 3) % 1;
        ctx.beginPath();
        ctx.ellipse(x, y - 4, 22 + t * 48, 18 + t * 38, 0, 0, TAU);
        ctx.strokeStyle = alpha('#ef4444', 0.45 * (1 - t));
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      break;
    }
    case 'nitro': {
      // Exhaust flames streaming out the back.
      for (let i = 0; i < 3; i++) {
        const flick = still ? 0 : Math.sin(clock * 40 + i * 2) * 4;
        const len = 22 + i * 6 + flick;
        const yy = y - 2 + (i - 1) * 4;
        poly(ctx, [x - 20, yy - 3, x - 20 - len, yy, x - 20, yy + 3], i === 1 ? '#fde047' : '#f97316');
      }
      glow(ctx, x - 30, y, 22, '#f97316', 0.45);
      break;
    }
    case 'balloon': {
      // A big balloon tied to the car's tail.
      const sway = still ? 0 : Math.sin(clock * 2.4) * 4;
      const bx = x - 14 + sway;
      const by = y - 58;
      sagLine(ctx, x - 16, y - 4, bx, by + 14);
      oval(ctx, bx, by, 12, 15, '#e879f9');
      oval(ctx, bx - 4, by - 6, 3.5, 5, alpha('#ffffff', 0.55));
      poly(ctx, [bx - 2, by + 14, bx + 2, by + 14, bx, by + 17], '#c026d3');
      break;
    }
    default:
      break;
  }
  ctx.globalAlpha = 1;
}

function sagLine(ctx: Ctx2D, x1: number, y1: number, x2: number, y2: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(x1 - 6, (y1 + y2) / 2, x2, y2);
  ctx.strokeStyle = '#f5f5f4';
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

/** Effects drawn over the car while a power is active. */
export function drawAuraFront(
  ctx: Ctx2D,
  x: number,
  y: number,
  power: PowerState,
  clock: number,
  still: boolean,
) {
  if (power.id !== 'glitter_mug') return;
  // Invincible glitter: a gold-pink shimmer and orbiting sparkles.
  glow(ctx, x, y - 4, 38, '#f472b6', 0.3 + (still ? 0 : 0.1 * Math.sin(clock * 10)));
  const colors = ['#fde047', '#f472b6', '#ffffff', '#facc15'];
  for (let i = 0; i < 8; i++) {
    const a = (still ? 0 : clock * 3) + (i * TAU) / 8;
    const tw = still ? 1 : (Math.sin(clock * 12 + i * 1.3) + 1) / 2;
    star(ctx, x + Math.cos(a) * 28, y - 4 + Math.sin(a) * 20, 1.2 + tw * 1.8, colors[i % colors.length]);
  }
  if (power.timer < 1 && !still && Math.floor(clock * 10) % 2 === 0)
    circle(ctx, x, y - 4, 30, 'transparent', alpha('#ffffff', 0.6), 1);
}

/** Screen-space tint for Slow-Mo: a cool wash and a soft vignette. */
export function drawSlowMoTint(ctx: Ctx2D, width: number, height: number, strength: number) {
  ctx.fillStyle = alpha('#38bdf8', 0.12 * strength);
  ctx.fillRect(0, 0, width, height);
  const g = ctx.createRadialGradient(
    width / 2,
    height / 2,
    height * 0.35,
    width / 2,
    height / 2,
    width * 0.7,
  );
  g.addColorStop(0, alpha('#0c4a6e', 0));
  g.addColorStop(1, alpha('#0c4a6e', 0.55 * strength));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}
