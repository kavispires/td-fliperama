/**
 * Procedural placeholder art, painted once into the same 128 px cell layout as the drop-in sheets. Each
 * painter draws in "units": 100 units is the hitbox height, x = 50 is its centre and `hw` is half its width,
 * so a painter fits any cell size. Frames follow `FRAMES` in `sheets.ts`.
 */
import { BOSSES } from '../engine/bosses';
import { CHARACTERS } from '../engine/characters';
import { ENEMIES } from '../engine/enemies';
import type { BossId, CharacterId, EnemyKind } from '../engine/types';
import {
  CELL,
  cellOrigin,
  enemyCell,
  FOOT_PAD,
  FRAMES,
  GUN_FRAMES,
  type GunFrame,
  PLAYER_CELL,
  type SheetKey,
} from './sheets';

export type Ctx2D = CanvasRenderingContext2D;

type Painter = (ctx: Ctx2D, frame: number, hw: number) => void;

// --- Drawing helpers (unit space) ---------------------------------------------------------------------

function ellipse(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, fill: string, stroke = '#111827') {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function box(
  ctx: Ctx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  r = 3,
  stroke = '#111827',
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function poly(ctx: Ctx2D, points: number[], fill: string, stroke = '#111827') {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function line(ctx: Ctx2D, x1: number, y1: number, x2: number, y2: number, color: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.lineWidth = 2.4;
}

/** A pair of angry googly eyes; `mad` (attack frame) turns the pupils red. */
function eyes(ctx: Ctx2D, x: number, y: number, r: number, gap: number, mad: boolean) {
  for (const dx of [-gap / 2, gap / 2]) {
    ellipse(ctx, x + dx, y, r, r * 1.1, '#fff');
    ellipse(ctx, x + dx + r * 0.25, y + r * 0.15, r * 0.48, r * 0.48, mad ? '#dc2626' : '#111827', '');
  }
  line(ctx, x - gap / 2 - r, y - r * 1.3, x - gap / 2 + r, y - r * 0.7, '#111827', r * 0.45);
  line(ctx, x + gap / 2 + r, y - r * 1.3, x + gap / 2 - r, y - r * 0.7, '#111827', r * 0.45);
}

function teeth(ctx: Ctx2D, x: number, y: number, w: number, open: boolean) {
  const h = open ? w * 0.55 : w * 0.18;
  box(ctx, x - w / 2, y, w, h, '#450a0a', 2);
  const n = Math.max(3, Math.round(w / 6));
  for (let i = 0; i < n; i++) {
    const tx = x - w / 2 + (i + 0.5) * (w / n);
    poly(ctx, [tx - w / n / 2.2, y, tx + w / n / 2.2, y, tx, y + Math.min(h, w / n)], '#fff', '');
  }
}

/** Two stubby walking legs; frames 0/1 alternate the stride. */
function legs(ctx: Ctx2D, x: number, gap: number, top: number, frame: number, color = '#1f2937') {
  const swing = frame === 0 ? 6 : frame === 1 ? -6 : 0;
  line(ctx, x - gap / 2, top, x - gap / 2 - swing, 98, color, 5);
  line(ctx, x + gap / 2, top, x + gap / 2 + swing, 98, color, 5);
}

function wings(ctx: Ctx2D, x: number, y: number, span: number, frame: number, fill: string) {
  const up = frame === 1 ? -span * 0.6 : span * 0.15;
  poly(ctx, [x - 6, y, x - span, y + up, x - span * 0.55, y + 10], fill);
  poly(ctx, [x + 6, y, x + span, y + up, x + span * 0.55, y + 10], fill);
}

// --- Friends ------------------------------------------------------------------------------------------

type Face = { eyes: 'open' | 'shut' | 'x'; mouth: 'line' | 'smile' | 'open' | 'wail' };

/** The side-on head every in-game friend frame shares (facing right). */
function friendHead(ctx: Ctx2D, id: CharacterId, x: number, y: number, face: Face) {
  const c = CHARACTERS[id];
  if (c.style === 'ponytail') {
    // A tall puff of curls on the crown.
    for (const [dx, dy, r] of [
      [-6, -20, 7],
      [2, -24, 8],
      [-12, -16, 6],
    ] as const)
      ellipse(ctx, x + dx, y + dy, r, r, c.hair, '');
  }
  ellipse(ctx, x, y, 14, 15, c.skin);
  if (c.style !== 'bald') {
    ctx.beginPath();
    ctx.ellipse(x, y - 7, 15, 10, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = c.hair;
    ctx.fill();
    box(ctx, x - 15, y - 10, 6, 16, c.hair, 3, '');
  } else {
    // Bald with a full beard.
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 7, 12, 8, 0, 0, Math.PI);
    ctx.fillStyle = c.hair;
    ctx.fill();
    ellipse(ctx, x - 4, y - 10, 4, 2, '#ffffff55', '');
  }
  if (c.style === 'bow') {
    poly(ctx, [x - 4, y - 16, x - 12, y - 22, x - 12, y - 10], '#d8b4fe', '');
    poly(ctx, [x - 4, y - 16, x + 4, y - 22, x + 4, y - 10], '#d8b4fe', '');
  }
  if (face.eyes === 'open') ellipse(ctx, x + 6, y, 2.2, 2.6, '#111827', '');
  else if (face.eyes === 'shut') line(ctx, x + 3.5, y, x + 8.5, y + 1, '#111827', 1.8);
  else {
    line(ctx, x + 3.5, y - 2.5, x + 8.5, y + 2.5, '#111827', 1.8);
    line(ctx, x + 3.5, y + 2.5, x + 8.5, y - 2.5, '#111827', 1.8);
  }
  if (face.mouth === 'line') line(ctx, x + 2, y + 8, x + 9, y + 7, '#7f1d1d', 1.8);
  else if (face.mouth === 'smile') {
    ctx.beginPath();
    ctx.arc(x + 6, y + 5, 4, 0.2, Math.PI - 0.6);
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.lineWidth = 2.4;
  } else
    ellipse(
      ctx,
      x + 6,
      y + 8,
      face.mouth === 'wail' ? 3.5 : 3,
      face.mouth === 'wail' ? 4.5 : 3,
      '#7f1d1d',
      '',
    );
}

function friendLegs(ctx: Ctx2D, stride: number, tuck = 0) {
  line(ctx, 44, 66, 44 - stride, 94 - tuck, '#1f2937', 8);
  line(ctx, 56, 66, 56 + stride, 94 - tuck, '#1f2937', 8);
  ellipse(ctx, 44 - stride + 2, 96 - tuck, 6, 3.5, '#111827', '');
  ellipse(ctx, 56 + stride + 2, 96 - tuck, 6, 3.5, '#111827', '');
}

function tear(ctx: Ctx2D, x: number, y: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - 4);
  ctx.quadraticCurveTo(x + 3, y + 1, x, y + 3);
  ctx.quadraticCurveTo(x - 3, y + 1, x, y - 4);
  ctx.fillStyle = '#7dd3fc';
  ctx.fill();
}

/** One friend frame in unit space (see `FRAMES.player`); the portrait is painted by `paintFriendPortrait`. */
function paintFriend(ctx: Ctx2D, id: CharacterId, frame: number) {
  const c = CHARACTERS[id];
  const name = FRAMES.player[frame];
  ctx.save();
  if (name === 'dash') {
    ctx.translate(50, 98);
    ctx.rotate(0.28);
    ctx.translate(-50, -98);
    for (let i = 0; i < 3; i++)
      line(ctx, 10 - i * 8, 40 + i * 16, 30 - i * 8, 40 + i * 16, `${c.color}88`, 3);
  }
  if (name === 'hurt') {
    ctx.translate(50, 98);
    ctx.rotate(-0.22);
    ctx.translate(-50, -98);
  }
  if (name === 'down') {
    // Flat on the floor, head to the left.
    ctx.translate(40, -12);
    ctx.translate(50, 96);
    ctx.rotate(-Math.PI / 2);
    ctx.translate(-50, -96);
  }
  if (name === 'cheer') ctx.translate(0, -6);
  // Airborne frames stay anchored on the floor guide (the game lifts the sprite); the landing squats.
  if (name === 'jump_land') ctx.translate(0, 9);
  const stride =
    name === 'run1' ? 9 : name === 'run2' ? -9 : name === 'jump_rise' ? 4 : name === 'jump_fall' ? 9 : 0;
  const tuck = name === 'jump_peak' ? 18 : name === 'jump_land' ? 9 : name === 'jump_rise' ? 4 : 0;
  friendLegs(ctx, stride, tuck);
  box(ctx, 36, 34, 28, 36, c.color, 8);
  if (name === 'bomb') {
    // Wind-up: the throwing arm high behind the head, bomb in hand.
    line(ctx, 40, 40, 26, 14, c.skin, 7);
    ellipse(ctx, 22, 9, 7, 7, '#111827', '#000');
    line(ctx, 25, 3, 29, -2, '#a16207', 2);
    ellipse(ctx, 30, -3, 2.4, 2.4, '#fde047', '');
  } else if (name === 'cheer' || name === 'jump_rise') {
    line(ctx, 40, 40, 30, 12, c.skin, 7);
    line(ctx, 60, 40, 70, 12, c.skin, 7);
  } else if (name === 'jump_peak') {
    line(ctx, 40, 42, 22, 36, c.skin, 7);
    line(ctx, 60, 42, 78, 36, c.skin, 7);
  } else if (name === 'jump_fall') {
    line(ctx, 40, 42, 24, 24, c.skin, 7);
    line(ctx, 60, 42, 78, 28, c.skin, 7);
  } else if (name === 'jump_land') {
    line(ctx, 40, 44, 28, 58, c.skin, 7);
    line(ctx, 60, 44, 72, 58, c.skin, 7);
  } else if (name === 'caged1' || name === 'caged2') {
    // Hands up to the face, sobbing.
    line(ctx, 60, 42, 60, 26, c.skin, 7);
  } else if (name === 'hurt' || name === 'down') {
    line(ctx, 60, 42, 72, 36, c.skin, 7);
  } else line(ctx, 60, 42, 66, 58, c.skin, 7);
  const face: Face =
    name === 'hurt' || name === 'down'
      ? { eyes: 'x', mouth: 'open' }
      : name === 'caged1'
        ? { eyes: 'shut', mouth: 'wail' }
        : name === 'caged2'
          ? { eyes: 'shut', mouth: 'open' }
          : name === 'cheer' || name === 'jump_rise' || name === 'jump_peak'
            ? { eyes: 'open', mouth: 'smile' }
            : name === 'jump_fall' || name === 'jump_land'
              ? { eyes: 'open', mouth: 'open' }
              : name === 'bomb'
                ? { eyes: 'open', mouth: 'open' }
                : { eyes: 'open', mouth: 'line' };
  friendHead(ctx, id, 50, 22, face);
  if (name === 'caged1' || name === 'caged2') {
    const drop = name === 'caged1' ? 0 : 8;
    tear(ctx, 59, 30 + drop);
    tear(ctx, 63, 38 + drop);
    tear(ctx, 66, 26 + drop * 1.5);
  }
  ctx.restore();
}

/**
 * Head and shoulders filling a whole cell (100 units = 128 px), facing the viewer, for menus and the story.
 * `sad` is the caged version on story slides: brows up, a frown and tears.
 */
function paintFriendPortrait(ctx: Ctx2D, id: CharacterId, sad = false) {
  const c = CHARACTERS[id];
  ctx.save();
  ctx.scale(CELL / 100, CELL / 100);
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  box(ctx, 18, 72, 64, 40, c.color, 18);
  box(ctx, 43, 60, 14, 16, c.skin, 4);
  if (c.style === 'ponytail')
    for (const [x, y, r] of [
      [42, 8, 10],
      [56, 6, 11],
      [50, 14, 9],
    ] as const)
      ellipse(ctx, x, y, r, r, c.hair, '');
  ellipse(ctx, 50, 44, 23, 26, c.skin);
  if (c.style === 'bald') {
    ctx.beginPath();
    ctx.ellipse(50, 56, 20, 14, 0, 0, Math.PI);
    ctx.fillStyle = c.hair;
    ctx.fill();
    ellipse(ctx, 42, 26, 6, 3, '#ffffff55', '');
  } else {
    ctx.beginPath();
    ctx.ellipse(50, 33, 25, 18, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = c.hair;
    ctx.fill();
    box(ctx, 25, 26, 7, 26, c.hair, 4, '');
    box(ctx, 68, 26, 7, 26, c.hair, 4, '');
  }
  if (c.style === 'bow') {
    poly(ctx, [64, 18, 56, 10, 56, 26], '#d8b4fe');
    poly(ctx, [64, 18, 74, 10, 74, 26], '#d8b4fe');
  }
  ellipse(ctx, 41, 45, 3, 3.6, '#111827', '');
  ellipse(ctx, 59, 45, 3, 3.6, '#111827', '');
  ellipse(ctx, 42, 44, 1, 1, '#fff', '');
  ellipse(ctx, 60, 44, 1, 1, '#fff', '');
  ctx.beginPath();
  if (sad) ctx.arc(50, 61, 7, Math.PI + 0.35, -0.35);
  else ctx.arc(50, 54, 7, 0.25, Math.PI - 0.25);
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  if (sad) {
    line(ctx, 36, 37, 45, 39, c.hair, 2.2);
    line(ctx, 64, 37, 55, 39, c.hair, 2.2);
    tear(ctx, 40, 53);
    tear(ctx, 60, 55);
  }
  ctx.restore();
}

// --- Mutants ------------------------------------------------------------------------------------------

const MUTANTS: Record<EnemyKind, Painter> = {
  // Piaçava broom + anteater: bristle mane, long snout.
  piacava: (ctx, f, hw) => {
    legs(ctx, 50, 14, 70, f);
    line(ctx, 50 + hw * 0.4, 52, 50 + hw * 1.5, 60 + (f === 2 ? -6 : 0), '#78716c', 6);
    box(ctx, 50 - hw * 0.5, 34, hw, 40, '#a16207', 6);
    for (let i = 0; i < 9; i++)
      line(ctx, 50 - hw + (i * hw) / 4, 36, 50 - hw * 1.2 + (i * hw) / 3.4, 2, '#ca8a04', 3);
    eyes(ctx, 50, 48, 6, 14, f === 2);
    teeth(ctx, 50, 60, 16, f === 2);
  },
  // Benjamim plug + frog.
  benjasapo: (ctx, f, hw) => {
    const hop = f === 1 ? -8 : 0;
    ellipse(ctx, 50 - hw * 0.7, 92, 12, 6, '#16a34a');
    ellipse(ctx, 50 + hw * 0.7, 92, 12, 6, '#16a34a');
    box(ctx, 50 - hw, 30 + hop, hw * 2, 62, '#f8fafc', 10);
    box(ctx, 50 - hw * 0.55, 18 + hop, 8, 14, '#cbd5e1', 2);
    box(ctx, 50 + hw * 0.55 - 8, 18 + hop, 8, 14, '#cbd5e1', 2);
    eyes(ctx, 50, 50 + hop, 9, 30, f === 2);
    teeth(ctx, 50, 70 + hop, 30, f === 2);
  },
  // Flip-flop + quero-quero (lapwing).
  chineloquero: (ctx, f, hw) => {
    wings(ctx, 50, 46, hw * 1.6, f, '#e5e7eb');
    ellipse(ctx, 50, 56, hw * 1.05, 34, '#22c55e');
    line(ctx, 50, 30, 50 - hw * 0.6, 70, '#facc15', 5);
    line(ctx, 50, 30, 50 + hw * 0.6, 70, '#facc15', 5);
    poly(ctx, [50 + hw, 40, 50 + hw + 18, 48, 50 + hw, 54], '#f97316');
    eyes(ctx, 50 + hw * 0.4, 42, 7, 14, f === 2);
  },
  // Shower head + toucan, perched on a pipe.
  tucachuveiro: (ctx, f, hw) => {
    line(ctx, 50, 0, 50, 30, '#94a3b8', 7);
    ellipse(ctx, 50, 50, hw, 30, '#111827', '#475569');
    poly(ctx, [50 + hw * 0.6, 40, 50 + hw * 2.1, 52, 50 + hw * 0.6, 64], f === 2 ? '#fb923c' : '#f59e0b');
    ellipse(ctx, 50, 78, hw * 0.9, 10, '#cbd5e1');
    for (let i = -2; i <= 2; i++) ellipse(ctx, 50 + i * hw * 0.32, 82, 1.8, 1.8, '#0ea5e9', '');
    eyes(ctx, 44, 46, 6, 12, f === 2);
  },
  // Gas cylinder + armadillo.
  tatubotijao: (ctx, f, hw) => {
    if (f === 2) {
      ellipse(ctx, 50, 52, hw, 46, '#ea580c');
      for (let i = -2; i <= 2; i++) line(ctx, 50 + i * hw * 0.35, 10, 50 + i * hw * 0.35, 94, '#9a3412', 3);
      return;
    }
    legs(ctx, 50, hw, 82, f);
    box(ctx, 50 - hw * 0.8, 18, hw * 1.6, 70, '#f97316', 14);
    for (let i = 0; i < 4; i++)
      line(ctx, 50 - hw * 0.8, 36 + i * 12, 50 + hw * 0.8, 36 + i * 12, '#9a3412', 2.5);
    box(ctx, 50 - 8, 6, 16, 14, '#64748b', 3);
    ellipse(ctx, 50 + hw * 0.9, 56, 10, 9, '#fdba74');
    eyes(ctx, 50 + hw * 0.4, 30, 6, 12, false);
  },
  // Clay water filter shell + tortoise.
  jabutifiltro: (ctx, f, hw) => {
    legs(ctx, 50, hw * 0.9, 84, f, '#65a30d');
    box(ctx, 50 - hw * 0.85, 10, hw * 1.7, 80, '#c2410c', 18);
    box(ctx, 50 - hw * 0.85, 40, hw * 1.7, 8, '#9a3412', 2);
    box(ctx, 50 - hw * 0.6, 2, hw * 1.2, 12, '#ea580c', 4);
    box(ctx, 50 + hw * 0.6, 54, 14, 5, '#cbd5e1', 2);
    ellipse(ctx, 50 + hw * 1.0, 32, 14, 12, '#84cc16');
    eyes(ctx, 50 + hw * 1.0, 30, 4.5, 9, f === 2);
    if (f === 2) for (let i = 0; i < 4; i++) ellipse(ctx, 50 + hw * 1.4 + i * 8, 56, 3, 2, '#7dd3fc', '');
  },
  // Pão de queijo + capybara.
  capiqueijo: (ctx, f, hw) => {
    legs(ctx, 50, hw, 80, f, '#78350f');
    ellipse(ctx, 50, 54, hw, 40, '#fbbf24', '#b45309');
    for (let i = 0; i < 6; i++)
      ellipse(ctx, 50 - hw * 0.6 + i * hw * 0.24, 40 + (i % 2) * 16, 3, 2, '#d97706', '');
    ellipse(ctx, 50 + hw * 0.75, 38, 16, 13, '#a16207');
    ellipse(ctx, 50 + hw * 0.62, 24, 4, 4, '#78350f');
    ellipse(ctx, 50 + hw * 0.85, 36, 2.5, 2.5, '#111827', '');
  },
  // Motorbike + caramelo street dog riding it; the attack frame pops a wheelie.
  motomelo: (ctx, f, hw) => {
    const attack = f === 2;
    const lift = attack ? 14 : 0;
    const spin = f * 0.8;
    ctx.save();
    if (attack) {
      ctx.translate(50 - hw * 0.65, 84);
      ctx.rotate(-0.28);
      ctx.translate(-(50 - hw * 0.65), -84);
    }
    const wheel = (x: number) => {
      ellipse(ctx, x, 84, 15, 15, '#1f2937');
      ellipse(ctx, x, 84, 6, 6, '#9ca3af');
      line(
        ctx,
        x + Math.cos(spin) * 12,
        84 + Math.sin(spin) * 12,
        x - Math.cos(spin) * 12,
        84 - Math.sin(spin) * 12,
        '#6b7280',
        2,
      );
    };
    wheel(50 - hw * 0.65);
    wheel(50 + hw * 0.65);
    poly(ctx, [50 - hw * 0.65, 84, 50 - hw * 0.2, 60, 50 + hw * 0.4, 60, 50 + hw * 0.65, 84], '#dc2626');
    box(ctx, 50 - hw * 0.35, 50, hw * 0.75, 14, '#ef4444', 6);
    line(ctx, 50 + hw * 0.45, 62, 50 + hw * 0.55, 34, '#374151', 4);
    line(ctx, 50 + hw * 0.45, 34, 50 + hw * 0.7, 30, '#374151', 4);
    ellipse(ctx, 50 + hw * 0.78, 50, 6, 6, '#fde68a');
    // The dog: body on the seat, paws on the handlebars.
    ellipse(ctx, 50 - hw * 0.1, 40, 20, 13, '#d97706');
    line(ctx, 50 + hw * 0.1, 40, 50 + hw * 0.45, 34, '#b45309', 5);
    poly(ctx, [50 - hw * 0.4, 36, 50 - hw * 0.75, 24 - lift / 2, 50 - hw * 0.35, 44], '#d97706');
    ellipse(ctx, 50 + hw * 0.3, 22, 14, 12, '#d97706');
    poly(ctx, [50 + hw * 0.12, 14, 50 + hw * 0.1, -2, 50 + hw * 0.3, 12], '#b45309');
    ellipse(ctx, 50 + hw * 0.55, 26, 7, 5, '#fcd34d');
    ellipse(ctx, 50 + hw * 0.66, 24, 2.5, 2.2, '#111827', '');
    eyes(ctx, 50 + hw * 0.36, 18, 3.6, 7, attack);
    if (attack) teeth(ctx, 50 + hw * 0.5, 30, 9, true);
    else ellipse(ctx, 50 + hw * 0.52, 32, 3, 4, '#f472b6');
    ctx.restore();
  },
  // Red plastic bar chair + a marmoset riding it; the attack frame winds up a bottle-cap throw.
  micadeira: (ctx, f, hw) => {
    const attack = f === 2;
    const step = f === 0 ? 4 : f === 1 ? -4 : 0;
    for (const [x, d] of [
      [50 - hw * 0.8, step],
      [50 - hw * 0.4, -step],
      [50 + hw * 0.4, step],
      [50 + hw * 0.8, -step],
    ])
      line(ctx, x, 62, x + d, 98, '#b91c1c', 5);
    box(ctx, 50 - hw * 0.95, 56, hw * 1.9, 10, '#dc2626', 4);
    box(ctx, 50 - hw * 0.95, 12, 10, 48, '#dc2626', 4);
    for (let i = 0; i < 3; i++) box(ctx, 50 - hw * 0.95 + 2, 18 + i * 12, 6, 6, '#7f1d1d', 1, '');
    // The mico: striped tail hanging off the seat, white ear tufts.
    line(ctx, 50 - hw * 0.3, 58, 50 - hw * 0.55, 92, '#57534e', 4);
    for (let i = 0; i < 3; i++) {
      const x = 50 - hw * (0.32 + i * 0.07);
      line(ctx, x - 4, 66 + i * 9, x + 4, 66 + i * 9, '#e7e5e4', 2);
    }
    ellipse(ctx, 50, 44, 14, 14, '#78716c');
    line(ctx, 58, 40, 50 + hw * 0.6, attack ? 12 : 46, '#78716c', 5);
    if (attack) ellipse(ctx, 50 + hw * 0.62, 10, 5, 5, '#fbbf24', '#b91c1c');
    ellipse(ctx, 54, 24, 13, 12, '#a8a29e');
    ellipse(ctx, 42, 14, 6, 7, '#f5f5f4');
    ellipse(ctx, 66, 14, 6, 7, '#f5f5f4');
    ellipse(ctx, 56, 28, 8, 6, '#e7e5e4', '');
    eyes(ctx, 56, 22, 3.6, 9, attack);
    if (attack) teeth(ctx, 56, 30, 8, true);
  },
  // Electric fan + wolf.
  ventilobo: (ctx, f, hw) => {
    line(ctx, 50, 60, 50, 92, '#475569', 6);
    ellipse(ctx, 50, 96, hw * 0.7, 4, '#334155');
    ellipse(ctx, 50, 40, hw, hw, '#e2e8f0', '#334155');
    ctx.save();
    ctx.translate(50, 40);
    ctx.rotate(f * 0.7);
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ellipse(ctx, 0, -hw * 0.5, hw * 0.25, hw * 0.45, '#60a5fa');
    }
    ctx.restore();
    poly(ctx, [50 - hw * 0.7, 10, 50 - hw * 0.4, -10, 50 - hw * 0.1, 12], '#6b7280');
    poly(ctx, [50 + hw * 0.1, 12, 50 + hw * 0.4, -10, 50 + hw * 0.7, 10], '#6b7280');
    ellipse(ctx, 50, 40, 10, 10, '#6b7280');
    eyes(ctx, 50, 38, 4, 9, f === 2);
  },
  // Tyre + tapir.
  pneuanta: (ctx, f, hw) => {
    ctx.save();
    ctx.translate(50, 56);
    ctx.rotate(f * 0.8);
    ellipse(ctx, 0, 0, hw, 42, '#1f2937', '#000');
    ellipse(ctx, 0, 0, hw * 0.5, 20, '#64748b');
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      box(ctx, -3, -42, 6, 8, '#374151', 1, '');
    }
    ctx.restore();
    ellipse(ctx, 50 + hw * 0.8, 36, 16, 11, '#57534e');
    line(ctx, 50 + hw * 1.1, 38, 50 + hw * 1.5, 46, '#57534e', 6);
    eyes(ctx, 50 + hw * 0.7, 32, 4, 8, f === 2);
  },
  // Toilet plunger + piranha, popping from a puddle.
  desentupiranha: (ctx, f, hw) => {
    ellipse(ctx, 50, 96, hw * 1.4, 6, '#4ade80', '#166534');
    const rise = f === 2 ? 0 : 30;
    box(ctx, 50 - 4, rise - 6, 8, 20, '#a16207', 2);
    ellipse(ctx, 50, rise + 18, hw * 0.75, 10, '#dc2626');
    ellipse(ctx, 50, rise + 52, hw, 36 - rise / 2, '#84cc16');
    teeth(ctx, 50 + hw * 0.3, rise + 50, hw, f === 2);
    eyes(ctx, 50 - hw * 0.2, rise + 38, 5, 10, f === 2);
  },
  // Brown glass beer bottle + bat.
  cervejego: (ctx, f, hw) => {
    wings(ctx, 50, 52, hw * 2.2, f, '#292524');
    box(ctx, 50 - hw * 0.5, 40, hw, 54, '#78350f', 10);
    poly(ctx, [50 - hw * 0.5, 46, 50 - hw * 0.18, 18, 50 + hw * 0.18, 18, 50 + hw * 0.5, 46], '#78350f');
    box(ctx, 50 - hw * 0.18, 4, hw * 0.36, 18, '#78350f', 2);
    box(ctx, 50 - hw * 0.24, 0, hw * 0.48, 7, '#facc15', 2);
    box(ctx, 50 - hw * 0.5, 62, hw, 18, '#fef3c7', 2);
    line(ctx, 50 - hw * 0.3, 44, 50 - hw * 0.3, 88, '#fbbf2466', 3);
    eyes(ctx, 50, 52, 5, 10, f === 2);
    if (f === 2) ellipse(ctx, 50, 98, 4, 5, '#f59e0b', '');
  },
  // Potted fern + anaconda.
  samambacuri: (ctx, f, hw) => {
    const grounded = f === 2;
    box(ctx, 50 - hw * 0.8, grounded ? 64 : 4, hw * 1.6, 34, '#b45309', 4);
    for (let i = 0; i < 6; i++)
      line(ctx, 50, grounded ? 64 : 6, 50 - hw * 1.3 + i * hw * 0.52, grounded ? 40 : -12, '#16a34a', 4);
    ctx.beginPath();
    ctx.moveTo(50, grounded ? 70 : 36);
    ctx.bezierCurveTo(50 + hw, 50, 50 - hw, 80, 50 + hw * (f === 1 ? 1.2 : 0.8), grounded ? 60 : 90);
    ctx.strokeStyle = '#047857';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ellipse(ctx, 50 + hw * (f === 1 ? 1.2 : 0.8), grounded ? 58 : 90, 10, 8, '#065f46');
    eyes(ctx, 50 + hw * (f === 1 ? 1.2 : 0.8), grounded ? 55 : 87, 3.2, 7, grounded);
  },
  // Gas stove + jaguar.
  fogaoonca: (ctx, f, hw) => {
    legs(ctx, 50, hw * 1.2, 86, f, '#a16207');
    box(ctx, 50 - hw, 26, hw * 2, 62, '#f8fafc', 6);
    box(ctx, 50 - hw * 0.8, 46, hw * 1.6, 30, '#1f2937', 4);
    for (let i = 0; i < 3; i++) ellipse(ctx, 50 - hw * 0.5 + i * hw * 0.5, 28, 7, 3, '#334155');
    if (f === 2)
      for (let i = 0; i < 3; i++)
        poly(
          ctx,
          [
            50 - hw * 0.5 + i * hw * 0.5 - 5,
            26,
            50 - hw * 0.5 + i * hw * 0.5,
            8,
            50 - hw * 0.5 + i * hw * 0.5 + 5,
            26,
          ],
          '#f97316',
          '',
        );
    ellipse(ctx, 50 + hw * 1.1, 30, 16, 14, '#f59e0b');
    for (let i = 0; i < 4; i++) ellipse(ctx, 50 + hw + (i % 2) * 8, 24 + i * 4, 2, 2, '#78350f', '');
    eyes(ctx, 50 + hw * 1.15, 26, 4, 9, f === 2);
  },
  // Water tank + alligator: the lid is its jaw.
  jacarecaixa: (ctx, f, hw) => {
    const open = f === 2;
    legs(ctx, 50, hw * 1.2, 84, f, '#15803d');
    box(ctx, 50 - hw, 30, hw * 2, 58, '#0ea5e9', 8);
    for (let i = 0; i < 3; i++) line(ctx, 50 - hw, 44 + i * 14, 50 + hw, 44 + i * 14, '#0369a1', 2.5);
    ctx.save();
    ctx.translate(50 - hw, 30);
    ctx.rotate(open ? -0.5 : 0);
    box(ctx, 0, -12, hw * 2.2, 12, '#15803d', 4);
    ctx.restore();
    if (open) teeth(ctx, 50, 30, hw * 1.5, false);
    eyes(ctx, 50, open ? 0 : 14, 6, 16, open);
  },
  // TV antenna + hawk.
  antenagaviao: (ctx, f, hw) => {
    wings(ctx, 50, 50, hw * 1.8, f, '#78716c');
    line(ctx, 50, 50, 50 - hw * 1.2, 0, '#cbd5e1', 3);
    line(ctx, 50, 50, 50 + hw * 1.2, 0, '#cbd5e1', 3);
    ellipse(ctx, 50, 60, hw * 0.6, 30, '#a8a29e');
    poly(ctx, [50 + 10, 46, 50 + 24, 54, 50 + 10, 60], '#facc15');
    eyes(ctx, 50 + 2, 46, 5, 10, f === 2);
    if (f === 2) ellipse(ctx, 50, 96, hw * 0.5, 4, '#e879f9', '');
  },
  // The 1-HP cheese puff a Capiqueijo pops into.
  queijinho: (ctx, f) => {
    ellipse(ctx, 50, f === 1 ? 50 : 56, 44, 40, '#fcd34d', '#b45309');
    ellipse(ctx, 34, 44, 6, 6, '#fff', '');
    ellipse(ctx, 62, 44, 6, 6, '#fff', '');
    ellipse(ctx, 35, 45, 3, 3, '#111827', '');
    ellipse(ctx, 63, 45, 3, 3, '#111827', '');
  },
  // --- Expansion mutants (expansion_spec.md §3) ---
  // Orelhão payphone dome + pigeon, perched on its post (the post itself is drawn in the stage).
  pomborelhao: (ctx, f, hw) => {
    const ring = f === 2 ? 3 : 0;
    ellipse(ctx, 50, 66, hw * 0.75, 26, '#94a3b8');
    wings(ctx, 50, 64, hw * 1.1, f, '#64748b');
    ctx.beginPath();
    ctx.ellipse(50, 40, hw + ring, 34, 0, Math.PI, 0);
    ctx.lineTo(50 + hw + ring, 52);
    ctx.lineTo(50 - hw - ring, 52);
    ctx.closePath();
    ctx.fillStyle = '#2563eb';
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.stroke();
    box(ctx, 50 - 6, 18, 12, 18, '#e5e7eb', 2);
    ellipse(ctx, 50 + hw * 0.5, 62, 10, 9, '#cbd5e1');
    poly(ctx, [50 + hw * 0.5 + 8, 60, 50 + hw * 0.5 + 18, 64, 50 + hw * 0.5 + 8, 67], '#f97316');
    eyes(ctx, 50 + hw * 0.4, 58, 4, 8, f === 2);
    line(ctx, 46, 92, 44, 100, '#f97316', 3);
    line(ctx, 56, 92, 58, 100, '#f97316', 3);
    if (f === 2) ellipse(ctx, 50 + hw * 0.5 + 22, 64, 5, 5, '#ca8a04');
  },
  // Bug-zapper racket + mosquito: a mesh head on a long proboscis.
  raquetilongo: (ctx, f, hw) => {
    wings(ctx, 50, 50, hw * 1.4, f, '#e0f2fe');
    line(ctx, 50 - hw * 0.4, 66, 50 - hw * 1.1, 96, '#1f2937', 2.5);
    line(ctx, 50 + hw * 0.2, 66, 50 + hw * 0.6, 96, '#1f2937', 2.5);
    ellipse(ctx, 50 - hw * 0.4, 62, hw * 0.7, 14, '#1f2937');
    ellipse(ctx, 50 + hw * 0.35, 46, hw * 0.65, 30, '#facc15');
    for (let i = -2; i <= 2; i++) {
      line(ctx, 50 + hw * 0.35 + i * hw * 0.22, 20, 50 + hw * 0.35 + i * hw * 0.22, 72, '#a16207', 1.2);
      line(
        ctx,
        50 + hw * 0.35 - hw * 0.55,
        46 + i * 10,
        50 + hw * 0.35 + hw * 0.55,
        46 + i * 10,
        '#a16207',
        1.2,
      );
    }
    line(ctx, 50 + hw * 0.35, 76, 50 + hw * 0.35, 98, f === 2 ? '#a3e635' : '#334155', 3);
    eyes(ctx, 50 + hw * 0.35, 40, 6, 14, f === 2);
    if (f === 2)
      for (const dx of [-8, 8])
        line(ctx, 50 + hw * 0.35 + dx, 82, 50 + hw * 0.35 + dx * 1.6, 96, '#d9f99d', 2);
  },
  // Traffic cone + lizard; the attack frame is tucked all the way under the cone.
  conelango: (ctx, f, hw) => {
    const tuck = f === 2;
    if (!tuck) {
      legs(ctx, 50, hw * 0.9, 86, f, '#65a30d');
      line(ctx, 50 - hw * 0.6, 84, 50 - hw * 1.5, 94 + (f === 1 ? -4 : 0), '#65a30d', 5);
      ellipse(ctx, 50 + hw * 0.85, 74, 12, 9, '#84cc16');
      eyes(ctx, 50 + hw * 0.9, 70, 4, 8, false);
    }
    const top = tuck ? 18 : 6;
    poly(ctx, [50, top, 50 + hw * 0.75, tuck ? 96 : 84, 50 - hw * 0.75, tuck ? 96 : 84], '#f97316');
    for (const y of [0.4, 0.65]) {
      const yy = top + (88 - top) * y;
      const half = hw * 0.75 * y;
      line(ctx, 50 - half, yy, 50 + half, yy, '#f8fafc', 5);
    }
    box(ctx, 50 - hw, tuck ? 92 : 82, hw * 2, 6, '#ea580c', 2);
    if (tuck) eyes(ctx, 50 + hw * 0.3, 88, 3.5, 8, true);
  },
  // Mousetrap + sewer rat, half out of its cracked grate.
  ratoeirao: (ctx, f, hw) => {
    box(ctx, 50 - hw, 86, hw * 2, 12, '#57534e', 2);
    for (let i = 1; i < 4; i++)
      line(ctx, 50 - hw + (i * hw) / 2, 86, 50 - hw + (i * hw) / 2, 98, '#292524', 2);
    ellipse(ctx, 50, 66, hw * 0.75, 26, '#78716c');
    ellipse(ctx, 50 + hw * 0.55, 46, 18, 15, '#a8a29e');
    ellipse(ctx, 50 + hw * 0.3, 30, 7, 8, '#fda4af');
    ellipse(ctx, 50 + hw * 0.85, 32, 6, 7, '#fda4af');
    ellipse(ctx, 50 + hw * 0.55 + 18, 50, 3, 3, '#111827', '');
    eyes(ctx, 50 + hw * 0.55, 42, 4.5, 10, f === 2);
    box(ctx, 50 - hw * 0.9, 54, hw * 1.0, 18, '#d6a76c', 2);
    line(ctx, 50 - hw * 0.9, 63, 50 + hw * 0.1, 63, '#94a3b8', 2.5);
    line(ctx, 50 - hw * 0.4, f === 2 ? 40 : 54, 50 - hw * 0.4, 63, '#94a3b8', 2.5);
  },
  // Amethyst geode + porcupine: a crystal-quilled ball; the attack frame is curled up tight.
  ouricoametista: (ctx, f, hw) => {
    const curled = f === 2;
    if (!curled) legs(ctx, 50, hw * 0.8, 86, f, '#4c1d95');
    const cy = curled ? 60 : 56;
    const r = curled ? hw * 0.95 : hw;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      poly(
        ctx,
        [
          50 + Math.cos(a - 0.15) * r * 0.8,
          cy + Math.sin(a - 0.15) * 36,
          50 + Math.cos(a) * (r + 14),
          cy + Math.sin(a) * 52,
          50 + Math.cos(a + 0.15) * r * 0.8,
          cy + Math.sin(a + 0.15) * 36,
        ],
        i % 2 ? '#c4b5fd' : '#a78bfa',
      );
    }
    ellipse(ctx, 50, cy, r, curled ? 38 : 34, '#7c3aed');
    if (!curled) {
      ellipse(ctx, 50 + hw * 0.75, cy + 8, 11, 10, '#ddd6fe');
      eyes(ctx, 50 + hw * 0.55, cy - 4, 5, 10, false);
    } else ellipse(ctx, 50, cy, r * 0.5, 16, '#a78bfa', '');
  },
  // Kite + hyacinth macaw: a diamond kite body with blue wings and a long tail.
  ararapipa: (ctx, f, hw) => {
    line(ctx, 50 - hw * 0.4, 70, 50 - hw * 1.3, 96, '#f472b6', 2);
    line(ctx, 50 - hw * 1.0, 84, 50 - hw * 1.2, 90, '#facc15', 3);
    wings(ctx, 50, 50, hw * 1.3, f, '#1d4ed8');
    poly(ctx, [50, 10, 50 + hw * 0.7, 48, 50, 86, 50 - hw * 0.7, 48], '#38bdf8');
    line(ctx, 50, 10, 50, 86, '#0c4a6e', 1.6);
    line(ctx, 50 - hw * 0.7, 48, 50 + hw * 0.7, 48, '#0c4a6e', 1.6);
    ellipse(ctx, 50 + hw * 0.55, 34, 10, 9, '#2563eb');
    poly(ctx, [50 + hw * 0.55 + 8, 30, 50 + hw * 0.55 + 18, 38, 50 + hw * 0.55 + 6, 42], '#facc15');
    eyes(ctx, 50 + hw * 0.5, 31, 3.5, 7, f === 2);
    if (f === 2) ellipse(ctx, 50 + hw * 0.9, 66, 7, 7, '#b45309');
  },
  // Pliers + yellow scorpion: plier claws up front, a coiled spring stinger over its back.
  escorpiaoalicate: (ctx, f, hw) => {
    for (let i = -1; i <= 1; i++) {
      line(ctx, 50 + i * hw * 0.4, 82, 50 + i * hw * 0.5 - 8, 98, '#78350f', 3);
      line(ctx, 50 + i * hw * 0.4, 82, 50 + i * hw * 0.5 + 8, 98, '#78350f', 3);
    }
    ellipse(ctx, 50, 76, hw * 0.8, 16, '#f59e0b');
    for (let i = 0; i < 4; i++) {
      const a = Math.PI * (1.05 + i * 0.25);
      ellipse(ctx, 50 - hw * 0.45 + Math.cos(a) * 18, 60 + Math.sin(a) * 26, 6, 6, '#fbbf24');
    }
    line(ctx, 50 - hw * 0.25, 30, 50 + hw * 0.05, f === 2 ? 22 : 36, '#94a3b8', 3);
    const claw = f === 2 ? 10 : 4;
    line(ctx, 50 + hw * 0.6, 74, 50 + hw * 1.3, 66 - claw, '#ef4444', 5);
    line(ctx, 50 + hw * 0.6, 78, 50 + hw * 1.3, 82 + claw, '#ef4444', 5);
    line(ctx, 50 + hw * 1.3, 66 - claw, 50 + hw * 1.55, 72, '#94a3b8', 3);
    line(ctx, 50 + hw * 1.3, 82 + claw, 50 + hw * 1.55, 76, '#94a3b8', 3);
    eyes(ctx, 50 + hw * 0.45, 70, 3.5, 8, f === 2);
  },
  // Paint can + queen ant: the can is its abdomen, dripping magenta.
  tintajura: (ctx, f, hw) => {
    for (let i = -1; i <= 1; i++)
      line(ctx, 50 + i * hw * 0.35, 70, 50 + i * hw * 0.6 + (f === 1 ? 4 : -4), 98, '#111827', 2.5);
    box(ctx, 50 - hw, 42, hw * 1.05, 44, '#cbd5e1', 4);
    box(ctx, 50 - hw, 42, hw * 1.05, 10, '#ec4899', 3);
    for (let i = 0; i < 3; i++) ellipse(ctx, 50 - hw + 6 + i * 9, 56 + i * 6, 2.5, 4, '#ec4899', '');
    ellipse(ctx, 50 + hw * 0.25, 60, 9, 10, '#7f1d1d');
    ellipse(ctx, 50 + hw * 0.7, 44, 12, 11, '#991b1b');
    line(ctx, 50 + hw * 0.6, 34, 50 + hw * 0.4, 16, '#111827', 2);
    line(ctx, 50 + hw * 0.8, 34, 50 + hw * 1.1, 16, '#111827', 2);
    eyes(ctx, 50 + hw * 0.75, 42, 3.5, 8, f === 2);
    if (f === 2) ellipse(ctx, 50 + hw * 1.2, 30, 6, 5, '#f472b6', '');
  },
  // CRT TV + owl: the screen is its face, ear tufts are the antennas.
  corujatv: (ctx, f, hw) => {
    line(ctx, 50 - hw * 0.4, 20, 50 - hw * 0.9, 0, '#cbd5e1', 2.5);
    line(ctx, 50 + hw * 0.4, 20, 50 + hw * 0.9, 0, '#cbd5e1', 2.5);
    wings(ctx, 50, 60, hw * 1.05, f, '#6d28d9');
    box(ctx, 50 - hw, 18, hw * 2, 64, '#4c1d95', 10);
    box(ctx, 50 - hw * 0.78, 26, hw * 1.56, 44, f === 2 ? '#e0e7ff' : '#1e1b4b', 8);
    if (f === 2)
      for (let i = 0; i < 6; i++)
        line(ctx, 50 - hw * 0.7, 30 + i * 7, 50 + hw * 0.7, 30 + i * 7, '#a5b4fc', 1.4);
    else {
      ellipse(ctx, 50 - hw * 0.35, 46, 9, 9, '#facc15');
      ellipse(ctx, 50 + hw * 0.35, 46, 9, 9, '#facc15');
      ellipse(ctx, 50 - hw * 0.3, 47, 4, 4, '#111827', '');
      ellipse(ctx, 50 + hw * 0.4, 47, 4, 4, '#111827', '');
    }
    poly(ctx, [50 - 4, 58, 50 + 4, 58, 50, 66], '#f59e0b');
    line(ctx, 50 - 8, 82, 50 - 10, 98, '#f59e0b', 3);
    line(ctx, 50 + 8, 82, 50 + 10, 98, '#f59e0b', 3);
  },
  // Traffic light + rhea: a tall neck carrying the three-lamp head. In play the lit lamp follows its cycle.
  emasemaforo: (ctx, f, hw) => {
    legs(ctx, 50, hw * 0.6, 70, f, '#a16207');
    ellipse(ctx, 50, 62, hw * 1.15, 14, '#a8a29e');
    for (let i = 0; i < 4; i++)
      line(ctx, 50 - hw * 1.1, 58 + i * 3, 50 - hw * 1.7, 64 + i * 4, '#78716c', 2.5);
    line(ctx, 50 + hw * 0.2, 54, 50 + hw * 0.3, 34, '#d6d3d1', 6);
    box(ctx, 50 + hw * 0.3 - 9, 2, 18, 34, '#1f2937', 4);
    ellipse(ctx, 50 + hw * 0.3, 9, 4.5, 4.5, f === 2 ? '#ef4444' : '#7f1d1d');
    ellipse(ctx, 50 + hw * 0.3, 19, 4.5, 4.5, f === 2 ? '#78350f' : '#a16207');
    ellipse(ctx, 50 + hw * 0.3, 29, 4.5, 4.5, f === 2 ? '#14532d' : '#22c55e');
    poly(ctx, [50 + hw * 0.3 + 9, 14, 50 + hw * 0.3 + 18, 18, 50 + hw * 0.3 + 9, 22], '#facc15');
  },
  // Stacked PVC pipes + jabiru stork: pipe-segment neck, red collar, black beak.
  tuiuiucano: (ctx, f, hw) => {
    const pump = f === 2 ? -4 : 0;
    line(ctx, 50 - 5, 70, 50 - 6, 98, '#111827', 3);
    line(ctx, 50 + 5, 70, 50 + 6, 98, '#111827', 3);
    ellipse(ctx, 50, 64, hw * 1.05, 14, '#f8fafc');
    poly(ctx, [50 - hw * 1.05, 62, 50 - hw * 1.6, 70, 50 - hw * 0.6, 74], '#111827');
    for (let i = 0; i < 4; i++)
      box(ctx, 50 + hw * 0.1 - 6, 50 - i * 10 + pump * (i / 3), 12, 10, i % 2 ? '#e2e8f0' : '#cbd5e1', 2);
    box(ctx, 50 + hw * 0.1 - 7, 48, 14, 6, '#dc2626', 2);
    ellipse(ctx, 50 + hw * 0.1, 12 + pump, 8, 7, '#111827');
    poly(
      ctx,
      [50 + hw * 0.1 + 4, 10 + pump, 50 + hw * 0.1 + 24, 16 + pump, 50 + hw * 0.1 + 4, 18 + pump],
      '#1f2937',
    );
    ellipse(ctx, 50 + hw * 0.1 + 2, 10 + pump, 2, 2, '#fff', '');
    if (f === 2) ellipse(ctx, 50 + hw * 0.1 + 26, 16 + pump, 5, 4, '#5eead4', '');
  },
  // Transmission pylon + capuchin troop: a lattice tower, sparking insulators on top, monkeys clinging on.
  torremacaco: (ctx, f, hw) => {
    const sway = f === 1 ? 2 : f === 0 ? -2 : 0;
    line(ctx, 50 - hw * 0.9, 98, 50 - hw * 0.25, 14, '#64748b', 3);
    line(ctx, 50 + hw * 0.9, 98, 50 + hw * 0.25, 14, '#64748b', 3);
    for (let i = 0; i < 6; i++) {
      const y1 = 98 - i * 14;
      const y2 = y1 - 14;
      const w1 = hw * (0.9 - i * 0.11);
      const w2 = hw * (0.9 - (i + 1) * 0.11);
      line(ctx, 50 - w1, y1, 50 + w2, y2, '#94a3b8', 1.6);
      line(ctx, 50 + w1, y1, 50 - w2, y2, '#94a3b8', 1.6);
    }
    line(ctx, 50 - hw * 1.1, 22, 50 + hw * 1.1, 22, '#475569', 3);
    for (const dx of [-hw * 1.0, 0, hw * 1.0]) {
      ellipse(ctx, 50 + dx, 28, 3, 5, '#f1f5f9');
      if (f === 2) ellipse(ctx, 50 + dx, 32, 4, 4, '#fde047', '');
    }
    ellipse(ctx, 50, 10, 6, 6, f === 2 ? '#fde047' : '#22d3ee');
    for (const [mx, my] of [
      [-0.5, 50],
      [0.45, 70],
      [-0.3, 84],
    ]) {
      ellipse(ctx, 50 + hw * mx + sway, my, 5, 5, '#78350f');
      ellipse(ctx, 50 + hw * mx + sway + 1, my - 1, 2.6, 2.6, '#fde68a', '');
    }
  },
  // Squeegee + coati: a striped tail up, the rubber squeegee blade for a snout.
  quatirodo: (ctx, f, hw) => {
    const slide = f === 2;
    if (!slide) legs(ctx, 50, hw * 0.8, 80, f, '#78350f');
    for (let i = 0; i < 4; i++)
      line(
        ctx,
        50 - hw * 0.8 - i * 3,
        64 - i * 12,
        50 - hw * 0.8 - (i + 1) * 3,
        64 - (i + 1) * 12,
        i % 2 ? '#fef3c7' : '#92400e',
        5,
      );
    ellipse(ctx, 50, slide ? 78 : 66, hw * 0.9, slide ? 12 : 18, '#a16207');
    ellipse(ctx, 50 + hw * 0.6, slide ? 74 : 58, 10, 9, '#d6d3d1');
    line(ctx, 50 + hw * 0.9, slide ? 78 : 62, 50 + hw * 1.4, slide ? 88 : 70, '#b45309', 3);
    box(ctx, 50 + hw * 1.3, slide ? 84 : 64, 5, 14, '#111827', 1);
    eyes(ctx, 50 + hw * 0.55, slide ? 72 : 55, 3.5, 7, slide);
    if (slide) for (let i = 0; i < 3; i++) ellipse(ctx, 50 - hw * 0.4 - i * 9, 96, 4, 2.5, '#ccfbf1', '');
  },
  // Shuttlecock + hummingbird: a feathered skirt for a tail, a long needle beak.
  beijapeteca: (ctx, f, hw) => {
    const dive = f === 2;
    ctx.save();
    if (dive) {
      ctx.translate(50, 50);
      ctx.rotate(Math.PI / 2);
      ctx.translate(-50, -50);
    }
    wings(ctx, 50, 48, hw * 1.2, f, '#14b8a6');
    for (let i = -2; i <= 2; i++) line(ctx, 50 - hw * 0.4, 52, 50 - hw * 1.4, 52 + i * 10, '#f8fafc', 4);
    ellipse(ctx, 50 - hw * 0.2, 52, hw * 0.45, 12, '#fb7185');
    ellipse(ctx, 50 + hw * 0.35, 48, 11, 10, '#10b981');
    line(ctx, 50 + hw * 0.35 + 8, 48, 50 + hw * 1.3, 50, '#111827', 2);
    eyes(ctx, 50 + hw * 0.35, 46, 3.5, 7, dive);
    ctx.restore();
  },
  // Retro fridge + penguin: a rounded cream fridge, the penguin bursting out of the freezer on top.
  pinguimgeladeira: (ctx, f, hw) => {
    const open = f === 2;
    const rattle = f === 1 ? 1.5 : 0;
    ellipse(ctx, 50 - hw * 0.4, 97, 7, 3, '#f97316');
    ellipse(ctx, 50 + hw * 0.4, 97, 7, 3, '#f97316');
    box(ctx, 50 - hw + rattle, 34, hw * 2, 62, '#fef3c7', 8);
    line(ctx, 50 - hw + rattle, 50, 50 + hw + rattle, 50, '#d6d3d1', 2);
    if (open) {
      box(ctx, 50 + hw - 2, 50, hw * 0.7, 44, '#fde68a', 4);
      box(ctx, 50 - hw * 0.8, 54, hw * 1.6, 38, '#bae6fd', 4);
      for (const [dx, dy] of [
        [-0.4, 64],
        [0.2, 72],
        [-0.1, 82],
      ])
        box(ctx, 50 + hw * dx, dy, 7, 7, '#e0f2fe', 1.5);
    } else {
      line(ctx, 50 + hw * 0.7 + rattle, 58, 50 + hw * 0.7 + rattle, 78, '#94a3b8', 3);
      ellipse(ctx, 50 - hw * 0.3, 80, 4, 3, '#a16207', '');
    }
    wings(ctx, 50, 30, hw * 1.15, f, '#111827');
    ellipse(ctx, 50, 26, hw * 0.75, 16, '#111827');
    ellipse(ctx, 50 + hw * 0.1, 30, hw * 0.45, 11, '#f8fafc');
    poly(ctx, [50 + hw * 0.55, 22, 50 + hw * 1.05, 26, 50 + hw * 0.55, 30], '#f59e0b');
    eyes(ctx, 50 + hw * 0.3, 20, 3.2, 7, open);
  },
  // Extension ladder + praying mantis: a thin green body, ladder-segment scythe arms raised high.
  louvaescada: (ctx, f, hw) => {
    const chop = f === 2;
    line(ctx, 50 - 4, 64, 50 - hw * 0.7, 98, '#65a30d', 2.5);
    line(ctx, 50 + 4, 64, 50 + hw * 0.6, 98, '#65a30d', 2.5);
    box(ctx, 50 - hw * 0.7 - 3, 96, 6, 3, '#111827', 1);
    box(ctx, 50 + hw * 0.6 - 3, 96, 6, 3, '#111827', 1);
    ellipse(ctx, 50 - hw * 0.2, 70, 6, 16, '#84cc16');
    line(ctx, 50, 56, 50 + hw * 0.15, 22, '#65a30d', 4);
    const tipX = chop ? 50 + hw * 2.2 : 50 + hw * 0.9;
    const tipY = chop ? 92 : 4;
    for (const off of [-2.5, 2.5]) line(ctx, 50 + hw * 0.15 + off, 34, tipX + off, tipY, '#cbd5e1', 2);
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      const x = 50 + hw * 0.15 + (tipX - 50 - hw * 0.15) * t;
      const y = 34 + (tipY - 34) * t;
      line(ctx, x - 3, y, x + 3, y, '#94a3b8', 1.4);
    }
    poly(ctx, [50 + hw * 0.15 - 9, 18, 50 + hw * 0.15 + 9, 18, 50 + hw * 0.15 + 2, 30], '#a3e635');
    line(ctx, 50 + hw * 0.1, 18, 50 - hw * 0.3, 2, '#3f6212', 1.4);
    line(ctx, 50 + hw * 0.2, 18, 50 + hw * 0.6, 2, '#3f6212', 1.4);
    eyes(ctx, 50 + hw * 0.15, 20, 3, 7, chop);
  },
  // Factory chimney + paper wasp: a brick stack, its top crowned by a glowing papery hive.
  marimbondochamine: (ctx, f, hw) => {
    const puff = f === 2;
    box(ctx, 50 - hw * 0.75, 30, hw * 1.5, 68, '#9a3412', 3);
    for (let i = 0; i < 6; i++) {
      const y = 36 + i * 10;
      line(ctx, 50 - hw * 0.75, y, 50 + hw * 0.75, y, '#7c2d12', 1.2);
      line(
        ctx,
        50 + (i % 2 ? -hw * 0.2 : hw * 0.25),
        y,
        50 + (i % 2 ? -hw * 0.2 : hw * 0.25),
        y + 10,
        '#7c2d12',
        1.2,
      );
    }
    box(ctx, 50 - hw * 0.85, 44, hw * 1.7, 4, '#374151', 1);
    box(ctx, 50 - hw * 0.85, 74, hw * 1.7, 4, '#374151', 1);
    ellipse(ctx, 50, 18, hw * (puff ? 1.05 : 0.9), puff ? 17 : 15, '#d6d3d1');
    for (let i = 0; i < 3; i++)
      line(ctx, 50 - hw * 0.8, 12 + i * 6, 50 + hw * 0.8, 12 + i * 6, '#a8a29e', 1.2);
    for (const dx of [-0.35, 0.05, 0.45])
      ellipse(ctx, 50 + hw * dx, 20, 3.5, 3.5, puff ? '#fde047' : '#f59e0b', '');
    wings(ctx, 50 + hw * 0.55, 10, hw * 0.5, f, '#fef3c7');
    ellipse(ctx, 50 + hw * 0.6, 12, 6, 4, '#facc15');
    line(ctx, 50 + hw * 0.6 - 3, 12, 50 + hw * 0.6 + 3, 12, '#111827', 1.5);
    eyes(ctx, 50 + hw * 0.7, 10, 2.2, 5, puff);
    if (puff)
      for (let i = 0; i < 3; i++) ellipse(ctx, 50 - hw * 0.4 + i * 8, -2 - i * 4, 4, 3, '#6b7280', '');
  },
  // Clothespin + grasshopper: two wooden peg halves for a body, springy legs.
  pregafanhoto: (ctx, f, hw) => {
    const crouch = f === 1 ? 6 : 0;
    line(ctx, 50 - hw * 0.2, 70, 50 - hw * 0.9, 50 + crouch, '#65a30d', 3.5);
    line(ctx, 50 - hw * 0.9, 50 + crouch, 50 - hw * 0.7, 98, '#65a30d', 3.5);
    line(ctx, 50 + hw * 0.2, 76, 50 + hw * 0.4, 98, '#65a30d', 3);
    poly(ctx, [50 - hw, 70, 50 + hw * 0.9, 62, 50 + hw * 0.9, 72, 50 - hw, 76], '#d6a76c');
    poly(
      ctx,
      [50 - hw, 80, 50 + hw * 0.9, 80 - (f === 2 ? 10 : 2), 50 + hw * 0.9, 84, 50 - hw, 84],
      '#b45309',
    );
    box(ctx, 50 - hw * 0.2, 66, 10, 14, '#94a3b8', 2);
    ellipse(ctx, 50 + hw * 0.75, 56, 11, 10, '#a3e635');
    line(ctx, 50 + hw * 0.7, 48, 50 + hw * 0.5, 24, '#3f6212', 1.6);
    line(ctx, 50 + hw * 0.85, 48, 50 + hw * 1.1, 24, '#3f6212', 1.6);
    eyes(ctx, 50 + hw * 0.75, 54, 3.5, 8, f === 2);
  },
};

