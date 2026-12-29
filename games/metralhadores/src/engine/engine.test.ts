import { describe, expect, it } from 'vitest';
import { updateEnemy } from './ai';
import { createAutopilot } from './autopilot';
import { updateBoss } from './bossAi';
import {
  damageEnemy,
  hurtPlayer,
  inWeakspot,
  killEnemy,
  updateBullets,
  updateBurn,
  updateZones,
} from './combat';
import {
  CHOP_HIT,
  CHOP_STUCK,
  FLOOR_Y,
  JABUTI_TURN_DELAY,
  JET_GROW,
  LOCK_MARGIN,
  MAX_HP,
  MICADEIRA_SHIELD,
  OVERCHARGE_TIME,
  QUEIJINHO_SHIELD,
  STINK_GRACE,
  TANKGATOR_MIN_SCALE,
  VIEW_WIDTH,
} from './constants';
import { BOSS_CONTACT_DAMAGE, BOSS_MOVE_DAMAGE, contactDamage, formatHearts, QUARTERS } from './damage';
import { ENEMIES, hasTrait, isAirborne } from './enemies';
import { claim, makePool } from './pools';
import { capped, cheatWin, drainEvents, lastWonLock, stageProgress, stepGame } from './simulation';
import { STAGE_COUNT, STAGES, stageDistance, stageMarkers } from './stages';
import { input, makeGame, playing, run } from './testHelpers';
import type {
  BossMoveId,
  Enemy,
  EnemyKind,
  EnemySpec,
  GameEvent,
  GameState,
  HordeBossId,
  Segment,
} from './types';
import { effectiveWeapon, playerWeapon, WEAPONS } from './weapons';
import {
  addZone,
  dropPickup,
  isTargetable,
  queueBlast,
  spawnBoss,
  spawnBullet,
  spawnCrate,
  spawnEnemy,
  zoneSpan,
} from './world';

const events = (s: GameState, type: GameEvent['type']) => drainEvents(s).filter((e) => e.type === type);

describe('pools', () => {
  it('reuses a free slot, then recycles the oldest live one, never a kept one', () => {
    const pool = makePool(3, () => ({ active: false, born: 0, boss: false }));
    const a = claim(pool, 1);
    a.active = true;
    a.boss = true;
    const b = claim(pool, 2);
    b.active = true;
    const c = claim(pool, 3);
    c.active = true;
    expect(claim(pool, 4, (item) => item.boss)).toBe(b);
  });
});

describe('smart auto-aim', () => {
  it('never fires at mutants beyond the weapon range or off screen', () => {
    const s = playing(makeGame());
    const range = WEAPONS.flaviane.range;
    spawnEnemy(s, 'piacava', s.player.x + range + 60).vx = 0;
    spawnEnemy(s, 'piacava', s.cameraX - 40);
    for (const e of s.enemies) e.cooldown = 99;
    drainEvents(s);
    stepGame(s, input());
    expect(events(s, 'shot')).toHaveLength(0);
  });

  it('fires once a mutant is visible and in range', () => {
    const s = playing(makeGame());
    spawnEnemy(s, 'piacava', s.player.x + 90);
    drainEvents(s);
    run(s, 0.2);
    expect(events(s, 'shot').length).toBeGreaterThan(0);
  });
});

describe('dodge dash', () => {
  it('passes cleanly through a mutant that would otherwise hurt on contact', () => {
    const touch = (dash: boolean) => {
      const s = playing(makeGame());
      const e = spawnEnemy(s, 'piacava', s.player.x + 22);
      e.cooldown = 99;
      stepGame(s, input({ moveX: 1, dashPressed: dash }));
      run(s, 0.2, { moveX: 1 });
      return s.player.hp;
    };
    expect(touch(true)).toBe(MAX_HP);
    expect(touch(false)).toBeLessThan(MAX_HP);
  });
});

describe('queijinho spawn shield', () => {
  it('cannot be hurt or targeted for 2 s after popping out of a Capiqueijo', () => {
    const s = playing(makeGame({ stageIndex: 1 }));
    const cheese = spawnEnemy(s, 'capiqueijo', s.player.x + 120);
    killEnemy(s, cheese);
    const puffs = s.enemies.filter((e) => e.active && e.kind === 'queijinho');
    expect(puffs).toHaveLength(2);
    const [puff] = puffs;
    expect(isTargetable(puff)).toBe(false);
    expect(damageEnemy(s, puff, 999, { fromX: s.player.x })).toBe('blocked');
    updateBurn(s, QUEIJINHO_SHIELD + 0.01);
    expect(isTargetable(puff)).toBe(true);
    damageEnemy(s, puff, 999, { fromX: s.player.x });
    expect(puff.hp).toBeLessThanOrEqual(0);
  });
});

describe('enemy projectiles', () => {
  it.each([
    ['spark', {}],
    ['hubcap', { radius: 6 }],
    ['pressure_cooker', { splash: 30, damage: 2 }],
    ['capsule', { hatch: 'piacava' }],
    ['energy_wave', { radius: 10 }],
  ] as const)('a player shot pops a %s without it bursting or hatching', (shot, extra) => {
    const s = playing(makeGame());
    const y = FLOOR_Y - 20;
    const projectile = spawnBullet(s, 'enemy', {
      shot,
      x: s.player.x + 60,
      y,
      vx: -60,
      radius: 4,
      ...extra,
    });
    const bullet = spawnBullet(s, 'player', {
      shot: 'tracer',
      x: s.player.x + 40,
      y,
      vx: 300,
      radius: 2,
      damage: 5,
    });
    drainEvents(s);
    const enemies = s.enemies.filter((e) => e.active).length;
    for (let i = 0; i < 10 && projectile.active; i++) updateBullets(s, 1 / 60);
    expect(projectile.active).toBe(false);
    expect(bullet.active).toBe(false);
    const events = drainEvents(s);
    expect(events).toContainEqual(expect.objectContaining({ type: 'shot_down' }));
    expect(events).not.toContainEqual(expect.objectContaining({ type: 'explosion' }));
    expect(s.enemies.filter((e) => e.active)).toHaveLength(enemies);
  });

  it("player shots pass through Ventilobo's gust", () => {
    const s = playing(makeGame());
    const y = FLOOR_Y - 20;
    const gust = spawnBullet(s, 'enemy', { shot: 'gust', x: s.player.x + 60, y, vx: -60, radius: 8 });
    const bullet = spawnBullet(s, 'player', {
      shot: 'tracer',
      x: s.player.x + 40,
      y,
      vx: 300,
      radius: 2,
      damage: 5,
    });
    drainEvents(s);
    for (let i = 0; i < 10; i++) updateBullets(s, 1 / 60);
    expect(gust.active).toBe(true);
    expect(bullet.x).toBeGreaterThan(gust.x);
    expect(drainEvents(s)).not.toContainEqual(expect.objectContaining({ type: 'shot_down' }));
  });
});

