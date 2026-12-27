import type { GirlId, GirlOutfit, Look } from '../engine/girls';
import type { Player } from '../engine/types';

type Ctx = CanvasRenderingContext2D;

type Palette = {
  skin: string;
  hair: string;
  top: string;
  topShade: string;
  trim: string;
  /** Lower half: a skirt for dresses, shorts otherwise. */
  bottom: string;
  skirt: boolean;
  shoes: string;
};

const SKIN: Record<Exclude<GirlId, 'bia'>, { skin: string; hair: string }> = {
  alessia: { skin: '#8d5a3b', hair: '#2b1a12' },
  liana: { skin: '#9c6644', hair: '#3b2416' },
};

const OUTFITS: Record<Exclude<GirlId, 'bia'>, Partial<Record<GirlOutfit, Omit<Palette, 'skin' | 'hair'>>>> = {
  alessia: {
    // Hot-pink and white soccer kit.
    jersey: {
      top: '#ec4899',
      topShade: '#be185d',
      trim: '#ffffff',
      bottom: '#ffffff',
      skirt: false,
      shoes: '#a3e635',
    },
    // Casual sporty dress.
    dress: {
      top: '#f472b6',
      topShade: '#db2777',
      trim: '#a3e635',
      bottom: '#ec4899',
      skirt: true,
      shoes: '#ffffff',
    },
  },
  liana: {
    // Pastel pink and lilac frilly dress.
    dress: {
      top: '#f9a8d4',
      topShade: '#d8b4fe',
      trim: '#ffffff',
      bottom: '#f9a8d4',
      skirt: true,
      shoes: '#c084fc',
    },
    // Playful lilac overalls.
    shorts: {
      top: '#fbcfe8',
      topShade: '#f9a8d4',
      trim: '#d8b4fe',
      bottom: '#c4b5fd',
      skirt: false,
      shoes: '#f472b6',
    },
  },
};

function palette(look: Look): Palette {
  const girl = look.girl === 'bia' ? 'alessia' : look.girl;
  const outfits = OUTFITS[girl];
  const outfit = outfits[look.outfit] ?? Object.values(outfits)[0];
  return { ...SKIN[girl], ...(outfit as Omit<Palette, 'skin' | 'hair'>) };
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Alessia's puffy curls in a tall ponytail, or Liana's cheek-length bob, behind and on the head. */
function drawHair(ctx: Ctx, girl: GirlId, color: string, f: number, time: number): void {
  ctx.fillStyle = color;
  if (girl === 'alessia') {
    const sway = Math.sin(time * 6) * 0.6;
    for (const [dx, dy, r] of [
      [-1, -32, 2.6],
      [-2 * f + sway, -34.5, 2.8],
      [-3 * f + sway, -37, 2.6],
      [-2 * f + sway, -39, 2.2],
    ] as const) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, -24.5, 5.8, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    for (const dx of [-4.6, -2, 0.8, 3.6]) {
      ctx.beginPath();
      ctx.arc(dx, -28.6, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.arc(0, -24, 6.3, Math.PI, Math.PI * 2);
    ctx.lineTo(6.3, -20);
    ctx.quadraticCurveTo(4.5, -19, 4, -21);
    ctx.lineTo(-4, -21);
    ctx.quadraticCurveTo(-4.5, -19, -6.3, -20);
    ctx.closePath();
    ctx.fill();
    // A little bow.
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(-2 * f, -29.5);
    ctx.lineTo(-5 * f, -31.5);
    ctx.lineTo(-5 * f, -27.5);
    ctx.closePath();
    ctx.moveTo(-2 * f, -29.5);
    ctx.lineTo(1 * f, -31.5);
    ctx.lineTo(1 * f, -27.5);
    ctx.closePath();
    ctx.fill();
  }
}

/** A girl without a sprite sheet yet: Alessia or Liana in their outfit colours, posed like the vector Bia. */
export function drawGirl(ctx: Ctx, player: Player, look: Look, x: number, y: number, time: number): void {
  const p = palette(look);
  ctx.save();
  if (player.invulnTimer > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  const f = player.facing;
  const climbing = player.state === 'climb';
  const shooting = player.state === 'shoot' || player.shootLockTimer > 0 || player.spraying;
  const hit = player.state === 'hit';
  const step = player.state === 'run' ? Math.sin(time * 18) : 0;
  const climbStep = climbing ? Math.sin(y * 0.5) : 0;
  // Liana is 6: a touch smaller than the 10-year-olds (same play box).
  const scale = look.girl === 'liana' ? 0.92 : 1;

  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (hit) {
    ctx.rotate(-0.5 * f);
    ctx.translate(-4 * f, -2);
  }

  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, -0.5, 7, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs and shoes.
  ctx.fillStyle = p.skin;
  roundRect(ctx, -4.5 + step * 1.2, -8, 3.5, 8, 1.5);
  ctx.fill();
  roundRect(ctx, 1 - step * 1.2, -8, 3.5, 8, 1.5);
  ctx.fill();
  ctx.fillStyle = p.shoes;
  roundRect(ctx, -5.5 + step * 1.2, -2.2, 5, 2.4, 1);
  ctx.fill();
  roundRect(ctx, 0.5 - step * 1.2, -2.2, 5, 2.4, 1);
  ctx.fill();

  // Body: a skirt flares out, shorts stay square.
  ctx.fillStyle = p.bottom;
  if (p.skirt) {
    ctx.beginPath();
    ctx.moveTo(-6, -13);
    ctx.lineTo(6, -13);
    ctx.lineTo(8.5, -6.5);
    ctx.lineTo(-8.5, -6.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.trim;
    ctx.fillRect(-8.5, -7.5, 17, 1.2);
  } else {
    roundRect(ctx, -6.5, -12, 13, 5.5, 1.5);
    ctx.fill();
  }
  const top = ctx.createLinearGradient(-7, -20, 7, -10);
  top.addColorStop(0, p.top);
  top.addColorStop(1, p.topShade);
  ctx.fillStyle = top;
  roundRect(ctx, -6.5, -19, 13, 8, 3.5);
  ctx.fill();
  ctx.fillStyle = p.trim;
  ctx.fillRect(-1, -19, 2, 8);

  // Arms.
  ctx.strokeStyle = p.skin;
  ctx.lineWidth = 2.6;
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

  // Head, hair and face.
  drawHair(ctx, look.girl, p.hair, f, time);
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(0, -23, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.arc(-0.8 * f, -25, 4.8, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  if (!climbing) {
    ctx.fillStyle = '#1b1b2f';
    ctx.fillRect(1.2 * f - 0.6, -23, 1.2, 1.8);
    ctx.fillRect(3.4 * f - 0.6, -23, 1.2, 1.8);
    ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
    ctx.fillRect(3.6 * f - 1, -20.6, 2, 1);
  }
  ctx.restore();
}

const IDLE: Player = {
  facing: 1,
  state: 'idle',
  invulnTimer: 0,
  shootLockTimer: 0,
  spraying: false,
} as Player;

/** A standing portrait for the title-screen picker, `size` px square. */
export function drawGirlPortrait(ctx: Ctx, look: Look, size: number): void {
  ctx.save();
  ctx.scale(size / 32, size / 32);
  drawGirl(ctx, IDLE, look, 16, 32, 0);
  ctx.restore();
}