// --- Mini-bosses --------------------------------------------------------------------------------------

const BOSS_PAINTERS: Record<BossId, Painter> = {
  // Boi-Boteco: a Nelore bull whose torso is a tiled bar counter, draft taps for horns.
  boi_boteco: (ctx, f, hw) => {
    const attack = f === 2;
    const head = attack ? 8 : 0;
    legs(ctx, 50 - hw * 0.45, hw * 0.4, 80, f, '#e7e5e4');
    legs(ctx, 50 + hw * 0.45, hw * 0.4, 80, 1 - f, '#e7e5e4');
    line(ctx, 50 - hw, 40, 50 - hw * 1.3, 64, '#a8a29e', 4);
    box(ctx, 50 - hw, 22, hw * 1.7, 62, '#f5f5f4', 8);
    // White and blue boteco tiles.
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 5; c++)
        box(
          ctx,
          50 - hw * 0.92 + c * hw * 0.32,
          48 + r * 11,
          hw * 0.28,
          9,
          (r + c) % 2 ? '#bfdbfe' : '#fff',
          1,
          '#93c5fd',
        );
    box(ctx, 50 - hw * 1.05, 40, hw * 1.8, 8, '#78350f', 3);
    ellipse(ctx, 50 - hw * 0.15, 18, hw * 0.35, 12, '#e7e5e4');
    // Head low and forward when charging.
    const hx = 50 + hw * 0.95;
    const hy = 36 + head;
    ellipse(ctx, hx, hy, 18, 16, '#f5f5f4');
    box(ctx, hx + 4, hy + 2, 18, 14, '#fbcfe8', 6);
    ellipse(ctx, hx + 16, hy + 8, 2, 2, '#111827', '');
    for (const dx of [-12, 8]) {
      line(ctx, hx + dx, hy - 12, hx + dx - 4, hy - 26, '#d4d4d8', 4);
      box(ctx, hx + dx - 9, hy - 30, 9, 5, '#facc15', 2);
    }
    eyes(ctx, hx - 2, hy - 4, 4.5, 11, attack);
  },
  // Mega-Carrinhão: a giant supermarket trolley with teeth.
  mega_carrinhao: (ctx, f, hw) => {
    for (const dx of [-0.7, 0.7]) ellipse(ctx, 50 + hw * dx, 92, 8, 8, '#111827');
    poly(ctx, [50 - hw, 20, 50 + hw * 1.1, 20, 50 + hw * 0.85, 82, 50 - hw * 0.8, 82], '#dc2626');
    for (let i = 1; i < 5; i++)
      line(ctx, 50 - hw + i * hw * 0.42, 22, 50 - hw * 0.8 + i * hw * 0.34, 80, '#7f1d1d', 2);
    for (let i = 1; i < 3; i++) line(ctx, 50 - hw, 20 + i * 20, 50 + hw, 20 + i * 20, '#7f1d1d', 2);
    line(ctx, 50 - hw, 20, 50 - hw * 1.3, 4, '#475569', 5);
    eyes(ctx, 50 + hw * 0.2, 36, 9, 30, f === 2);
    teeth(ctx, 50 + hw * 0.2, 54, hw, f === 2);
  },
  // Kombi-Gambá: a rusty VW van with an opossum face up front and a bald pink tail out the back.
  kombi_gamba: (ctx, f, hw) => {
    const attack = f === 2;
    line(ctx, 50 - hw, 70, 50 - hw * 1.45, attack ? 44 : 80, '#f9a8d4', 6);
    for (const dx of [-0.6, 0.6]) ellipse(ctx, 50 + hw * dx, 90, 10, 10, '#111827');
    box(ctx, 50 - hw, 18, hw * 2, 70, '#a16207', 16);
    box(ctx, 50 - hw, 18, hw * 2, 30, '#fef3c7', 14);
    for (let i = 0; i < 3; i++) box(ctx, 50 - hw * 0.8 + i * hw * 0.55, 24, hw * 0.42, 16, '#7dd3fc', 3);
    for (let i = 0; i < 3; i++)
      ellipse(ctx, 50 - hw * 0.5 + i * hw * 0.4, 70 + (i % 2) * 6, 5, 3, '#9a3412', '');
    // Opossum head on the front: round black ears, grey-white face, long pink snout.
    ellipse(ctx, 50 + hw * 0.6, 34, 7, 8, '#111827');
    ellipse(ctx, 50 + hw * 0.95, 34, 7, 8, '#111827');
    ellipse(ctx, 50 + hw * 0.78, 56, 20, 18, '#e5e7eb');
    poly(ctx, [50 + hw * 0.9, 50, 50 + hw * 1.45, 62, 50 + hw * 0.9, 70], '#f5f5f4');
    ellipse(ctx, 50 + hw * 1.45, 62, 4, 4, '#f472b6');
    eyes(ctx, 50 + hw * 0.78, 52, 5, 12, attack);
    if (attack) teeth(ctx, 50 + hw * 1.05, 64, 14, true);
  },
  // Barata-Bueiro: a cockroach wearing a cast-iron manhole cover as its shell; it lifts the lid to attack.
  barata_bueiro: (ctx, f, hw) => {
    const attack = f === 2;
    const step = f === 0 ? 5 : f === 1 ? -5 : 0;
    for (let i = 0; i < 3; i++) {
      const x = 50 - hw * 0.6 + i * hw * 0.6;
      line(ctx, x, 70, x - 10 + (i % 2 ? step : -step), 98, '#451a03', 4);
      line(ctx, x, 70, x + 10 + (i % 2 ? -step : step), 98, '#451a03', 4);
    }
    ellipse(ctx, 50, 68, hw * 0.95, 20, '#78350f');
    // The head and long antennae out front.
    ellipse(ctx, 50 + hw * 0.95, 66, 14, 12, '#92400e');
    line(ctx, 50 + hw * 1.05, 56, 50 + hw * 1.6, attack ? 20 : 34, '#451a03', 2.5);
    line(ctx, 50 + hw * 0.95, 56, 50 + hw * 1.45, attack ? 14 : 28, '#451a03', 2.5);
    eyes(ctx, 50 + hw * 0.98, 62, 4, 10, attack);
    if (attack) teeth(ctx, 50 + hw * 1.0, 70, 12, true);
    // The manhole cover, tilted open while attacking.
    ctx.save();
    ctx.translate(50 - hw * 0.9, 58);
    ctx.rotate(attack ? -0.45 : 0);
    ctx.translate(-(50 - hw * 0.9), -58);
    ellipse(ctx, 50, 52, hw * 1.05, 16, '#4b5563');
    ellipse(ctx, 50, 50, hw * 0.85, 11, '#6b7280', '');
    for (let i = -2; i <= 2; i++) line(ctx, 50 + i * hw * 0.3, 42, 50 + i * hw * 0.3, 58, '#374151', 2);
    line(ctx, 50 - hw * 0.8, 50, 50 + hw * 0.8, 50, '#374151', 2);
    ctx.restore();
  },
  // Lampião-Aranha: a hairy tarantula carrying a glowing gas lantern as its abdomen.
  lampiao_aranha: (ctx, f, hw) => {
    const attack = f === 2;
    for (let i = 0; i < 4; i++) {
      const x = 50 - hw * 0.3 + i * hw * 0.25;
      const lift = attack && i === 3 ? -14 : 0;
      const step = (f === 0 ? 4 : f === 1 ? -4 : 0) * (i % 2 ? 1 : -1);
      ctx.beginPath();
      ctx.moveTo(x, 62);
      ctx.lineTo(x - hw * 0.55 + i * 4, 50 + lift);
      ctx.lineTo(x - hw * 0.75 + step, 98);
      ctx.moveTo(x, 62);
      ctx.lineTo(x + hw * 0.4 + i * 4, 46 + lift);
      ctx.lineTo(x + hw * 0.65 + step, 98);
      ctx.strokeStyle = '#44403c';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.lineWidth = 2.4;
    // Lantern abdomen: glow, glass, brass cap and ring.
    ctx.fillStyle = '#fde04755';
    ctx.beginPath();
    ctx.arc(50 - hw * 0.45, 44, 34, 0, Math.PI * 2);
    ctx.fill();
    box(ctx, 50 - hw * 0.75, 26, hw * 0.6, 40, '#fef08a', 8, '#a16207');
    ellipse(ctx, 50 - hw * 0.45, 46, 8, 12, attack ? '#fb923c' : '#f59e0b', '');
    box(ctx, 50 - hw * 0.8, 18, hw * 0.7, 9, '#a16207', 3);
    ellipse(ctx, 50 - hw * 0.45, 12, 6, 6, '#00000000', '#a16207');
    // Fuzzy head with a cluster of eyes and fangs.
    ellipse(ctx, 50 + hw * 0.35, 60, 20, 16, '#57534e');
    for (let i = 0; i < 6; i++)
      ellipse(
        ctx,
        50 + hw * 0.3 + (i % 3) * 6,
        52 + Math.floor(i / 3) * 6,
        2,
        2,
        attack ? '#dc2626' : '#111827',
        '',
      );
    line(ctx, 50 + hw * 0.5, 70, 50 + hw * 0.55, attack ? 82 : 78, '#e7e5e4', 3);
    line(ctx, 50 + hw * 0.62, 70, 50 + hw * 0.67, attack ? 82 : 78, '#e7e5e4', 3);
  },
  // Picaserra: a red-crested woodpecker whose beak is a chainsaw bar.
  picaserra: (ctx, f, hw) => {
    const attack = f === 2;
    const tilt = attack ? 0.25 : 0;
    legs(ctx, 50 - hw * 0.1, hw * 0.4, 82, f, '#78350f');
    ctx.save();
    ctx.translate(50, 70);
    ctx.rotate(tilt);
    ctx.translate(-50, -70);
    poly(ctx, [50 - hw * 0.5, 60, 50 - hw * 1.1, 92, 50 - hw * 0.2, 78], '#111827');
    ellipse(ctx, 50 - hw * 0.1, 56, hw * 0.65, 30, '#111827');
    ellipse(ctx, 50 + hw * 0.05, 62, hw * 0.35, 20, '#f5f5f4', '');
    // Saw motor on the back, pull cord and a puff of smoke.
    box(ctx, 50 - hw * 0.85, 36, hw * 0.5, 22, '#f97316', 4);
    line(ctx, 50 - hw * 0.85, 40, 50 - hw * 1.05, 30, '#111827', 3);
    ellipse(ctx, 50 - hw * 1.0, 22 - f * 3, 5, 5, '#9ca3af88', '');
    // Head with a red crest and the chainsaw bar beak.
    ellipse(ctx, 50 + hw * 0.35, 24, 18, 16, '#f5f5f4');
    poly(
      ctx,
      [50 + hw * 0.1, 14, 50 + hw * 0.25, -6, 50 + hw * 0.45, 6, 50 + hw * 0.6, -4, 50 + hw * 0.55, 16],
      '#dc2626',
    );
    box(ctx, 50 + hw * 0.55, 22, hw * 1.05, 10, '#d4d4d8', 5, '#3f3f46');
    for (let i = 0; i < 7; i++) {
      const x = 50 + hw * 0.62 + ((i * hw * 0.15 + f * 4) % (hw * 1.0));
      poly(ctx, [x, 22, x + 3, 18, x + 6, 22], '#3f3f46', '');
      poly(ctx, [x, 32, x + 3, 36, x + 6, 32], '#3f3f46', '');
    }
    eyes(ctx, 50 + hw * 0.32, 20, 4.5, 10, attack);
    ctx.restore();
  },
  // Urubu-Churrasqueira: a king vulture whose body is a drum charcoal grill, wings out, coals glowing.
  urubu_churrasqueira: (ctx, f, hw) => {
    const attack = f === 2;
    const flap = f === 1 ? 14 : attack ? -6 : 0;
    for (const dir of [-1, 1]) {
      poly(
        ctx,
        [
          50 + dir * hw * 0.5,
          44,
          50 + dir * hw * 1.5,
          24 + flap,
          50 + dir * hw * 1.35,
          50 + flap,
          50 + dir * hw * 1.1,
          46 + flap,
          50 + dir * hw * 0.55,
          62,
        ],
        '#1f2937',
      );
      for (let i = 1; i < 4; i++)
        line(
          ctx,
          50 + dir * hw * (0.6 + i * 0.22),
          46 + flap * (i / 4),
          50 + dir * hw * (0.55 + i * 0.25),
          60 + flap * 0.5,
          '#f5f5f4',
          2,
        );
    }
    // The drum grill: half barrel with a grate of glowing coals and stubby legs.
    line(ctx, 50 - hw * 0.4, 80, 50 - hw * 0.55, 98, '#111827', 4);
    line(ctx, 50 + hw * 0.4, 80, 50 + hw * 0.55, 98, '#111827', 4);
    ctx.beginPath();
    ctx.ellipse(50, 52, hw * 0.75, 30, 0, 0, Math.PI);
    ctx.fillStyle = '#292524';
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 5; i++)
      ellipse(
        ctx,
        50 - hw * 0.5 + i * hw * 0.25,
        52 - ((i + f) % 2) * 3,
        6,
        4,
        attack || (i + f) % 2 ? '#f97316' : '#dc2626',
        '',
      );
    line(ctx, 50 - hw * 0.78, 52, 50 + hw * 0.78, 52, '#9ca3af', 3);
    for (let i = -2; i <= 2; i++) line(ctx, 50 + i * hw * 0.28, 48, 50 + i * hw * 0.28, 56, '#9ca3af', 1.5);
    // King vulture head: bald, orange-red wattles, white ruff.
    ellipse(ctx, 50 + hw * 0.55, 40, 16, 8, '#e5e7eb');
    ellipse(ctx, 50 + hw * 0.8, 26, 13, 12, '#fb923c');
    ellipse(ctx, 50 + hw * 0.72, 22, 7, 5, '#a855f7', '');
    poly(ctx, [50 + hw * 0.92, 24, 50 + hw * 1.18, 30, 50 + hw * 0.92, 34], '#facc15');
    eyes(ctx, 50 + hw * 0.8, 22, 3.6, 8, attack);
  },
  // Siridificador: an industrial blender jar riding on a siri crab's shell; claws snap open to attack.
  siridificador: (ctx, f, hw) => {
    const attack = f === 2;
    const step = f === 1 ? 3 : 0;
    // Crab legs splayed out under the base.
    for (let i = 0; i < 3; i++) {
      line(ctx, 50 - hw * 0.5, 84, 50 - hw * (0.85 + i * 0.12), 100 - ((i + f) % 2) * step, '#c2410c', 5);
      line(ctx, 50 + hw * 0.5, 84, 50 + hw * (0.85 + i * 0.12), 100 - ((i + f + 1) % 2) * step, '#c2410c', 5);
    }
    // Siri shell as the blender's motor base, with the control buttons.
    ellipse(ctx, 50, 82, hw * 0.95, 16, '#ea580c', '#7c2d12');
    box(ctx, 50 - hw * 0.55, 72, hw * 1.1, 14, '#334155', 4);
    for (let i = 0; i < 3; i++)
      ellipse(ctx, 50 - 12 + i * 12, 79, 3, 3, i === 1 && attack ? '#ef4444' : '#94a3b8', '');
    // Glass jar full of churning goo, spinning blades inside.
    poly(
      ctx,
      [50 - hw * 0.5, 72, 50 + hw * 0.5, 72, 50 + hw * 0.72, 12, 50 - hw * 0.72, 12],
      '#f0abfc88',
      '#a21caf',
    );
    ellipse(ctx, 50, 46, hw * 0.48, 20, '#d946ef', '');
    ctx.save();
    ctx.translate(50, 64);
    ctx.rotate(f * 1.1);
    box(ctx, -hw * 0.4, -3, hw * 0.8, 6, '#e5e7eb', 2);
    ctx.restore();
    box(ctx, 50 - hw * 0.8, 4, hw * 1.6, 10, '#1f2937', 3);
    // Eye stalks poking up through the lid.
    line(ctx, 50 - 12, 6, 50 - 16, -8, '#ea580c', 4);
    line(ctx, 50 + 12, 6, 50 + 16, -8, '#ea580c', 4);
    eyes(ctx, 50, -10, 6, 32, attack);
    teeth(ctx, 50, 40, 22, attack);
    // Big claws either side; open wide on the attack frame.
    for (const side of [-1, 1]) {
      const cx = 50 + side * hw * 1.05;
      const cy = attack ? 34 : 50;
      line(ctx, 50 + side * hw * 0.6, 74, cx, cy + 10, '#c2410c', 7);
      ellipse(ctx, cx, cy, 12, 10, '#ea580c', '#7c2d12');
      const gap = attack ? 0.7 : 0.25;
      poly(
        ctx,
        [cx, cy - 4, cx + side * 18, cy - 14 - gap * 10, cx + side * 8, cy - 2],
        '#ea580c',
        '#7c2d12',
      );
      poly(ctx, [cx, cy + 2, cx + side * 18, cy + 6 + gap * 10, cx + side * 8, cy + 4], '#ea580c', '#7c2d12');
    }
  },
  // Yvolanda: the mad scientist herself, big purple hair and lab coat, riding a bubbling goo cauldron that
  // hovers on a jet of goo; the attack frames raise a crackling goo orb.
  yvolanda: (ctx, f, hw) => {
    const attack = f === 2;
    const bob = f === 1 ? 2 : 0;
    // Goo jet and drips under the cauldron.
    poly(ctx, [50 - 12, 86, 50 + 12, 86, 50 + 6 + bob, 100, 50 - 6 - bob, 100], '#a855f7aa', '');
    for (let i = 0; i < 3; i++) ellipse(ctx, 50 - 16 + i * 16, 92 + ((i + f) % 2) * 4, 3, 4, '#c084fc', '');
    // The cauldron: dark iron pot with a glowing purple rim.
    ellipse(ctx, 50, 70, hw * 0.95, 20, '#1f2937', '#000');
    box(ctx, 50 - hw, 52, hw * 2, 10, '#374151', 5);
    ellipse(ctx, 50, 56, hw * 0.9, 5, '#d946ef', '');
    for (let i = 0; i < 4; i++)
      ellipse(ctx, 50 - hw * 0.6 + i * hw * 0.4, 52 - ((i + f) % 2) * 4, 5, 5, '#f0abfc', '');
    // Torso in a lab coat, a purple tie and a goo-stained collar.
    box(ctx, 50 - 20, 22 + bob, 40, 34, '#f8fafc', 8);
    poly(ctx, [50 - 6, 24 + bob, 50 + 6, 24 + bob, 50, 46 + bob], '#7e22ce', '');
    ellipse(ctx, 50 + 12, 40 + bob, 4, 3, '#a3e635', '');
    // Arms: one on the rim, the other raised with a goo orb when casting.
    line(ctx, 50 - 18, 30 + bob, 50 - 30, 52, '#f8fafc', 8);
    ellipse(ctx, 50 - 30, 53, 5, 4, '#f5d0b5');
    if (attack) {
      line(ctx, 50 + 18, 30, 50 + 34, 6, '#f8fafc', 8);
      ctx.fillStyle = '#f0abfc66';
      ctx.beginPath();
      ctx.arc(50 + 36, -2, 16, 0, Math.PI * 2);
      ctx.fill();
      ellipse(ctx, 50 + 36, -2, 9, 9, '#d946ef', '#701a75');
      line(ctx, 50 + 28, -10, 50 + 44, 6, '#fdf4ff', 2);
    } else {
      line(ctx, 50 + 18, 30 + bob, 50 + 30, 50, '#f8fafc', 8);
      ellipse(ctx, 50 + 30, 51, 5, 4, '#f5d0b5');
    }
    // Head: big purple hair, pale face, goggles pushed up, sly grin.
    ctx.beginPath();
    ctx.ellipse(50, 8 + bob, 30, 22, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#7e22ce';
    ctx.fill();
    box(ctx, 50 - 30, 4 + bob, 12, 26, '#7e22ce', 6, '');
    box(ctx, 50 + 18, 4 + bob, 12, 26, '#7e22ce', 6, '');
    ellipse(ctx, 50, 10 + bob, 18, 16, '#f5d0b5');
    box(ctx, 50 - 18, -6 + bob, 36, 7, '#334155', 3, '');
    ellipse(ctx, 50 - 8, -3 + bob, 5, 4, '#67e8f9', '#334155');
    ellipse(ctx, 50 + 8, -3 + bob, 5, 4, '#67e8f9', '#334155');
    eyes(ctx, 50, 9 + bob, 4, 12, attack);
    if (attack) teeth(ctx, 50, 17 + bob, 14, true);
    else line(ctx, 50 - 7, 19 + bob, 50 + 7, 17 + bob, '#7f1d1d', 2.5);
  },
};