describe('brigadeiro rampage', () => {
  it('makes the friend invincible until it wears off', () => {
    const s = playing(makeGame());
    s.player.overcharge = OVERCHARGE_TIME;
    expect(hurtPlayer(s, 2)).toBe(false);
    run(s, OVERCHARGE_TIME + 0.1);
    expect(s.player.overcharge).toBe(0);
    expect(hurtPlayer(s, 2)).toBe(true);
    expect(s.player.hp).toBe(MAX_HP - 2);
  });
});

describe('quarter-heart damage', () => {
  it('starts every friend on 3 hearts and dies once the last quarter is gone', () => {
    const s = playing(makeGame());
    expect(s.player.hp).toBe(3 * QUARTERS);
    expect(hurtPlayer(s, 3)).toBe(true);
    expect(s.player.hp).toBe(9);
    s.player.invuln = 0;
    s.player.hp = 1;
    hurtPlayer(s, 3);
    expect(s.player.hp).toBe(0);
    expect(s.damageTaken).toBe(4);
    expect(drainEvents(s)).toContainEqual({ type: 'player_hurt', hp: 0, lost: 1 });
  });

  it('keeps mutants at ¼–¾ and lets only boss attacks reach a full heart', () => {
    for (const spec of Object.values(ENEMIES)) {
      expect(spec.attack).toBeGreaterThanOrEqual(1);
      expect(spec.attack).toBeLessThanOrEqual(3);
    }
    expect(Math.max(...Object.values(BOSS_MOVE_DAMAGE).map((d) => d ?? 0))).toBe(QUARTERS);
  });

  it("the Boiteco's fresh Micadeiras can't be hurt for MICADEIRA_SHIELD", () => {
    const s = playing(makeGame());
    const boss = spawnBoss(s, 'boi_boteco', s.player.x + 200);
    boss.entered = true;
    boss.state = 'telegraph';
    boss.move = 'summon_micadeiras';
    boss.timer = 0;
    updateBoss(s, boss, 1 / 60);
    const chairs = s.enemies.filter((e) => e.active && e.kind === 'micadeira');
    expect(chairs).toHaveLength(2);
    for (const chair of chairs) expect(damageEnemy(s, chair, 999, { fromX: s.player.x })).toBe('blocked');
    updateBurn(s, MICADEIRA_SHIELD + 0.01);
    for (const chair of chairs) {
      damageEnemy(s, chair, 999, { fromX: s.player.x });
      expect(chair.hp).toBeLessThanOrEqual(0);
    }
  });

  it('hurts by the attacker: mutant touch, boss bump and body attack', () => {
    const s = playing(makeGame());
    expect(contactDamage(spawnEnemy(s, 'motomelo', s.player.x + 200))).toBe(3);
    const boss = spawnBoss(s, 'boi_boteco', s.player.x + 200);
    expect(contactDamage(boss)).toBe(BOSS_CONTACT_DAMAGE);
    boss.state = 'attack';
    boss.move = 'stampede';
    expect(contactDamage(boss)).toBe(QUARTERS);
  });

  it('stamps enemy shots, hazards and blasts with their damage', () => {
    const s = playing(makeGame());
    expect(spawnBullet(s, 'enemy', { shot: 'spark', x: 0, y: 0 }).damage).toBe(ENEMIES.benjasapo.attack);
    expect(spawnBullet(s, 'enemy', { shot: 'capsule', x: 0, y: 0 }).damage).toBe(BOSS_MOVE_DAMAGE.capsules);
    expect(addZone(s, 'pillar', 0, 10, 0, 10, 0, 1).damage).toBe(QUARTERS);
    expect(addZone(s, 'bite', 0, 10, 0, 10, 0, 1).damage).toBe(ENEMIES.desentupiranha.attack);
    const hp = s.player.hp;
    queueBlast(s, s.player.x, FLOOR_Y - 20, 40, 0, 0, false, 'enemy', 3);
    run(s, 0.05);
    expect(s.player.hp).toBe(hp - 3);
  });

  it('writes quarters as hearts', () => {
    expect([0, 1, 2, 3, 4, 11, 12].map(formatHearts)).toEqual(['0', '¼', '½', '¾', '1', '2¾', '3']);
  });
});

