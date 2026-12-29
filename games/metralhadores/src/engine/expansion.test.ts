import { describe, expect, it } from 'vitest';
import { updateEnemy } from './ai';
import { damageEnemy, killEnemy, updateBullets, updateZones } from './combat';
import { FLOOR_Y, MAX_HP, PAINT_HEAL, SLOW_MULT, SLOW_TIME, WEAKSPOT_MULT } from './constants';
import { ENEMIES, EXPANSION_ENEMIES } from './enemies';
import { stepGame } from './simulation';
import { input, makeGame, playing } from './testHelpers';
import type { Enemy, GameState } from './types';
import { addZone, isTargetable, spawnBoss, spawnBullet, spawnEnemy } from './world';

/** A mid-stage game with an empty street and a player who can't be hurt by stray contact. */
function arena(): GameState {
  const s = playing(makeGame());
  s.player.x = s.cameraX + 120;
  return s;
}

function tick(s: GameState, e: Enemy, seconds: number): void {
  for (let i = 0; i < Math.round(seconds * 60); i++) updateEnemy(s, e, 1 / 60);
}

describe('expansion mutants', () => {
  it('every one runs its behaviour for a while without breaking', () => {
    for (const kind of EXPANSION_ENEMIES) {
      const s = arena();
      const e = spawnEnemy(s, kind, s.cameraX + 260);
      e.entered = true;
      s.locked = true;
      for (let i = 0; i < 60 * 8; i++) {
        s.player.invuln = 1;
        stepGame(s, input());
      }
      expect(Number.isFinite(e.x) && Number.isFinite(e.y), kind).toBe(true);
      expect(e.y, kind).toBeLessThanOrEqual(FLOOR_Y);
    }
  });

  it('Conelango hides under its cone (half damage), spits goo, then sits dazed', () => {
    const s = arena();
    const e = spawnEnemy(s, 'conelango', s.player.x + 60);
    e.entered = true;
    e.cooldown = 0;
    tick(s, e, 1 / 60);
    expect(e.state).toBe('telegraph');
    expect(e.armored).toBe(true);
    damageEnemy(s, e, 10, { fromX: s.player.x });
    expect(e.hp).toBe(40);
    for (let t = 0; t < 1.25; t += 1 / 60) tick(s, e, 1 / 60);
    expect(e.state).toBe('attack');
    expect(e.armored).toBe(false);
    for (let t = 0; t < 0.5; t += 1 / 60) tick(s, e, 1 / 60);
    const spit = s.bullets.filter((b) => b.active && b.owner === 'enemy' && b.shot === 'ember');
    expect(spit.length).toBeGreaterThan(1);
    expect(spit.every((b) => b.vx < 0 && b.damage === ENEMIES.conelango.attack)).toBe(true);
    expect(e.state).toBe('recover');
    damageEnemy(s, e, 10, { fromX: s.player.x });
    expect(e.hp).toBe(30);
  });

  it('a stealth burrower can only be targeted once it has surfaced', () => {
    const s = arena();
    const e = spawnEnemy(s, 'ratoeirao', s.player.x + 80);
    e.entered = true;
    e.cooldown = 0;
    expect(e.state).toBe('hidden');
    expect(isTargetable(e)).toBe(false);
    tick(s, e, 1 / 60);
    expect(e.state).toBe('telegraph');
    expect(isTargetable(e)).toBe(false);
    tick(s, e, 0.6);
    expect(e.state).toBe('attack');
    expect(isTargetable(e)).toBe(true);
  });

  it('Quatodo slides about 40 px on its squeegee and leaves a soap streak', () => {
    const s = arena();
    const e = spawnEnemy(s, 'quatirodo', s.player.x + 60);
    e.entered = true;
    e.cooldown = 0;
    tick(s, e, 0.35 + 2 / 60);
    const start = e.x;
    tick(s, e, 0.25);
    expect(start - e.x).toBeGreaterThan(35);
    expect(start - e.x).toBeLessThan(50);
    expect(s.zones.some((z) => z.active && z.kind === 'soap')).toBe(true);
  });

  it('Beija-Peteca spikes straight down, then bounces back up', () => {
    const s = arena();
    const e = spawnEnemy(s, 'beijapeteca', s.player.x + 5);
    e.entered = true;
    e.cooldown = 0;
    tick(s, e, 0.4 + 2 / 60);
    expect(e.state).toBe('attack');
    while (e.state === 'attack') {
      expect(e.vx).toBe(0);
      tick(s, e, 1 / 60);
    }
    expect(e.y).toBeGreaterThan(FLOOR_Y - 4);
    tick(s, e, 0.3);
    expect(e.y).toBeLessThan(FLOOR_Y - 40);
  });

  it('Amestiço bursts four quills when it dies', () => {
    const s = arena();
    const e = spawnEnemy(s, 'ouricoametista', s.player.x + 100);
    killEnemy(s, e);
    expect(s.bullets.filter((b) => b.active && b.shot === 'quill')).toHaveLength(4);
  });

  it("Macatorre's sparking top takes double damage", () => {
    const s = arena();
    const top = spawnEnemy(s, 'torremacaco', s.player.x + 150);
    damageEnemy(s, top, 10, { fromX: s.player.x, hitY: top.y - top.h * 0.9 });
    expect(top.maxHp - top.hp).toBe(10 * WEAKSPOT_MULT);
    const body = spawnEnemy(s, 'torremacaco', s.player.x + 200);
    damageEnemy(s, body, 10, { fromX: s.player.x, hitY: body.y - body.h * 0.3 });
    expect(body.maxHp - body.hp).toBe(10);
  });
});