// --- Sheet painters -----------------------------------------------------------------------------------

/** Maps a 100-unit hitbox (height `boxH` px, centred) onto frame `i`'s cell, feet on the floor guide. */
function withCell(ctx: Ctx2D, kind: SheetKey['kind'], i: number, boxH: number, draw: () => void, rows = 1) {
  const s = boxH / 100;
  const { x, y } = cellOrigin(kind, i, rows);
  ctx.save();
  ctx.translate(x + CELL / 2 - 50 * s, y + CELL * rows - FOOT_PAD - 100 * s);
  ctx.scale(s, s);
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  draw();
  ctx.restore();
}

export function paintPlayerSheet(ctx: Ctx2D, id: CharacterId) {
  const boxH = (34 / PLAYER_CELL) * CELL;
  for (let i = 0; i < FRAMES.player.length; i++) {
    const name = FRAMES.player[i];
    if (name === 'portrait' || name === 'portrait_sad') {
      const { x, y } = cellOrigin('player', i);
      ctx.save();
      ctx.translate(x, y);
      paintFriendPortrait(ctx, id, name === 'portrait_sad');
      ctx.restore();
    } else withCell(ctx, 'player', i, boxH, () => paintFriend(ctx, id, i));
  }
}

/**
 * The eight mutant / mini-boss frames from one painter, which only knows walk (0, 1) and attack (2):
 * a squashed wind-up, a lunging strike and a leaning-back recovery, a flash-white death burst, a flattened
 * husk in a goo puddle, and a trophy-plaque portrait.
 */