describe('weapons', () => {
  it("Marcelo's d20 crits (Nat 20) on every Nth shot", () => {
    const s = playing(makeGame({ characterId: 'marcelo' }));
    const n = WEAPONS.marcelo.critEveryN ?? 0;
    expect(n).toBeGreaterThan(1);
    const target = spawnEnemy(s, 'jabutifiltro', s.player.x + 120);
    target.hp = target.maxHp = 1e9;
    target.facing = 1;
    const crits: boolean[] = [];
    for (let i = 0; i < 60 * 30 && crits.length < n * 2; i++) {
      s.player.invuln = 1;
      target.x = s.player.x + 120;
      stepGame(s, input());
      for (const ev of drainEvents(s)) if (ev.type === 'shot') crits.push(ev.crit);
    }
    expect(crits.slice(0, n * 2)).toEqual(Array.from({ length: n * 2 }, (_, i) => (i + 1) % n === 0));
  });

  it("the Jabutifiltro's shell blocks front shots unless the gun pierces armour", () => {
    const damageTaken = (characterId: 'flaviane' | 'mariana') => {
      const s = playing(makeGame({ characterId }));
      const shell = spawnEnemy(s, 'jabutifiltro', s.player.x + 140);
      shell.facing = -1;
      shell.cooldown = 99;
      for (let i = 0; i < 120; i++) {
        s.player.invuln = 1;
        shell.facing = -1;
        shell.x = s.player.x + 140;
        stepGame(s, input());
      }
      return shell.maxHp - shell.hp;
    };
    expect(damageTaken('flaviane')).toBe(0);
    expect(damageTaken('mariana')).toBeGreaterThan(0);
  });

  it('the Jabutifiltro takes JABUTI_TURN_DELAY to turn its shell toward a friend behind it', () => {
    const s = playing(makeGame({ characterId: 'kavis' }));
    const shell = spawnEnemy(s, 'jabutifiltro', s.player.x + 140);
    shell.facing = 1;
    const dt = 1 / 60;
    let waited = 0;
    while (shell.facing === 1 && waited < 5) {
      updateEnemy(s, shell, dt);
      waited += dt;
    }
    expect(shell.facing).toBe(-1);
    expect(waited).toBeGreaterThan(JABUTI_TURN_DELAY);
    expect(waited).toBeLessThan(JABUTI_TURN_DELAY + 0.05);
  });

  it("the Jabutifiltro's jet stretches out of its nozzle over JET_GROW and only hurts as far as it has reached", () => {
    const s = playing(makeGame({ characterId: 'kavis' }));
    const shell = spawnEnemy(s, 'jabutifiltro', s.player.x + 100);
    shell.facing = -1;
    shell.state = 'telegraph';
    shell.timer = 0;
    updateEnemy(s, shell, 1 / 60);
    const jet = s.zones.find((z) => z.active && z.kind === 'jet');
    expect(jet).toBeDefined();
    if (!jet) return;
    // Its far end is 110 px past the shell; it grows from the nozzle end, toward the friend.
    expect(jet.x).toBeCloseTo(shell.x - shell.w / 2 - 110, 5);
    expect(zoneSpan(jet).w).toBe(0);
    jet.age = JET_GROW / 2;
    const half = zoneSpan(jet);
    expect(half.x + half.w).toBeCloseTo(jet.x + jet.w, 5);
    expect(half.w).toBeCloseTo(jet.w / 2, 5);
    jet.age = 0;
    const hp = s.player.hp;
    for (let t = 0; t < JET_GROW * 0.5; t += 1 / 60) updateZones(s, 1 / 60);
    expect(s.player.hp).toBe(hp);
    for (let t = 0; t < JET_GROW * 0.6; t += 1 / 60) updateZones(s, 1 / 60);
    expect(s.player.hp).toBeLessThan(hp);
  });

  it('splash shots open crates', () => {
    const s = playing(makeGame({ characterId: 'bia' }));
    spawnCrate(s, s.player.x + 60);
    queueBlast(s, s.player.x + 70, FLOOR_Y - 4, 52, 30, 0, false, 'player');
    stepGame(s, input());
    expect(events(s, 'crate_break')).toHaveLength(1);
  });
});

describe('Tatu-Botijão chain', () => {
  it('detonates neighbours one after another, not all on the same frame', () => {
    const s = playing(makeGame());
    const tatus = [0, 1, 2].map((i) => spawnEnemy(s, 'tatubotijao', s.player.x + 200 + i * 30));
    for (const t of tatus) t.cooldown = 99;
    killEnemy(s, tatus[0]);
    const ticks: number[] = [];
    for (let i = 0; i < 60; i++) {
      s.player.invuln = 1;
      stepGame(s, input());
      for (const ev of drainEvents(s)) if (ev.type === 'explosion') ticks.push(s.tick);
    }
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    expect(new Set(ticks).size).toBe(ticks.length);
  });
});

describe('off-screen mutants', () => {
  it('walk into view before attacking, even when already close enough to the player', () => {
    const s = playing(makeGame());
    s.player.x = s.cameraX + VIEW_WIDTH - 40;
    const e = spawnEnemy(s, 'jacarecaixa', s.cameraX + VIEW_WIDTH + 30);
    e.cooldown = 0;
    const startX = e.x;
    for (let i = 0; i < 30; i++) updateEnemy(s, e, 1 / 60);
    expect(e.state).toBe('move');
    expect(e.x).toBeLessThan(startX);
    e.entered = true;
    for (let i = 0; i < 60 && e.state === 'move'; i++) updateEnemy(s, e, 1 / 60);
    expect(e.state).toBe('telegraph');
  });
});

describe('camera locks', () => {
  it('keep mutants that entered the arena inside its bounds', () => {
    const s = playing(makeGame());
    s.locked = true;
    s.segIndex = 1;
    s.waveIndex = 99;
    const e = spawnEnemy(s, 'piacava', s.cameraX + 200);
    e.entered = true;
    e.x = s.cameraX + VIEW_WIDTH + 80;
    s.player.invuln = 1;
    stepGame(s, input());
    expect(e.x).toBeLessThanOrEqual(s.cameraX + VIEW_WIDTH - LOCK_MARGIN - e.w / 2 + 0.01);
  });

  it('a puddle mutant still surfaces when the player keeps their distance', () => {
    const s = playing(makeGame({ stageIndex: 3 }));
    s.locked = true;
    s.segIndex = 1;
    s.waveIndex = 99;
    const e = spawnEnemy(s, 'desentupiranha', s.cameraX + 420);
    e.entered = true;
    let surfaced = false;
    for (let i = 0; i < 60 * 6 && !surfaced; i++) {
      s.player.invuln = 1;
      stepGame(s, input());
      surfaced = e.state !== 'hidden';
    }
    expect(surfaced).toBe(true);
  });
});

