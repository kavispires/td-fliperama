/**
 * Cosmetic goo (spec §9): pooled drops and cartoon gibs flying from kills, plus floor splats. In
 * Exaggerated mode splats are stamped permanently into a world-aligned ring canvas; in Standard mode they
 * are short-lived decals that fade in 2 s. Purely visual: the engine never reads any of this.
 */
import { FLOOR_Y, HEADROOM, VIEW_WIDTH, WORLD_HEIGHT } from '../engine/constants';
import type { Ctx2D } from './procedural';

const RES = 2;
const MAX_PARTICLES = 400;
const MAX_DECALS = 160;
/** World px covered by the splat ring; the camera only scrolls forward, so old stains roll off behind. */
const RING = 1024;
const GRAVITY = 620;
const DECAL_LIFE = 2;

type Particle = {
  active: boolean;
  gib: boolean;
  shape: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  angle: number;
  size: number;
  color: string;
  life: number;
  bounced: boolean;
};

type Decal = { active: boolean; x: number; y: number; r: number; color: string; life: number; seed: number };

const GIB_COLORS: [RegExp, string][] = [
  [/tooth|eye|shell|plast|cup/, '#f8fafc'],
  [/leaf|feather|fern|vine|scale/, '#16a34a'],
  [/screw|wire|spring|hubcap|blade|bristle|metal|spark|wheel|grate|chain|bolt/, '#94a3b8'],
  [/terracotta|shard|clay|brick/, '#c2410c'],
  [/fur|claw|hair|straw/, '#a16207'],
  [/glass|lens|crystal/, '#c4b5fd'],
  [/wood|splinter|peg|handle|spool|lid/, '#b45309'],
  [/token|brass|aluminum|strut|insulator|pvc/, '#cbd5e1'],
];

function gibColor(kind: string, goo: string): string {
  for (const [re, color] of GIB_COLORS) if (re.test(kind)) return color;
  return goo;
}