describe('expansion hazards', () => {
  it('a Tintajura paint puddle heals hurt mutants in it, never a boss', () => {
    const s = arena();
    const hurt = spawnEnemy(s, 'piacava', s.player.x + 200);
    hurt.hp = 2;
    const boss = spawnBoss(s, 'boi_boteco', s.player.x + 205);
    boss.hp = 100;
    addZone(s, 'paint', hurt.x - 24, 48, FLOOR_Y - 6, 6, 0, 3.2);
    updateZones(s, 1 / 60);
    expect(hurt.hp).toBe(Math.min(hurt.maxHp, 2 + PAINT_HEAL));
    expect(boss.hp).toBe(100);
    expect(s.player.hp).toBe(MAX_HP);
  });

  it("Escorpicate's stinger hurts and yanks you toward it", () => {
    const s = arena();
    const p = s.player;
    spawnBullet(s, 'enemy', { shot: 'stinger', x: p.x + 4, y: FLOOR_Y - 16, vx: -280, radius: 5, push: 230 });
    updateBullets(s, 1 / 60);
    expect(p.hp).toBeLessThan(MAX_HP);
    expect(p.push).toBe(230);
  });

  it('a snap-trap snaps once, stings and slows you', () => {
    const s = arena();
    const p = s.player;
    const z = addZone(s, 'snap_trap', p.x - 10, 20, FLOOR_Y - 8, 8, 0, 3);
    updateZones(s, 1 / 60);
    expect(p.hp).toBe(MAX_HP - 1);
    expect(p.slow).toBe(SLOW_TIME);
    expect(z.spent).toBe(true);
    const startX = p.x;
    stepGame(s, input({ moveX: 1 }));
    const slowStep = p.x - startX;
    p.slow = 0;
    const freeX = p.x;
    stepGame(s, input({ moveX: 1 }));
    expect(slowStep / (p.x - freeX)).toBeCloseTo(SLOW_MULT, 2);
  });

  it("a dash hops a snap-trap and cuts through the stinger's pull", () => {
    const s = arena();
    const p = s.player;
    p.dashIframes = 0.2;
    addZone(s, 'snap_trap', p.x - 10, 20, FLOOR_Y - 8, 8, 0, 3);
    spawnBullet(s, 'enemy', { shot: 'stinger', x: p.x + 4, y: FLOOR_Y - 16, vx: -280, radius: 5, push: 230 });
    updateZones(s, 1 / 60);
    updateBullets(s, 1 / 60);
    expect(p.slow).toBe(0);
    expect(p.push).toBe(0);
    expect(p.hp).toBe(MAX_HP);
  });

  it("Tevuja's static wave slows you", () => {
    const s = arena();
    const p = s.player;
    spawnBullet(s, 'enemy', { shot: 'static', x: p.x, y: FLOOR_Y - 17, radius: 7 });
    updateBullets(s, 1 / 60);
    expect(p.slow).toBe(SLOW_TIME);
  });

  it("Emáforo's green light hastes its neighbours, then red shocks its feet", () => {
    const s = arena();
    const ema = spawnEnemy(s, 'emasemaforo', s.player.x + 70);
    const buddy = spawnEnemy(s, 'piacava', ema.x + 30);
    const far = spawnEnemy(s, 'piacava', ema.x + 300);
    ema.entered = true;
    ema.cooldown = 0;
    ema.timer = 0.5;
    tick(s, ema, 1 / 60);
    expect(buddy.haste).toBeGreaterThan(0);
    expect(far.haste).toBe(0);
    tick(s, ema, 0.5 + 0.6 + 1 / 30);
    expect(ema.state).toBe('attack');
    expect(s.zones.some((z) => z.active && z.kind === 'shock_ring')).toBe(true);
  });

  it('Canuiuiú foam bombs bounce once before they burst', () => {
    const s = arena();
    const b = spawnBullet(s, 'enemy', {
      shot: 'foam',
      x: s.player.x + 150,
      y: FLOOR_Y - 7,
      vy: 120,
      gravity: 380,
      radius: 6,
      bounces: 1,
    });
    updateBullets(s, 1 / 60);
    expect(b.active).toBe(true);
    expect(b.vy).toBeLessThan(0);
    b.y = FLOOR_Y - 7;
    b.vy = 120;
    updateBullets(s, 1 / 60);
    expect(b.active).toBe(false);
    expect(s.blasts.some((blast) => blast.active)).toBe(true);
  });
});

describe('stealth burrowers', () => {
  it('surface on their own when the player keeps out of reach', () => {
    const s = arena();
    const e = spawnEnemy(s, 'escorpiaoalicate', s.player.x + 300);
    e.entered = true;
    e.cooldown = 0;
    tick(s, e, 3);
    expect(e.state).not.toBe('hidden');
    expect(Math.abs(e.x - s.player.x)).toBeLessThan(120);
  });
});