describe('campaign', () => {
  it('cheatWin jumps to the rescue and then wins the stage', () => {
    const s = makeGame();
    expect(cheatWin(s)).toBe(true);
    expect(s.phase).toBe('rescue');
    run(s, 4);
    expect(s.phase).toBe('won');
  });

  it.each(Array.from({ length: STAGE_COUNT }, (_, i) => i))(
    'stage %i walks through its timeline to the boss (or a Megamix to its win)',
    (stage) => {
      const s = makeGame({ stageIndex: stage, characterId: 'kavis' });
      const lastSeg = STAGES[stage].segments.length - 1;
      for (let i = 0; i < 60 * 300 && s.bossSlot < 0 && s.phase !== 'won'; i++) {
        s.player.invuln = 1;
        for (const e of s.enemies) if (e.active && !e.boss) killEnemy(s, e, false, true);
        stepGame(s, input({ moveX: 1 }));
        drainEvents(s);
      }
      if (STAGES[stage].finale === 'horde') {
        expect(s.phase).toBe('won');
        expect(s.segIndex).toBe(lastSeg + 1);
      } else {
        expect(s.segIndex).toBe(lastSeg);
        expect(s.bossSlot).toBeGreaterThanOrEqual(0);
      }
    },
  );

  it.each([1, 2, 3])('the demo pilot clears Stage 1 (seed %i) in a stage-length run', (seed) => {
    const s = makeGame({ seed });
    const pilot = createAutopilot();
    for (let i = 0; i < 60 * 150 && s.phase !== 'won' && s.phase !== 'lost'; i++) {
      stepGame(s, pilot.next(s));
      drainEvents(s);
    }
    expect(s.phase).toBe('won');
    expect(s.time).toBeLessThan(130);
  });
});

describe('stage progress tracker', () => {
  it('follows the walk through each push, holds at a lock and ends at the boss', () => {
    const s = makeGame();
    const { segments } = s.stage;
    const total = stageDistance(s.stage);
    expect(stageProgress(s)).toBe(0);
    const first = segments[0];
    if (first.kind !== 'push') throw new Error('stages open with a push');
    s.segIndex = 0;
    s.segEndX = s.player.x + first.length;
    s.player.x += first.length / 2;
    expect(stageProgress(s)).toBeCloseTo(first.length / 2 / total);
    const lock = segments.findIndex((seg) => seg.kind === 'lock');
    s.segIndex = lock;
    s.player.x += 500;
    const lockMarker = stageMarkers(s.stage)[0];
    expect(lockMarker.kind).toBe('lock');
    expect(stageProgress(s)).toBeCloseTo(lockMarker.at);
    s.segIndex = segments.length - 1;
    expect(stageMarkers(s.stage).at(-1)).toEqual({ kind: 'boss', at: 1 });
    expect(stageProgress(s)).toBe(1);
  });
});

describe('death checkpoint', () => {
  it('resumes right after the last NO ESCAPE! won, one heart short, with any bottle drunk before falling', () => {
    const plain = makeGame({ stageIndex: 3 });
    const locks = plain.stage.segments.flatMap((seg, i) => (seg.kind === 'lock' ? [i] : []));
    const s = makeGame({
      stageIndex: 3,
      checkpoint: locks[0],
      tonicLevel: 1,
      tonicDrunk: true,
      tonicBottle: true,
    });
    expect(s.segIndex).toBe(locks[0] + 1);
    expect(s.stage.segments[s.segIndex].kind).toBe('push');
    expect(s.locked).toBe(false);
    expect(s.tonicDropped).toBe(false);
    expect(s.player.tonic).toBe(2);
    expect(s.player.maxHp).toBe(MAX_HP + 2 * QUARTERS);
    expect(s.player.hp).toBe(s.player.maxHp - QUARTERS);
    expect(stageProgress(s)).toBeCloseTo(stageMarkers(s.stage).find((m) => m.kind === 'lock')?.at ?? -1);
    expect(s.player.x - s.cameraX).toBeGreaterThan(0);
    expect(s.player.x - s.cameraX).toBeLessThan(VIEW_WIDTH);
  });

  it('goes straight back to the boss after winning the final NO ESCAPE!', () => {
    const plain = makeGame({ stageIndex: 4 });
    const lastLock = plain.stage.segments.findLastIndex((seg) => seg.kind === 'lock');
    const s = makeGame({ stageIndex: 4, checkpoint: lastLock });
    expect(s.stage.segments[s.segIndex].kind).toBe('boss');
    expect(s.player.hp).toBe(MAX_HP - QUARTERS);
  });

  it('finds the last lock won, none before the first, and never in Trophy Room fights', () => {
    const s = makeGame();
    const locks = s.stage.segments.flatMap((seg, i) => (seg.kind === 'lock' ? [i] : []));
    s.segIndex = locks[0];
    expect(lastWonLock(s)).toBeNull();
    s.segIndex = locks[0] + 1;
    expect(lastWonLock(s)).toBe(locks[0]);
    s.segIndex = locks[1];
    expect(lastWonLock(s)).toBe(locks[0]);
    s.segIndex = s.stage.segments.length - 1;
    expect(lastWonLock(s)).toBe(locks.at(-1));
    const horde = makeGame({ hordeBosses: ['picaserra'] });
    horde.segIndex = horde.stage.segments.length - 1;
    expect(lastWonLock(horde)).toBeNull();
  });
});

describe('Biotônico Fontoura', () => {
  const reachBottle = (s: GameState) => {
    run(s, 4);
    for (const e of s.enemies) e.active = false;
    s.spawnTimer = 999;
    const seg = s.stage.segments[s.segIndex];
    if (seg.kind !== 'push') throw new Error('expected the first push');
    s.player.x = s.segEndX - seg.length * 0.35;
    s.cameraX = s.player.x - 200;
    stepGame(s, input());
    return s.pickups.find((item) => item.active && item.kind === 'tonic');
  };

  it('waits in the first walk when two ambushes were already won, and never fades', () => {
    expect(reachBottle(makeGame({ tonicDue: 2 }))).toBeUndefined();
    expect(reachBottle(makeGame({ tonicBottle: true, tonicDue: 1 }))).toBeUndefined();
    const s = makeGame({ tonicBottle: true, tonicDue: 2 });
    const bottle = reachBottle(s);
    expect(bottle).toBeDefined();
    run(s, 15);
    expect(bottle?.active).toBe(true);
  });

  it("drinking it adds a full heart and the friend's next upgrade on top of the saved level", () => {
    const s = makeGame({ characterId: 'kavis', tonicBottle: true, tonicDue: 2, tonicLevel: 1 });
    expect(s.player.maxHp).toBe(MAX_HP + QUARTERS);
    const bottle = reachBottle(s);
    if (!bottle) throw new Error('no bottle');
    s.player.hp = 2;
    drainEvents(s);
    bottle.x = s.player.x;
    bottle.y = FLOOR_Y - 6;
    stepGame(s, input());
    expect(drainEvents(s)).toContainEqual({ type: 'pickup', kind: 'tonic', full: false });
    expect(s.player.tonic).toBe(2);
    expect(s.player.maxHp).toBe(MAX_HP + 2 * QUARTERS);
    expect(s.player.hp).toBe(MAX_HP + 2 * QUARTERS);
    // Kavis: bottle 1 is speed and a quicker dash, bottle 2 is +8% damage.
    expect(playerWeapon(s.player)).toEqual(effectiveWeapon('kavis', 2));
    expect(playerWeapon(s.player).damage).toBeCloseTo(WEAPONS.kavis.damage * 1.08);
    expect(playerWeapon(s.player).moveSpeedMult).toBeCloseTo(WEAPONS.kavis.moveSpeedMult * 1.05);
  });
});