export class GooSystem {
  exaggerated = true;
  /** Particle budget multiplier (0.7 on phones or when the frame rate dips below 45 FPS). */
  trim = 1;
  private particles: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    gib: false,
    shape: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    spin: 0,
    angle: 0,
    size: 0,
    color: '#fff',
    life: 0,
    bounced: false,
  }));
  private decals: Decal[] = Array.from({ length: MAX_DECALS }, () => ({
    active: false,
    x: 0,
    y: 0,
    r: 0,
    color: '#fff',
    life: 0,
    seed: 0,
  }));
  private cursor = 0;
  private decalCursor = 0;
  private ring: HTMLCanvasElement | null = null;
  private ringCtx: Ctx2D | null = null;
  /** World x up to which the ring has been cleared for reuse. */
  private clearedTo = 0;
  private seed = 1;

  private rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  reset(cameraX = 0) {
    for (const p of this.particles) p.active = false;
    for (const d of this.decals) d.active = false;
    if (!this.ring && typeof document !== 'undefined') {
      this.ring = document.createElement('canvas');
      this.ring.width = RING * RES;
      this.ring.height = WORLD_HEIGHT * RES;
      this.ringCtx = this.ring.getContext('2d');
      this.ringCtx?.scale(RES, RES);
    }
    this.ringCtx?.clearRect(0, 0, RING, WORLD_HEIGHT);
    this.clearedTo = cameraX + VIEW_WIDTH + 64;
  }

  private claim(): Particle {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    return p;
  }

  /**
   * A kill: `size` grows with the mutant (bosses ≈ 3). `palette` (the sprite's own colors) tints the flying
   * bits; without one they fall back to a color guessed from each gib's name.
   */
  burst(
    x: number,
    y: number,
    goo: string,
    gibs: readonly string[],
    size: number,
    palette: readonly string[] = [],
  ) {
    const drops = Math.round((this.exaggerated ? 26 : 10) * size * this.trim);
    const chunks = Math.round((this.exaggerated ? 6 : 3) * Math.min(size, 3) * this.trim);
    for (let i = 0; i < drops; i++) {
      const p = this.claim();
      const a = -Math.PI / 2 + (this.rand() - 0.5) * Math.PI * 1.4;
      const speed = (90 + this.rand() * 220) * (this.exaggerated ? 1.2 : 0.8);
      Object.assign(p, {
        active: true,
        gib: false,
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        size: 1.5 + this.rand() * 2.5,
        color: goo,
        life: 1.6,
        bounced: false,
      });
    }
    for (let i = 0; i < chunks; i++) {
      const p = this.claim();
      const kind = gibs.length ? gibs[i % gibs.length] : 'goo';
      Object.assign(p, {
        active: true,
        gib: true,
        shape: i % 3,
        x,
        y,
        vx: (this.rand() - 0.5) * 300,
        vy: -120 - this.rand() * 220,
        spin: (this.rand() - 0.5) * 18,
        angle: this.rand() * 6,
        size: 2.5 + this.rand() * 2.5,
        color: palette.length ? palette[i % palette.length] : gibColor(kind, goo),
        life: this.exaggerated ? 3.5 : 1.6,
        bounced: false,
      });
    }
    // The backdrop is far away, so only the street takes stains: a flier's goo pools under where it died.
    this.splat(x, FLOOR_Y + 4 + this.rand() * 4, 6 + size * 5, goo);
  }

  /** A small hit spurt. */
  spurt(x: number, y: number, goo: string) {
    const n = Math.round((this.exaggerated ? 5 : 2) * this.trim);
    for (let i = 0; i < n; i++) {
      const p = this.claim();
      Object.assign(p, {
        active: true,
        gib: false,
        x,
        y,
        vx: (this.rand() - 0.5) * 160,
        vy: -60 - this.rand() * 120,
        size: 1.2 + this.rand() * 1.5,
        color: goo,
        life: 0.9,
        bounced: false,
      });
    }
  }

  splat(x: number, y: number, r: number, color: string) {
    if (this.exaggerated && this.ringCtx) {
      this.stamp(this.ringCtx, ((x % RING) + RING) % RING, y, r, color, this.rand() * 1000);
      return;
    }
    const d = this.decals[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % MAX_DECALS;
    Object.assign(d, { active: true, x, y, r, color, life: DECAL_LIFE, seed: this.rand() * 1000 });
  }

  private stamp(ctx: Ctx2D, x: number, y: number, r: number, color: string, seed: number) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = seed + i * 1.3;
      const d = r * (0.8 + ((seed * (i + 1)) % 1) * 0.8);
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.3, r * 0.22, r * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Wrap stains that cross the ring seam.
    if (x - r * 2 < 0) this.stamp(ctx, x + RING, y, r, color, seed);
  }

  update(dt: number, cameraX: number) {
    if (this.ringCtx) {
      const ahead = cameraX + VIEW_WIDTH + 64;
      if (ahead > this.clearedTo) {
        // Wipe the strip the camera is about to reveal (it still holds stains from one ring-lap ago).
        for (let x = this.clearedTo; x < ahead; ) {
          const rx = ((x % RING) + RING) % RING;
          const w = Math.min(ahead - x, RING - rx);
          this.ringCtx.clearRect(rx, 0, w, WORLD_HEIGHT);
          x += w;
        }
        this.clearedTo = ahead;
      }
    }
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.gib) p.angle += p.spin * dt;
      if (p.y >= FLOOR_Y) {
        if (!p.gib) {
          this.splat(p.x, FLOOR_Y + 2 + this.rand() * 12, p.size * 1.8, p.color);
          p.active = false;
        } else if (!p.bounced) {
          p.bounced = true;
          p.y = FLOOR_Y;
          p.vy = -p.vy * 0.35;
          p.vx *= 0.5;
        } else {
          p.y = FLOOR_Y;
          p.vy = 0;
          p.vx *= 0.8;
          p.spin = 0;
        }
      }
    }
    for (const d of this.decals) {
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) d.active = false;
    }
  }

  /** Floor stains (drawn under the actors). */
  drawStains(ctx: Ctx2D, cameraX: number) {
    ctx.save();
    ctx.translate(-cameraX, HEADROOM);
    if (this.exaggerated && this.ring) {
      const start = ((cameraX % RING) + RING) % RING;
      const first = Math.min(VIEW_WIDTH, RING - start);
      ctx.drawImage(
        this.ring,
        start * RES,
        0,
        first * RES,
        WORLD_HEIGHT * RES,
        cameraX,
        0,
        first,
        WORLD_HEIGHT,
      );
      if (first < VIEW_WIDTH)
        ctx.drawImage(
          this.ring,
          0,
          0,
          (VIEW_WIDTH - first) * RES,
          WORLD_HEIGHT * RES,
          cameraX + first,
          0,
          VIEW_WIDTH - first,
          WORLD_HEIGHT,
        );
    }
    for (const d of this.decals) {
      if (!d.active) continue;
      ctx.globalAlpha = Math.min(1, d.life / 0.6) * 0.85;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.r, d.r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /** Flying drops and gibs (drawn over the actors). */
  drawParticles(ctx: Ctx2D, cameraX: number) {
    ctx.save();
    ctx.translate(-cameraX, HEADROOM);
    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.min(1, p.life / 0.4);
      ctx.fillStyle = p.color;
      if (p.gib) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.beginPath();
        if (p.shape === 0) ctx.rect(-p.size, -p.size / 2, p.size * 2, p.size);
        else if (p.shape === 1) ctx.ellipse(0, 0, p.size, p.size * 0.7, 0, 0, Math.PI * 2);
        else {
          ctx.moveTo(-p.size, p.size);
          ctx.lineTo(0, -p.size);
          ctx.lineTo(p.size, p.size);
          ctx.closePath();
        }
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
