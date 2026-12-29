import { describe, expect, it } from 'vitest';
import { CHOP_REACH, leapTarget, startLeap, updateEnemy } from './ai';
import { damageEnemy, killEnemy, updateBlasts, updateBullets, updateZones } from './combat';
import {
  CHIMNEY_BLOAT,
  FLOOR_Y,
  LEAP_MARGIN,
  LEAP_SETTLE,
  LEAP_TIME,
  MAX_HP,
  SLOW_TIME,
  VIEW_WIDTH,
} from './constants';
import { ENEMIES, hasTrait, REGULAR_ENEMIES } from './enemies';
import { capped, drainEvents, stepGame } from './simulation';
import { FINAL_STAGE, STAGES } from './stages';
import { input, makeGame, playing } from './testHelpers';
import type { Enemy, GameState, StageSpec } from './types';
import { isTargetable, spawnBullet, spawnEnemy } from './world';

const TALL = REGULAR_ENEMIES.filter((kind) => hasTrait(kind, 'tall'));

function arena(): GameState {
  const s = playing(makeGame());
  s.player.x = s.cameraX + 120;
  return s;
}

function tick(s: GameState, e: Enemy, seconds: number): void {
  for (let i = 0; i < Math.round(seconds * 60); i++) updateEnemy(s, e, 1 / 60);
}

/** A tall mutant standing in the view, done with its leap-in. */
function planted(s: GameState, kind: Enemy['kind'], x: number): Enemy {
  const e = spawnEnemy(s, kind as never, x);
  e.entered = true;
  e.cooldown = 0;
  return e;
}

describe('tall mutants', () => {
  it('are the six mini-boss elites: 200–320 HP, barely moving', () => {
    expect(TALL).toHaveLength(6);
    for (const kind of TALL) {
      const spec = ENEMIES[kind];
      expect(spec.hp, kind).toBeGreaterThanOrEqual(200);
      expect(spec.hp, kind).toBeLessThanOrEqual(320);
      expect(spec.speed, kind).toBeLessThanOrEqual(10);
      expect(spec.landingOffset, kind).toBeDefined();
    }
  });

  it('land inside the view and never closer to the player than their landing offset', () => {
    for (const kind of TALL) {
      const [min] = ENEMIES[kind].landingOffset ?? [0];
      for (const at of [LEAP_MARGIN, VIEW_WIDTH / 2, VIEW_WIDTH - LEAP_MARGIN]) {
        for (let seed = 1; seed <= 5; seed++) {
          const s = playing(makeGame({ seed }));
          s.player.x = s.cameraX + at;
          const x = leapTarget(s, kind);
          expect(x, kind).toBeGreaterThanOrEqual(s.cameraX + LEAP_MARGIN);
          expect(x, kind).toBeLessThanOrEqual(s.cameraX + VIEW_WIDTH - LEAP_MARGIN);
          expect(Math.abs(x - s.player.x), kind).toBeGreaterThanOrEqual(min);
        }
      }
    }
  });

  it('leap in from off-screen untouchable, thud down once, then settle into their AI', () => {
    const s = arena();
    s.locked = true;
    const e = spawnEnemy(s, 'louvaescada', s.cameraX + VIEW_WIDTH + 30);
    startLeap(s, e);
    const target = e.tx;
    expect(e.x < s.cameraX || e.x > s.cameraX + VIEW_WIDTH).toBe(true);
    drainEvents(s);
    let landings = 0;
    const home = s.player.x;
    while (e.state === 'leap_in') {
      // The friend stands right under it while it's in the air: no contact damage.
      s.player.x = e.y < FLOOR_Y - 1 || e.timer > LEAP_SETTLE ? e.x : home;
      stepGame(s, input());
      landings += drainEvents(s).filter((ev) => ev.type === 'tall_land').length;
      if (e.state === 'leap_in' && e.y < FLOOR_Y - 1) expect(isTargetable(e)).toBe(false);
    }
    expect(s.player.hp).toBe(MAX_HP);
    expect(landings).toBe(1);
    expect(e.x).toBe(target);
    expect(e.y).toBe(FLOOR_Y);
    expect(e.state).toBe('move');
    expect(isTargetable(e)).toBe(true);
  });

  it('keep an ambush lock open while one is still leaping in', () => {
    const s = playing(makeGame());
    const lock = s.stage.segments.findIndex((seg) => seg.kind === 'lock');
    const seg = s.stage.segments[lock];
    if (seg.kind !== 'lock') throw new Error('stage 1 has an ambush');
    s.segIndex = lock;
    s.locked = true;
    s.waveIndex = seg.waves.length;
    s.spawnQueue.length = 0;
    const e = spawnEnemy(s, 'emasemaforo', s.cameraX + VIEW_WIDTH + 30);
    startLeap(s, e);
    s.player.invuln = 99;
    stepGame(s, input());
    expect(s.segIndex).toBe(lock);
    killEnemy(s, e);
    stepGame(s, input());
    expect(s.segIndex).toBe(lock + 1);
  });

  it('rooted ones still turn to face the player when they dash behind', () => {
    for (const kind of ['emasemaforo', 'marimbondochamine'] as const) {
      const s = arena();
      const e = planted(s, kind, s.player.x + 150);
      tick(s, e, 1 / 60);
      expect(e.facing, kind).toBe(-1);
      s.player.x = e.x + 80;
      tick(s, e, 1 / 60);
      expect(e.facing, kind).toBe(1);
      expect(e.x, kind).toBe(s.player.x - 80);
    }
  });
});