describe('guns', () => {
  const volley = (s: GameState) =>
    s.bullets
      .filter((b) => b.active && b.owner === 'player')
      .map((b) => (Math.atan2(b.vy, b.vx) * 180) / Math.PI);

  it('spread multi-pellet shots evenly across a cone spreadDeg wide, centred on the target', () => {
    const s = playing(makeGame({ characterId: 'bia' }));
    spawnEnemy(s, 'piacava', s.player.x + 150);
    stepGame(s, input());
    const angles = volley(s).sort((a, b) => a - b);
    expect(angles).toHaveLength(WEAPONS.bia.pellets);
    const [first, last] = [angles[0], angles[angles.length - 1]];
    expect(last - first).toBeCloseTo(WEAPONS.bia.spreadDeg, 3);
    const mid = (first + last) / 2;
    expect(angles[Math.floor(angles.length / 2)]).toBeCloseTo(mid, 3);
  });

  it("put Bia's stars on a short mutant right in front of her", () => {
    const s = playing(makeGame({ characterId: 'bia' }));
    const e = spawnEnemy(s, 'jabutifiltro', s.player.x + 150);
    e.entered = true;
    const hp = e.hp;
    run(s, 1.2);
    expect(e.active ? e.hp : 0).toBeLessThan(hp);
  });

  it('pass through exactly as many mutants as their pierce count', () => {
    const s = playing(makeGame());
    const line = [0, 1, 2].map((i) => spawnEnemy(s, 'motomelo', s.player.x + 120 + i * 40));
    const hp = line.map((e) => e.hp);
    spawnBullet(s, 'player', {
      shot: 'harpoon',
      x: s.player.x + 60,
      y: FLOOR_Y - 14,
      vx: 600,
      radius: 3,
      damage: 1,
      reach: 400,
      pierceLeft: 1,
    });
    for (let i = 0; i < 40; i++) updateBullets(s, 1 / 60);
    expect(line.map((e, i) => e.hp < hp[i])).toEqual([true, true, false]);
  });

  it('ricochet any round with ricochets left on to the next mutant', () => {
    const s = playing(makeGame());
    const [a, b] = [0, 1].map((i) => spawnEnemy(s, 'motomelo', s.player.x + 120 + i * 60));
    const hp = [a.hp, b.hp];
    spawnBullet(s, 'player', {
      shot: 'smg',
      x: s.player.x + 60,
      y: FLOOR_Y - 14,
      vx: 500,
      radius: 3,
      damage: 1,
      reach: 400,
      ricochets: 1,
    });
    for (let i = 0; i < 60; i++) updateBullets(s, 1 / 60);
    expect([a.hp < hp[0], b.hp < hp[1]]).toEqual([true, true]);
  });

  it("burn with the gun's own strength", () => {
    const s = playing(makeGame());
    const e = spawnEnemy(s, 'motomelo', s.player.x + 120);
    e.hp = 500;
    damageEnemy(s, e, 0, { fromX: s.player.x, burn: 1, burnDps: 30 });
    for (let i = 0; i < 30; i++) updateBurn(s, 1 / 60);
    expect(500 - e.hp).toBeCloseTo(15, 0);
  });

  it('stack Biotônico upgrades bottle by bottle', () => {
    const base = WEAPONS.didigo;
    expect(effectiveWeapon('didigo', 0)).toMatchObject({
      pellets: 3,
      range: base.range,
      fireRate: base.fireRate,
    });
    const d3 = effectiveWeapon('didigo', 3);
    expect(d3.pellets).toBe(5);
    expect(d3.range).toBe(base.range + 25);
    expect(d3.fireRate).toBeCloseTo(base.fireRate * 1.2);
    expect(d3.damage).toBe(base.damage);
    expect(effectiveWeapon('marcelo', 3).critEveryN).toBe(4);
    expect(effectiveWeapon('mariana', 3).pierce).toBe(3);
    expect(effectiveWeapon('kavis', 3).range).toBeLessThanOrEqual(480);
    expect(effectiveWeapon('flaviane', 3).pierce).toBe(1);
  });
});

describe('Trophy Room horde', () => {
  it('spawns only the picked mutants, has no boss or cage, and wins after the last lock', () => {
    const s = makeGame({ stageIndex: 3, horde: ['benjasapo', 'cervejego'], rescues: 'kavis' });
    expect(s.stage.horde).toBe(true);
    expect(s.stage.rescues).toBeNull();
    const seen = new Set<string>();
    let cleared = false;
    for (let frame = 0; frame < 60 * 240 && !cleared; frame++) {
      stepGame(s, input({ moveX: 1 }));
      s.player.hp = s.player.maxHp;
      for (const e of s.enemies) {
        if (!e.active) continue;
        seen.add(e.kind);
        e.active = false;
      }
      cleared = drainEvents(s).some((e) => e.type === 'stage_clear');
    }
    expect(cleared).toBe(true);
    expect(s.bossId).toBeNull();
    expect([...seen].sort()).toEqual(['benjasapo', 'cervejego']);
  });
  it('ends on the picked mini-bosses one after another, then wins with no cage or finale', () => {
    const s = makeGame({ stageIndex: 2, horde: [], hordeBosses: ['boi_boteco', 'barata_bueiro'] });
    const bosses: string[] = [];
    let cleared = false;
    for (let frame = 0; frame < 60 * 60 && !cleared; frame++) {
      stepGame(s, input());
      s.player.hp = s.player.maxHp;
      const boss = s.bossSlot >= 0 ? s.enemies[s.bossSlot] : null;
      if (boss?.active && boss.kind !== bosses.at(-1)) bosses.push(boss.kind);
      if (boss?.active && s.phase === 'playing') killEnemy(s, boss);
      const events = drainEvents(s);
      expect(events.some((e) => e.type === 'cage_break' || e.type === 'finale')).toBe(false);
      cleared = events.some((e) => e.type === 'stage_clear');
    }
    expect(bosses).toEqual(['boi_boteco', 'barata_bueiro']);
    expect(cleared).toBe(true);
  });
});