function paintMonsterSheet(
  ctx: Ctx2D,
  kind: 'enemy' | 'boss',
  painter: Painter,
  spec: { width: number; height: number; gooColor: string; cellRows?: number },
) {
  const rows = spec.cellRows ?? 1;
  const cell = enemyCell(spec.width, spec.height, kind === 'boss', rows);
  const boxH = (spec.height / cell) * CELL;
  const hw = (spec.width / spec.height) * 50;
  const around = (sx: number, sy: number, angle = 0, dx = 0) => {
    ctx.translate(50 + dx, 100);
    ctx.rotate(angle);
    ctx.scale(sx, sy);
    ctx.translate(-50, -100);
  };
  const paintCell = (name: string, i: number) => {
    if (name === 'portrait') {
      paintTrophy(ctx, kind, i, painter, hw, rows);
      return;
    }
    withCell(
      ctx,
      kind,
      i,
      boxH,
      () => {
        if (name === 'move1' || name === 'move2') painter(ctx, i, hw);
        else if (name === 'attack1') {
          around(1.08, 0.88);
          painter(ctx, 2, hw);
        } else if (name === 'attack2') {
          around(1.1, 1.04, 0.08, 10);
          painter(ctx, 2, hw);
        } else if (name === 'attack3') {
          around(1, 1, -0.12, -4);
          painter(ctx, 0, hw);
        } else if (name === 'burst') {
          around(1.18, 1.18);
          painter(ctx, 2, hw);
        } else if (name === 'remains') {
          ellipse(ctx, 50, 97, hw * 1.5 + 14, 7, spec.gooColor, '');
          around(1.3, 0.3);
          painter(ctx, 0, hw);
        }
      },
      rows,
    );
    if (name === 'burst' || name === 'remains') {
      const { x, y } = cellOrigin(kind, i, rows);
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = name === 'burst' ? 'rgba(255, 255, 255, 0.55)' : 'rgba(17, 24, 39, 0.35)';
      ctx.fillRect(x, y, CELL, CELL * rows);
      ctx.restore();
    }
    if (name === 'burst') {
      withCell(
        ctx,
        kind,
        i,
        boxH,
        () => {
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            ellipse(ctx, 50 + Math.cos(a) * (hw + 18), 50 + Math.sin(a) * 52, 6, 6, spec.gooColor, '');
          }
        },
        rows,
      );
    }
  };
  // Squashed and stretched frames can outgrow their cell; keep them from bleeding into a neighbour.
  FRAMES[kind].forEach((name, i) => {
    const { x, y } = cellOrigin(kind, i, rows);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, CELL, CELL * rows);
    ctx.clip();
    paintCell(name, i);
    ctx.restore();
  });
}