describe('Pinguim-Geladeira', () => {
  it('takes half damage on its shut door, full from behind or with the door open', () => {
    const s = arena();
    const e = planted(s, 'pinguimgeladeira', s.player.x + 140);
    e.facing = -1;
    damageEnemy(s, e, 10, { fromX: s.player.x });
    expect(e.maxHp - e.hp).toBe(5);
    damageEnemy(s, e, 10, { fromX: e.x + 100 });
    expect(e.maxHp - e.hp).toBe(15);
    e.state = 'attack';
    damageEnemy(s, e, 10, { fromX: s.player.x });
    expect(e.maxHp - e.hp).toBe(25);
  });

  it('opens up to spit three ice cubes and a frosty gust that slows without hurting', () => {
    const s = arena();
    const e = planted(s, 'pinguimgeladeira', s.player.x + 140);
    tick(s, e, 1 / 60);
    expect(e.state).toBe('telegraph');
    tick(s, e, 0.65);
    expect(e.state).toBe('attack');
    const shots = s.bullets.filter((b) => b.active && b.owner === 'enemy');
    expect(shots.filter((b) => b.shot === 'ice')).toHaveLength(3);
    expect(shots.filter((b) => b.shot === 'frost')).toHaveLength(1);
    const p = s.player;
    for (const b of shots) b.active = false;
    spawnBullet(s, 'enemy', { shot: 'frost', x: p.x, y: FLOOR_Y - 8, radius: 6, halfH: 8 });
    updateBullets(s, 1 / 60);
    expect(p.slow).toBe(SLOW_TIME);
    expect(p.hp).toBe(MAX_HP);
  });
});

describe('Louva-Escada', () => {
  it(`chops ${CHOP_REACH} px in front after its rung rattle, then sticks in the floor`, () => {
    for (const [gap, hurt] of [
      [CHOP_REACH - 15, true],
      [CHOP_REACH + 20, false],
    ] as const) {
      const s = arena();
      const e = planted(s, 'louvaescada', s.player.x + gap);
      tick(s, e, 1 / 60);
      if (!hurt) {
        expect(e.state).toBe('move');
        continue;
      }
      expect(e.state).toBe('telegraph');
      tick(s, e, 0.72);
      expect(e.state).toBe('attack');
      updateZones(s, 1 / 60);
      expect(s.player.hp).toBe(MAX_HP - ENEMIES.louvaescada.attack);
      tick(s, e, 0.45);
      expect(e.state).toBe('attack');
      expect(e.vx).toBe(0);
    }
  });
});