describe('boss moves', () => {
  const bossFight = (id: HordeBossId) => {
    const s = makeGame({ horde: [], hordeBosses: [id] });
    for (
      let i = 0;
      i < 60 * 10 && !(s.bossSlot >= 0 && s.enemies[s.bossSlot].entered && s.phase === 'playing');
      i++
    )
      stepGame(s, input());
    const boss = s.enemies[s.bossSlot];
    expect(boss.kind).toBe(id);
    return { s, boss };
  };
  const force = (s: GameState, boss: Enemy, move: BossMoveId, seconds: number, watch: () => boolean) => {
    boss.state = 'telegraph';
    boss.move = move;
    boss.timer = 0;
    for (let i = 0; i < seconds * 60; i++) {
      s.player.invuln = 1;
      stepGame(s, input());
      if (watch()) return true;
    }
    return false;
  };

  it('Urubu-Churrasqueira swoops down to the floor and leaves a trail of fire rings', () => {
    const { s, boss } = bossFight('urubu_churrasqueira');
    expect(boss.y).toBeLessThan(FLOOR_Y - 30);
    let low = false;
    let rings = 0;
    force(s, boss, 'swoop', 3.4, () => {
      low ||= boss.y >= FLOOR_Y - 1;
      rings = Math.max(rings, s.zones.filter((z) => z.active && z.kind === 'fire_ring').length);
      return false;
    });
    expect(low).toBe(true);
    expect(rings).toBeGreaterThanOrEqual(2);
  });

  it('Kombi-Gambá drops lingering stink clouds', () => {
    const { s, boss } = bossFight('kombi_gamba');
    force(s, boss, 'stink_clouds', 0.1, () => false);
    expect(s.zones.filter((z) => z.active && z.kind === 'stink')).toHaveLength(3);
  });

  it('Barata-Bueiro rises off the floor to spit sludge, then lands', () => {
    const { s, boss } = bossFight('barata_bueiro');
    let peak = FLOOR_Y;
    const spat = force(s, boss, 'sludge', 1.2, () => {
      peak = Math.min(peak, boss.y);
      return s.bullets.some((b) => b.active && b.shot === 'sludge') && boss.state === 'recover';
    });
    expect(spat).toBe(true);
    expect(peak).toBeLessThan(FLOOR_Y - 30);
    expect(boss.y).toBe(FLOOR_Y);
  });

  it('Lampião-Aranha bursts sparks every 150 HP it loses', () => {
    const { s, boss } = bossFight('lampiao_aranha');
    const sparks = () =>
      s.bullets.filter((b) => b.active && b.owner === 'enemy' && b.shot === 'spark').length;
    damageEnemy(s, boss, 40, { fromX: s.player.x });
    expect(sparks()).toBe(0);
    damageEnemy(s, boss, 150, { fromX: s.player.x });
    expect(sparks()).toBe(5);
  });
});

describe('Micadeira', () => {
  it("is the Boiteco's backup and never shows up in a stage's waves", () => {
    expect(
      STAGES.some((stage) => stage.exclusives.includes('micadeira') || stage.core.includes('micadeira')),
    ).toBe(false);
    const s = makeGame({ horde: [], hordeBosses: ['boi_boteco'] });
    const kinds = new Set<string>();
    for (let frame = 0; frame < 60 * 30 && !kinds.has('micadeira'); frame++) {
      stepGame(s, input());
      s.player.hp = s.player.maxHp;
      for (const e of s.enemies) if (e.active && !e.boss) kinds.add(e.kind);
    }
    expect([...kinds]).toEqual(['micadeira']);
  });

  it('stops at mid range and lobs a bottle cap at the player', () => {
    const s = playing(makeGame());
    const e = spawnEnemy(s, 'micadeira', s.player.x + 300);
    e.entered = true;
    e.hp = e.maxHp = 9999; // outlasts the auto-fire
    let cap = false;
    for (let i = 0; i < 60 * 5 && !cap; i++) {
      s.player.invuln = 1;
      stepGame(s, input());
      cap = s.bullets.some((b) => b.active && b.shot === 'bottlecap');
    }
    expect(cap).toBe(true);
    expect(Math.abs(e.x - s.player.x)).toBeGreaterThan(120);
  });

  it('can be a Trophy Room horde all by itself', () => {
    const s = makeGame({ horde: ['micadeira'] });
    const seen = new Set<string>();
    let cleared = false;
    for (let frame = 0; frame < 60 * 240 && !cleared; frame++) {
      stepGame(s, input({ moveX: 1 }));
      s.player.hp = s.player.maxHp;
      for (const e of s.enemies) {
        if (!e.active) continue;
        seen.add(e.kind);
        e.active = false;
      }
      cleared = drainEvents(s).some((e) => e.type === 'stage_clear');
    }
    expect(cleared).toBe(true);
    expect([...seen]).toEqual(['micadeira']);
  });
});