/** The walk frame mounted on a wooden (gold for mini-bosses) plaque, filling the cell (a tall cell's top square). */
function paintTrophy(ctx: Ctx2D, kind: 'enemy' | 'boss', i: number, painter: Painter, hw: number, rows = 1) {
  const { x, y } = cellOrigin(kind, i, rows);
  const h = 100;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(CELL / 100, CELL / 100);
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  const wood = kind === 'boss' ? '#ca8a04' : '#92400e';
  ctx.beginPath();
  ctx.moveTo(10, 8);
  ctx.lineTo(90, 8);
  ctx.lineTo(90, h - 38);
  ctx.quadraticCurveTo(90, h - 14, 50, h - 4);
  ctx.quadraticCurveTo(10, h - 14, 10, h - 38);
  ctx.closePath();
  ctx.fillStyle = wood;
  ctx.fill();
  ctx.strokeStyle = '#451a03';
  ctx.stroke();
  const fit = Math.min(0.66, 66 / (hw * 2 + 30));
  ctx.translate(50 - 50 * fit, 14);
  ctx.scale(fit, fit);
  ctx.lineWidth = 2.4;
  painter(ctx, 0, hw);
  ctx.restore();
}

export function paintEnemySheet(ctx: Ctx2D, id: EnemyKind) {
  paintMonsterSheet(ctx, 'enemy', MUTANTS[id], ENEMIES[id]);
}