describe('Marimbondo-Chaminé', () => {
  it('lobs three wasp-embers and never moves', () => {
    const s = arena();
    const e = planted(s, 'marimbondochamine', s.player.x + 200);
    const x = e.x;
    tick(s, e, 0.7);
    expect(s.bullets.filter((b) => b.active && b.shot === 'wasp')).toHaveLength(3);
    expect(e.x).toBe(x);
  });

  it('bloats for half a second when it dies, then bursts at its base', () => {
    const s = arena();
    const e = planted(s, 'marimbondochamine', s.player.x + 20);
    killEnemy(s, e);
    updateBlasts(s, CHIMNEY_BLOAT - 0.1);
    expect(s.player.hp).toBe(MAX_HP);
    updateBlasts(s, 0.2);
    expect(s.player.hp).toBe(MAX_HP - ENEMIES.marimbondochamine.attack);
  });
});

describe('leap-in timing', () => {
  it('takes the warning, the jump and the settle', () => {
    const s = arena();
    const e = spawnEnemy(s, 'tuiuiucano', s.cameraX + VIEW_WIDTH + 30);
    startLeap(s, e);
    tick(s, e, LEAP_TIME - 0.05);
    expect(e.state).toBe('leap_in');
    tick(s, e, 0.1);
    expect(e.state).toBe('move');
  });
});

describe('scripted tall beats', () => {
  /** The tall mutants each ambush brings, lock by lock (the final horde last). */
  const beatsOf = (stage: StageSpec) =>
    stage.segments.flatMap((seg) =>
      seg.kind === 'lock' ? [seg.waves.flat().filter((entry) => TALL.includes(entry.kind as never))] : [],
    );

  it('never come from the walking legs', () => {
    for (const stage of STAGES)
      for (const seg of stage.segments)
        if (seg.kind === 'push') for (const kind of seg.pool) expect(TALL, stage.id).not.toContain(kind);
  });

  it('0 on stage 1, 2 on boss stages (locks 2 and 3), 3 on Megamix and the tower', () => {
    for (const stage of STAGES) {
      const beats = beatsOf(stage);
      const counts = beats.map((entries) => entries.reduce((n, entry) => n + entry.count, 0));
      const total = counts.reduce((a, b) => a + b, 0);
      if (stage.index === 0) expect(total).toBe(0);
      else if (stage.id === 'tower') expect(counts).toEqual([1, 1, 1]);
      else if (stage.finale === 'horde') expect(counts, stage.id).toEqual([0, 1, 1, 1]);
      else expect(counts, stage.id).toEqual([0, 1, 1]);
    }
  });

  it("a Megamix alternates its act's pair: A, B, A", () => {
    for (const stage of STAGES.filter((st) => st.finale === 'horde')) {
      const kinds = beatsOf(stage).flatMap((entries) => entries.map((entry) => entry.kind));
      const [a, b] = stage.tall;
      expect(kinds, stage.id).toEqual([a, b, a]);
    }
  });

  it('the tower picks one tall mutant from each act per run, the same for the same seed', () => {
    const tower = STAGES[FINAL_STAGE];
    const acts = tower.tallPicks ?? [];
    expect(acts).toHaveLength(3);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const lineUp = beatsOf(makeGame({ stageIndex: FINAL_STAGE, seed }).stage).map(
        (entries) => entries[0].kind,
      );
      for (const [act, kind] of lineUp.entries()) expect(acts[act]).toContain(kind);
      expect(beatsOf(makeGame({ stageIndex: FINAL_STAGE, seed }).stage).map((e) => e[0].kind)).toEqual(
        lineUp,
      );
      seen.add(lineUp.join());
    }
    expect(seen.size).toBeGreaterThan(4);
  });

  it('only one tall mutant is ever on the field at a time', () => {
    const s = arena();
    spawnEnemy(s, 'marimbondochamine', s.player.x + 200);
    expect(capped(s, 'pinguimgeladeira')).toBe(true);
    expect(capped(s, 'piacava')).toBe(false);
  });
});