describe('Biotônico bottle', () => {
  it('appears once per run and a full pickup pool never recycles it', () => {
    const s = playing(makeGame({ tonicBottle: true, tonicDue: 2 }));
    s.player.x = 2000;
    s.cameraX = s.player.x - 200;
    stepGame(s, input());
    const bottles = () => s.pickups.filter((item) => item.active && item.kind === 'tonic').length;
    expect(bottles()).toBe(1);
    for (let i = 0; i < s.pickups.length + 3; i++) dropPickup(s, 'health', s.player.x + 400, FLOOR_Y - 12);
    expect(bottles()).toBe(1);
    run(s, 2);
    expect(bottles()).toBe(1);
  });
});

describe('Biotônico drops every two ambushes won', () => {
  /** Walks to the boss through cleared ambushes: which segment each bottle fell in, and the ambush counts. */
  function walkToBoss(config: Parameters<typeof makeGame>[0]) {
    const s = makeGame({ stageIndex: 0, characterId: 'kavis', ...config });
    const drops: number[] = [];
    const dues: number[] = [];
    for (let i = 0; i < 60 * 240 && s.bossSlot < 0; i++) {
      s.player.invuln = 1;
      for (const e of s.enemies) if (e.active && !e.boss) killEnemy(s, e, false, true);
      stepGame(s, input({ moveX: 1 }));
      for (const e of drainEvents(s)) {
        if (e.type === 'tonic_drop') drops.push(s.segIndex);
        if (e.type === 'checkpoint') dues.push(e.due);
      }
    }
    const walks = s.stage.segments.flatMap((seg, i) => (seg.kind === 'push' ? [i] : []));
    return { s, drops, dues, walks };
  }

  it('drops in the walk after the second ambush, never after the last one', () => {
    const { s, drops, dues, walks } = walkToBoss({ tonicBottle: true });
    expect(dues).toEqual([1, 2, 1]);
    expect(drops).toEqual([walks[2]]);
    expect(s.tonicDue).toBe(1);
  });

  it('an ambush carried over from an earlier run brings it forward, and the count waits past the last one', () => {
    const { s, drops, dues, walks } = walkToBoss({ tonicBottle: true, tonicDue: 1 });
    expect(dues).toEqual([2, 1, 2]);
    expect(drops).toEqual([walks[1]]);
    // The third ambush makes it two again, but only the boss is left: the next stage's first walk gets it.
    expect(s.tonicDue).toBe(2);
  });

  it('a stage that offers no bottle (the debut, or one already drunk) still counts the ambushes', () => {
    const { s, drops, dues } = walkToBoss({ tonicBottle: false, tonicDue: 1 });
    expect(drops).toEqual([]);
    expect(dues).toEqual([2, 2, 2]);
    expect(s.tonicDue).toBe(2);
  });

  it('Trophy Room hordes neither count ambushes nor drop bottles', () => {
    const s = makeGame({ horde: ['benjasapo'], tonicBottle: true, tonicDue: 2 });
    expect(s.tonicAllowed).toBe(false);
  });
});

describe('stink clouds', () => {
  it('only hurt after the friend stands in one for over STINK_GRACE; stepping out resets the wait', () => {
    const s = playing(makeGame());
    const p = s.player;
    const z = addZone(s, 'stink', p.x - 20, 40, FLOOR_Y - 40, 40, 0, 10);
    const hp = p.hp;
    const tick = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds * 60); i++) updateZones(s, 1 / 60);
    };
    tick(STINK_GRACE - 0.1);
    expect(p.hp).toBe(hp);
    p.x += 200;
    tick(0.5);
    p.x -= 200;
    tick(STINK_GRACE - 0.1);
    expect(p.hp).toBe(hp);
    tick(0.2);
    expect(p.hp).toBeLessThan(hp);
    expect(z.inside).toBeGreaterThan(STINK_GRACE);
  });
});

describe('boss introduction', () => {
  function reachBoss(): { s: GameState; events: GameEvent[] } {
    const s = makeGame({ stageIndex: 0, characterId: 'kavis' });
    const events: GameEvent[] = [];
    for (let i = 0; i < 60 * 240 && s.bossSlot < 0; i++) {
      s.player.invuln = 1;
      for (const e of s.enemies) if (e.active && !e.boss) killEnemy(s, e, false, true);
      stepGame(s, input({ moveX: 1 }));
      events.push(...drainEvents(s));
    }
    return { s, events };
  }

  it('holds the action while the card introduces the boss, then starts the fight', () => {
    const { s, events } = reachBoss();
    expect(s.phase).toBe('boss_intro');
    expect(events.some((e) => e.type === 'boss_intro')).toBe(true);
    const boss = s.enemies[s.bossSlot];
    const [bx, px] = [boss.x, s.player.x];
    run(s, 2, { moveX: 1 });
    expect([boss.x, s.player.x]).toEqual([bx, px]);
    run(s, 2.1);
    expect(s.phase).toBe('playing');
    expect(drainEvents(s)).toContainEqual({ type: 'boss_fight', bossId: STAGES[0].bossId });
  });

  it('a dash skips the card after a short grace', () => {
    const { s } = reachBoss();
    stepGame(s, input({ dashPressed: true }));
    expect(s.phase).toBe('boss_intro');
    run(s, 1);
    stepGame(s, input({ dashPressed: true }));
    expect(s.phase).toBe('playing');
  });
});

describe('mutant classification', () => {
  it('sorts the mutants by tier, movement, role and traits (expansion spec §2)', () => {
    const row = (k: EnemyKind) => {
      const { tier, movement, role, traits } = ENEMIES[k];
      return [tier, movement, role, traits];
    };
    expect(row('piacava')).toEqual(['swarmer', 'walker', 'melee', []]);
    expect(row('tatubotijao')).toEqual(['elite', 'walker', 'charger', ['armored', 'explosive']]);
    expect(row('jacarecaixa')).toEqual(['elite', 'walker', 'tank', ['steady', 'weakspot']]);
    expect(row('desentupiranha')).toEqual(['standard', 'burrower', 'melee', ['stealth']]);
  });

  it('fliers, perches and hangers count as airborne', () => {
    for (const m of ['flier', 'perched', 'hanger'] as const) expect(isAirborne(m)).toBe(true);
    for (const m of ['walker', 'hopper', 'burrower'] as const) expect(isAirborne(m)).toBe(false);
  });
});