export function paintBossSheet(ctx: Ctx2D, id: BossId) {
  paintMonsterSheet(ctx, 'boss', BOSS_PAINTERS[id], BOSSES[id]);
}

/**
 * The pickups row (heart, bomb, brigadeiro, Biotônico Fontoura), each in unit space (0..100, standing on
 * y = 96) scaled to its 128 px cell.
 */
export function paintPickupSheet(ctx: Ctx2D) {
  const k = CELL / 100;
  const cell = (i: number, draw: () => void) => {
    ctx.save();
    ctx.translate(i * CELL, 0);
    ctx.scale(k, k);
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    draw();
    ctx.restore();
  };
  cell(0, () => {
    ctx.beginPath();
    ctx.moveTo(50, 92);
    ctx.bezierCurveTo(14, 66, 10, 44, 18, 32);
    ctx.bezierCurveTo(28, 18, 46, 22, 50, 36);
    ctx.bezierCurveTo(54, 22, 72, 18, 82, 32);
    ctx.bezierCurveTo(90, 44, 86, 66, 50, 92);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.stroke();
    ellipse(ctx, 30, 38, 7, 5, '#fecaca', '');
  });
  cell(1, () => {
    ellipse(ctx, 48, 62, 32, 32, '#1f2937');
    box(ctx, 56, 24, 14, 12, '#6b7280', 2);
    ctx.beginPath();
    ctx.moveTo(63, 24);
    ctx.quadraticCurveTo(68, 10, 80, 12);
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 3;
    ctx.stroke();
    poly(ctx, [80, 4, 84, 10, 92, 10, 86, 15, 88, 22, 80, 18, 73, 22, 75, 15, 69, 10, 77, 10], '#fb923c', '');
    ellipse(ctx, 36, 48, 8, 6, '#4b5563', '');
  });
  cell(2, () => {
    // A brigadeiro in its paper cup, covered in chocolate sprinkles.
    poly(ctx, [16, 64, 84, 64, 76, 96, 24, 96], '#f59e0b');
    for (let x = 28; x <= 72; x += 11) line(ctx, x, 66, x - 1 + (x - 50) * 0.08, 94, '#b45309', 2);
    ellipse(ctx, 50, 52, 30, 28, '#5b3216');
    const sprinkles = [
      [36, 38, 0.6],
      [52, 32, -0.4],
      [64, 42, 1.1],
      [42, 52, -1],
      [58, 56, 0.3],
      [30, 56, 1.4],
      [70, 58, -0.8],
      [48, 44, 1.6],
      [62, 30, 0.2],
    ];
    for (const [x, y, a] of sprinkles) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      box(ctx, -4, -1.5, 8, 3, '#2a160a', 1.5, '');
      ctx.restore();
    }
    ellipse(ctx, 38, 40, 6, 4, '#8b5a2b', '');
  });
  cell(3, () => {
    // A Biotônico Fontoura bottle: brown glass, a red cap and the yellow label.
    box(ctx, 41, 6, 18, 12, '#dc2626', 3);
    box(ctx, 43, 16, 14, 14, '#7c2d12', 2);
    box(ctx, 28, 28, 44, 68, '#7c2d12', 10);
    box(ctx, 31, 46, 38, 32, '#facc15', 3);
    box(ctx, 35, 52, 30, 6, '#b91c1c', 2, '');
    box(ctx, 35, 62, 30, 3, '#92400e', 1, '');
    box(ctx, 35, 68, 22, 3, '#92400e', 1, '');
    box(ctx, 33, 32, 6, 12, '#c2410c', 3, '');
  });
}