/** Runs `body` with mutant `kind`'s spec temporarily patched. */
function withSpec(kind: EnemyKind, patch: Partial<EnemySpec>, body: () => void) {
  const spec = ENEMIES[kind];
  const saved = { ...spec };
  Object.assign(spec, patch);
  try {
    body();
  } finally {
    Object.assign(spec, saved);
  }
}

describe('wave caps', () => {
  it('a swarmer comes in a full pack, an elite alone', () => {
    const packOf = (kind: EnemyKind) => {
      const s = playing(makeGame());
      const push: Segment = {
        kind: 'push',
        length: 9999,
        every: 99,
        cap: 20,
        pool: [kind],
        groupSize: [4, 4],
        crateAt: null,
      };
      s.stage = { ...s.stage, segments: [push] };
      s.segIndex = 0;
      s.spawnTimer = 0;
      s.player.invuln = 1;
      stepGame(s, input());
      return s.enemies.filter((e) => e.active && e.kind === kind).length;
    };
    expect(packOf('chineloquero')).toBe(4);
    expect(packOf('motomelo')).toBe(2);
    expect(packOf('pneuanta')).toBe(1);
  });

  it('allow one tall and one support mutant alive at a time', () => {
    const s = playing(makeGame());
    withSpec('piacava', { traits: ['tall'] }, () =>
      withSpec('micadeira', { role: 'support' }, () => {
        expect(capped(s, 'piacava')).toBe(false);
        spawnEnemy(s, 'piacava', s.cameraX + 200);
        expect(capped(s, 'piacava')).toBe(true);
        expect(capped(s, 'micadeira')).toBe(false);
        spawnEnemy(s, 'micadeira', s.cameraX + 260);
        expect(capped(s, 'micadeira')).toBe(true);
        expect(capped(s, 'chineloquero')).toBe(false);
      }),
    );
  });

  it('allow one Jabutifiltro alive at a time', () => {
    const s = playing(makeGame());
    expect(capped(s, 'jabutifiltro')).toBe(false);
    const first = spawnEnemy(s, 'jabutifiltro', s.cameraX + 200);
    expect(capped(s, 'jabutifiltro')).toBe(true);
    expect(capped(s, 'motomelo')).toBe(false);
    first.active = false;
    expect(capped(s, 'jabutifiltro')).toBe(false);
  });

  it('hold back a second tall mutant until the first dies, and the lock waits for it', () => {
    const s = playing(makeGame());
    withSpec('piacava', { traits: ['tall'] }, () => {
      const first = spawnEnemy(s, 'piacava', s.cameraX + 200);
      s.spawnQueue.push({ kind: 'piacava', fromLeft: false, delay: 0 });
      s.player.invuln = 1;
      stepGame(s, input());
      expect(s.spawnQueue).toHaveLength(1);
      first.active = false;
      stepGame(s, input());
      expect(s.spawnQueue).toHaveLength(0);
      expect(s.enemies.filter((e) => e.active && e.kind === 'piacava')).toHaveLength(1);
    });
  });
});

describe('tall weak spot', () => {
  it('only the top third of a tall weak-spot mutant counts', () => {
    const s = playing(makeGame());
    withSpec('piacava', { traits: ['tall', 'weakspot'] }, () => {
      const e = spawnEnemy(s, 'piacava', s.cameraX + 200);
      expect(inWeakspot(e, e.y - e.h * 0.9)).toBe(true);
      expect(inWeakspot(e, e.y - e.h * 0.3)).toBe(false);
      expect(inWeakspot(e, undefined)).toBe(false);
    });
    const plain = spawnEnemy(s, 'chineloquero', s.cameraX + 260);
    expect(inWeakspot(plain, plain.y - plain.h * 0.9)).toBe(false);
    expect(hasTrait('chineloquero', 'tall')).toBe(false);
  });
});

describe('tall elite attacks', () => {
  /** Holds the friend `gap` px in front of a sturdy `kind` and counts the hits over `seconds`. */
  const hitsAt = (kind: EnemyKind, gap: number, seconds: number) => {
    const s = playing(makeGame({ horde: [kind] }));
    s.player.hp = s.player.maxHp = 999;
    const e = spawnEnemy(s, kind, s.player.x + gap);
    let hits = 0;
    let longest = 0;
    for (let i = 0; i < seconds * 60; i++) {
      e.hp = e.maxHp;
      s.player.x = e.x - gap;
      stepGame(s, input());
      hits += events(s, 'player_hurt').length;
      for (const z of s.zones) if (z.active) longest = Math.max(longest, z.age - z.warn);
    }
    return { hits, longest };
  };

  it("Stoplight Rhea's red light reaches a friend where it stops walking", () => {
    expect(hitsAt('emasemaforo', 85, 12).hits).toBeGreaterThan(0);
  });

  it("Laddertis's ladder stays in view while stuck, but only the slam hurts", () => {
    const { hits, longest } = hitsAt('louvaescada', 100, 12);
    expect(hits).toBeGreaterThan(0);
    expect(longest).toBeGreaterThan(CHOP_STUCK - 0.05);
    const s = playing(makeGame({ horde: ['louvaescada'] }));
    s.player.hp = s.player.maxHp = 999;
    const z = addZone(s, 'chop', s.player.x - 20, 150, FLOOR_Y - 60, 60, 0, CHOP_STUCK);
    z.age = CHOP_HIT + 0.01;
    updateZones(s, 1 / 60);
    expect(events(s, 'player_hurt')).toHaveLength(0);
  });
});

describe('Tankgator', () => {
  it('shrinks toward TANKGATOR_MIN_SCALE as it is shot', () => {
    const s = playing(makeGame({ horde: ['jacarecaixa'] }));
    const e = spawnEnemy(s, 'jacarecaixa', s.player.x + 200);
    stepGame(s, input());
    const full = ENEMIES.jacarecaixa;
    expect(e.w).toBeCloseTo(full.width);
    e.hp = e.maxHp / 2;
    stepGame(s, input());
    expect(e.w).toBeCloseTo((full.width * (1 + TANKGATOR_MIN_SCALE)) / 2);
    e.hp = 1;
    stepGame(s, input());
    expect(e.h).toBeLessThan(full.height * (TANKGATOR_MIN_SCALE + 0.01));
  });
});