/**
 * The guns sheet (`GUN_FRAMES`): each gun in unit space (0..100), flat and pointing right, the hand at
 * (28, 50) and the barrel along y = 50; then the three muzzle flashes centred at (50, 50), pointing right.
 */
export function paintGunSheet(ctx: Ctx2D) {
  const k = CELL / 100;
  const grip = (x: number, color = '#292524') =>
    poly(ctx, [x - 4, 52, x + 4, 52, x + 2, 66, x - 7, 66], color);
  const painters: Record<GunFrame, () => void> = {
    // Assault rifle built around a steel thermos, firing hot coffee-bean tracers.
    flaviane: () => {
      poly(ctx, [6, 46, 22, 46, 22, 56, 8, 60], '#57534e');
      box(ctx, 22, 42, 38, 14, '#d6d3d1', 6);
      box(ctx, 26, 40, 8, 18, '#78716c', 2);
      box(ctx, 60, 47, 26, 5, '#44403c', 2);
      poly(ctx, [40, 56, 48, 56, 46, 70, 38, 68], '#78716c');
      grip(30);
      box(ctx, 84, 45, 5, 9, '#facc15', 1);
    },
    // Twin machine pistols, one a little behind the other.
    maris: () => {
      for (const [dy, tone] of [
        [-7, '#374151'],
        [5, '#1f2937'],
      ] as const) {
        ctx.save();
        ctx.translate(0, dy);
        box(ctx, 22, 44, 40, 10, tone, 3);
        box(ctx, 62, 46, 14, 5, '#111827', 2);
        box(ctx, 40, 54, 6, 12, '#6b7280', 1);
        grip(28, '#ef4444');
        ctx.restore();
      }
    },
    // Wooden shotgun ending in a three-prong benjamin (T-plug) muzzle.
    didigo: () => {
      poly(ctx, [4, 44, 26, 46, 26, 56, 6, 62], '#92400e');
      box(ctx, 24, 44, 30, 12, '#78350f', 3);
      box(ctx, 54, 45, 26, 8, '#1f2937', 2);
      box(ctx, 44, 54, 18, 6, '#a16207', 2);
      grip(30, '#78350f');
      box(ctx, 80, 38, 8, 24, '#f8fafc', 2);
      for (const y of [41, 50, 59]) ellipse(ctx, 88, y, 2.6, 2.6, '#111827', '');
    },
    // Royal-blue circus cannon with red stripes and a gold bell spilling confetti stars.
    bia: () => {
      box(ctx, 14, 40, 56, 20, '#2563eb', 8);
      for (const x of [24, 38, 52]) box(ctx, x, 40, 5, 20, '#dc2626', 1, '');
      poly(ctx, [68, 38, 86, 32, 86, 68, 68, 62], '#facc15');
      box(ctx, 44, 60, 14, 8, '#1e3a8a', 2);
      grip(30, '#1e3a8a');
      for (const [x, y, c] of [
        [92, 36, '#ef4444'],
        [95, 52, '#facc15'],
        [91, 64, '#60a5fa'],
      ] as const)
        ellipse(ctx, x, y, 2.6, 2.6, c, '');
    },
    // Alessia's (once Bia's) fat launcher tube with a soccer ball loaded in the mouth, in hot pink.
    alessia: () => {
      box(ctx, 16, 40, 58, 20, '#ec4899', 8);
      box(ctx, 22, 40, 6, 20, '#a3e635', 1);
      box(ctx, 50, 60, 14, 8, '#9d174d', 2);
      grip(32, '#9d174d');
      ellipse(ctx, 78, 50, 11, 11, '#f8fafc');
      poly(ctx, [78, 45, 82, 48, 80, 53, 76, 53, 74, 48], '#111827', '');
    },
    // A pastel gumball machine on a blaster grip: a glass globe of gumballs and a lollipop sight.
    liana: () => {
      box(ctx, 18, 46, 30, 12, '#d8b4fe', 4);
      ellipse(ctx, 48, 42, 14, 14, '#e0f2fe', '#a78bfa');
      for (const [x, y, c] of [
        [43, 40, '#f472b6'],
        [51, 37, '#facc15'],
        [52, 46, '#38bdf8'],
        [44, 48, '#a3e635'],
      ] as const)
        ellipse(ctx, x, y, 3.4, 3.4, c, '');
      box(ctx, 60, 47, 24, 6, '#f9a8d4', 3);
      grip(30, '#a78bfa');
      line(ctx, 30, 46, 30, 32, '#f8fafc', 2);
      ellipse(ctx, 30, 30, 5, 5, '#f472b6', '#9d174d');
    },
    // A heavy six-barrel minigun with a white housing and a belt feed.
    mateus: () => {
      box(ctx, 10, 40, 34, 22, '#e2e8f0', 6);
      box(ctx, 14, 62, 18, 6, '#a16207', 2);
      for (const y of [43, 47, 51, 55]) box(ctx, 44, y, 44, 3, '#475569', 1.5, '');
      box(ctx, 84, 41, 6, 18, '#334155', 2);
      box(ctx, 58, 39, 6, 22, '#94a3b8', 2);
      grip(26, '#475569');
    },
    // Long harpoon sniper: scope on top and a barbed steel spike poking out.
    mariana: () => {
      poly(ctx, [2, 46, 22, 46, 22, 56, 4, 60], '#111827');
      box(ctx, 20, 45, 30, 10, '#374151', 2);
      box(ctx, 50, 47, 34, 5, '#111827', 2);
      box(ctx, 30, 36, 18, 7, '#0f172a', 3);
      ellipse(ctx, 48, 39.5, 2.5, 3.5, '#38bdf8', '');
      grip(28, '#111827');
      line(ctx, 84, 49.5, 96, 49.5, '#d4d4d8', 3);
      poly(ctx, [96, 46, 100, 49.5, 96, 53], '#d4d4d8', '');
    },
    // Chunky shoulder bazooka with a D20 rocket in the tube.
    marcelo: () => {
      box(ctx, 2, 38, 76, 22, '#6d28d9', 6);
      box(ctx, 2, 36, 10, 26, '#4c1d95', 3);
      box(ctx, 40, 32, 12, 6, '#a78bfa', 2);
      grip(30, '#4c1d95');
      grip(52, '#4c1d95');
      poly(ctx, [80, 38, 92, 44, 92, 56, 80, 62, 72, 56, 72, 44], '#c4b5fd');
      line(ctx, 80, 38, 80, 62, '#6d28d9', 1.5);
      line(ctx, 72, 44, 92, 56, '#6d28d9', 1.5);
    },
    // Flamethrower: a fuel tank slung underneath and a nozzle with a pilot flame.
    drica: () => {
      box(ctx, 18, 44, 44, 12, '#b91c1c', 4);
      box(ctx, 22, 56, 26, 12, '#7f1d1d', 6);
      box(ctx, 62, 46, 20, 8, '#292524', 2);
      grip(32, '#292524');
      poly(ctx, [82, 44, 92, 47, 98, 50, 92, 53, 82, 56], '#fb923c', '');
      poly(ctx, [84, 47, 92, 50, 84, 53], '#a855f7', '');
    },
    // Compact pink burst rifle feeding razor playing cards.
    astephanie: () => {
      poly(ctx, [8, 46, 22, 46, 22, 56, 10, 58], '#9d174d');
      box(ctx, 22, 42, 42, 14, '#be185d', 4);
      box(ctx, 64, 46, 16, 6, '#500724', 2);
      grip(30, '#500724');
      ctx.save();
      ctx.translate(48, 60);
      ctx.rotate(0.2);
      box(ctx, -5, -2, 10, 14, '#f8fafc', 1.5);
      ellipse(ctx, 0, 5, 2.2, 2.2, '#e11d48', '');
      ctx.restore();
    },
    // Piercing sonic rifle with three emitter rings along the barrel.
    kavis: () => {
      poly(ctx, [6, 46, 22, 46, 22, 56, 8, 60], '#155e75');
      box(ctx, 22, 43, 36, 13, '#0891b2', 4);
      box(ctx, 58, 47, 26, 5, '#164e63', 2);
      for (const x of [64, 72, 80]) ellipse(ctx, x, 49.5, 2.5, 7, '#67e8f9', '#155e75');
      grip(30, '#164e63');
      ellipse(ctx, 40, 49, 4, 3, '#a5f3fc', '');
    },
    muzzle: () => {
      poly(ctx, [20, 50, 46, 40, 50, 20, 58, 40, 96, 50, 58, 60, 50, 80, 46, 60], '#fde047', '#f59e0b');
      ellipse(ctx, 50, 50, 10, 8, '#fff7ed', '');
    },
    muzzle_sonic: () => {
      ctx.lineWidth = 5;
      for (const [x, r] of [
        [40, 12],
        [58, 20],
        [76, 28],
      ]) {
        ctx.beginPath();
        ctx.ellipse(x, 50, r * 0.35, r, 0, -Math.PI / 2, Math.PI / 2);
        ctx.strokeStyle = '#67e8f9';
        ctx.stroke();
      }
      ellipse(ctx, 28, 50, 8, 8, '#ecfeff', '');
    },
    muzzle_flame: () => {
      poly(ctx, [18, 50, 40, 34, 62, 28, 84, 36, 98, 50, 84, 64, 62, 72, 40, 66], '#fb923c', '#c2410c');
      poly(ctx, [24, 50, 44, 40, 70, 42, 82, 50, 70, 58, 44, 60], '#a855f7', '');
      ellipse(ctx, 34, 50, 9, 7, '#fde047', '');
    },
  };
  GUN_FRAMES.forEach((frame, i) => {
    ctx.save();
    ctx.translate((i % 4) * CELL, Math.floor(i / 4) * CELL);
    ctx.scale(k, k);
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    painters[frame]();
    ctx.restore();
  });
}
