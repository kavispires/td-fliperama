/**
 * Friend vs. mutant benchmark: every friend, standing still with exactly 3 hearts, fights 100 of each mutant
 * twice: a Swarm (about 10 alive at a time) and Light pressure (3 at a time). Drops stay on, as in the game. Writes
 * docs/benchmark.md for tuning the friends.
 *
 * `--tonic N` starts every friend with N Biotônico bottles (hearts and their own upgrades); the report then goes to
 * docs/benchmark-tonicN.md.
 *
 *   yarn bench:metralhadores [--tonic 0] [--seeds 5] [--out games/metralhadores/docs/benchmark.md]
 */
import { readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { ALL_CHARACTER_IDS, CHARACTERS } from '../src/engine/characters';
import { ELITE_HEART_DROP, TONIC_MAX, VIEW_WIDTH } from '../src/engine/constants';
import { formatHearts, QUARTERS } from '../src/engine/damage';
import { ENEMIES, ENEMY_NAMES, hasTrait } from '../src/engine/enemies';
import { createGame, drainEvents, NO_INPUT, stepGame } from '../src/engine/simulation';
import type { CharacterId, EnemyKind, GameState } from '../src/engine/types';
import { playerWeapon } from '../src/engine/weapons';
import { insideViewX, spawnEnemy } from '../src/engine/world';
import { gunInfo } from '../src/i18n/content';

const TARGET = 100;
const TIMEOUT = 300;
const DT = 1 / 60;
/** Perched, burrowing and hanging mutants pop up inside the arena instead of walking in (as in a campaign lock). */
const stationary = (kind: EnemyKind) => {
  const { movement } = ENEMIES[kind];
  return movement === 'perched' || movement === 'burrower' || movement === 'hanger';
};
/** The game keeps at most one tall and one support mutant alive (spec §2), so the arena does too. */
const capped = (kind: EnemyKind) => hasTrait(kind, 'tall') || ENEMIES[kind].role === 'support';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const SEEDS = Number(arg('seeds') ?? 5);
const TONIC = Math.max(0, Math.min(TONIC_MAX, Number(arg('tonic') ?? 0)));
const OUT = resolve(arg('out') ?? `games/metralhadores/docs/benchmark${TONIC ? `-tonic${TONIC}` : ''}.md`);
/**
 * Mutants nobody survives without dashing (every friend fell to them in the v2.0.12 run): the Overall score
 * leaves them out so they don't bury the differences between the guns.
 */
const DASH_CHECKS: readonly EnemyKind[] = [
  'jacarecaixa',
  'samambacuri',
  'antenagaviao',
  'pneuanta',
  'motomelo',
  'tatubotijao',
  'capiqueijo',
  'fogaoonca',
  'desentupiranha',
];
const MUTANTS = Object.keys(ENEMIES) as EnemyKind[];

type Outcome = 'won' | 'died' | 'timeout';
type Run = {
  outcome: Outcome;
  /** Seconds until the last mutant fell, the friend fell, or the timeout. */
  time: number;
  /** Of the 100 spawned. */
  kills: number;
  /** Everything smashed, including mutants a kill spawned (Queijinhos out of a Capiqueijo). */
  allKills: number;
  /** Quarter hearts of damage taken (hearts picked up can push it past the starting 3). */
  lost: number;
  /** Hearts picked up (an elite's drop that landed under the friend). */
  healed: number;
  hits: number;
  firstHit: number | null;
};

/** Tiny seeded RNG for spawn jitter, so every run is repeatable. */
function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** A one-lock arena: the camera is fixed, the engine spawns nothing, the friend stands in the middle. */
function arena(characterId: CharacterId, kind: EnemyKind, seed: number): GameState {
  const s = createGame({
    characterId,
    stageIndex: 0,
    seed,
    horde: [kind],
    rescues: null,
    tonicLevel: TONIC,
  });
  // One empty wave: the engine only ends the lock (and wins) once it's spent and nobody is left standing.
  s.stage = { ...s.stage, segments: [{ kind: 'lock', tag: 1, waves: [[]], crate: false }] };
  s.segIndex = 0;
  s.locked = true;
  s.waveIndex = 0;
  s.waveTimer = Number.POSITIVE_INFINITY;
  s.phase = 'playing';
  s.phaseTimer = 0;
  s.cameraX = 0;
  s.player.x = VIEW_WIDTH / 2;
  for (const e of s.enemies) e.active = false;
  for (const c of s.crates) c.active = false;
  drainEvents(s);
  return s;
}

function alive(s: GameState): number {
  let n = 0;
  for (const e of s.enemies) if (e.active && !e.boss) n++;
  return n;
}

function fight(characterId: CharacterId, kind: EnemyKind, seed: number, pressure: number): Run {
  const s = arena(characterId, kind, seed);
  const random = rng(seed * 7919 + 17);
  let spawned = 0;
  let side = random() < 0.5;
  let kills = 0;
  let allKills = 0;
  let firstHit: number | null = null;
  let healed = 0;
  while (s.time < TIMEOUT) {
    const limit = capped(kind) ? 1 : pressure;
    for (let n = alive(s); n < limit && spawned < TARGET; n++) {
      // Tall mutants skip their leap-in: they start landed at their nearest landing offset.
      const landing = ENEMIES[kind].landingOffset;
      const x = landing
        ? Math.max(
            s.cameraX + 48,
            Math.min(s.cameraX + VIEW_WIDTH - 48, s.player.x + (side ? -1 : 1) * landing[0]),
          )
        : stationary(kind)
          ? insideViewX(s, 70)
          : side
            ? s.cameraX - 20 - random() * 60
            : s.cameraX + VIEW_WIDTH + 20 + random() * 60;
      const e = spawnEnemy(s, kind, x);
      e.facing = kind === 'cervejego' ? (side ? 1 : -1) : e.x < s.player.x ? 1 : -1;
      if (landing) e.entered = true;
      side = !side;
      spawned += 1;
    }
    stepGame(s, NO_INPUT, DT);
    for (const c of s.crates) c.active = false;
    for (const ev of drainEvents(s)) {
      if (ev.type === 'pickup' && ev.kind === 'health') healed += 1;
      if (ev.type !== 'kill') continue;
      allKills += 1;
      if (ev.kind === kind) kills += 1;
    }
    if (firstHit === null && s.hitsTaken > 0) firstHit = s.time;
    const base = {
      kills,
      allKills,
      lost: s.damageTaken,
      healed,
      hits: s.hitsTaken,
      firstHit,
      time: s.time,
    };
    if (s.player.hp <= 0 || s.phase === 'down' || s.phase === 'lost') return { outcome: 'died', ...base };
    if (s.phase === 'won' || (spawned >= TARGET && alive(s) === 0)) {
      if (kills < TARGET) throw new Error(`${characterId} vs ${kind}: won with only ${kills} kills`);
      return { outcome: 'won', ...base };
    }
  }
  return {
    outcome: 'timeout',
    kills,
    allKills,
    lost: s.damageTaken,
    healed,
    hits: s.hitsTaken,
    firstHit,
    time: TIMEOUT,
  };
}

// --- Run ----------------------------------------------------------------------------------------------

type Scenario = { id: 'swarm' | 'light'; title: string; alive: number };
const SCENARIOS: Scenario[] = [
  { id: 'swarm', title: 'Swarm', alive: 10 },
  { id: 'light', title: 'Light pressure', alive: 3 },
];
const START_HP = arena(ALL_CHARACTER_IDS[0], 'piacava', 1).player.maxHp;
const key = (sc: Scenario, c: CharacterId, k: EnemyKind) => `${sc.id}:${c}:${k}`;
const results = new Map<string, Run[]>();
const started = Date.now();
for (const sc of SCENARIOS) {
  for (const c of ALL_CHARACTER_IDS) {
    for (const k of MUTANTS)
      results.set(
        key(sc, c, k),
        Array.from({ length: SEEDS }, (_, i) => fight(c, k, 1000 + i * 101, sc.alive)),
      );
    console.log(
      `${sc.title.padEnd(15)} ${CHARACTERS[c].name.padEnd(12)} ${((Date.now() - started) / 1000).toFixed(1)}s`,
    );
  }
}

// --- Aggregate ----------------------------------------------------------------------------------------

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : Number.NaN);
type Cell = {
  winRate: number;
  /** Mean clear time of the won runs (NaN if none). */
  clear: number;
  /** Mean time each run lasted (won, fell or timed out). */
  lasted: number;
  /** Mean quarter hearts of damage taken over all runs (healing can push it past 3 hearts). */
  lost: number;
  /** Mean hearts picked up per run. */
  healed: number;
  /** Mean share of the 100 smashed. */
  killShare: number;
  killsPerSec: number;
  died: number;
  timeouts: number;
  /** Mean time of the fall over the runs that fell. */
  deathAt: number;
  firstHit: number;
};
const cell = (runs: Run[]): Cell => {
  const won = runs.filter((r) => r.outcome === 'won');
  const dead = runs.filter((r) => r.outcome === 'died');
  return {
    winRate: won.length / runs.length,
    clear: mean(won.map((r) => r.time)),
    lasted: mean(runs.map((r) => r.time)),
    lost: mean(runs.map((r) => r.lost)),
    healed: mean(runs.map((r) => r.healed)),
    killShare: mean(runs.map((r) => r.kills / TARGET)),
    killsPerSec: mean(runs.map((r) => r.allKills / Math.max(r.time, DT))),
    died: dead.length,
    timeouts: runs.filter((r) => r.outcome === 'timeout').length,
    deathAt: mean(dead.map((r) => r.time)),
    firstHit: mean(runs.map((r) => r.firstHit).filter((t): t is number => t !== null)),
  };
};
const cells = new Map([...results].map(([k, runs]) => [k, cell(runs)]));
const at = (sc: Scenario, c: CharacterId, k: EnemyKind) => cells.get(key(sc, c, k)) as Cell;
const [SWARM, LIGHT] = SCENARIOS;

/** How long an average friend takes to clear each mutant (won runs only). */
const par = (sc: Scenario, k: EnemyKind) =>
  mean(ALL_CHARACTER_IDS.map((c) => at(sc, c, k).clear).filter(Number.isFinite));

type FriendRow = {
  id: CharacterId;
  winRate: number;
  killShare: number;
  lasted: number;
  /** 100 = an average friend's pace; higher clears faster (won matchups only). */
  pace: number;
  lost: number;
  healed: number;
  killsPerSec: number;
  /** Mutants this friend fell to at least once. */
  deaths: EnemyKind[];
  timeouts: EnemyKind[];
};
const friendRows = (sc: Scenario): FriendRow[] =>
  ALL_CHARACTER_IDS.map((id) => {
    const row = MUTANTS.map((k) => at(sc, id, k));
    const paces = MUTANTS.flatMap((k) => {
      const t = at(sc, id, k).clear;
      const p = par(sc, k);
      return Number.isFinite(t) && Number.isFinite(p) ? [(p / t) * 100] : [];
    });
    return {
      id,
      winRate: mean(row.map((r) => r.winRate)),
      killShare: mean(row.map((r) => r.killShare)),
      lasted: mean(row.map((r) => r.lasted)),
      pace: mean(paces),
      lost: mean(row.map((r) => r.lost)),
      healed: mean(row.map((r) => r.healed)),
      killsPerSec: mean(row.map((r) => r.killsPerSec)),
      deaths: MUTANTS.filter((k) => at(sc, id, k).died > 0),
      timeouts: MUTANTS.filter((k) => at(sc, id, k).timeouts > 0),
    };
  }).sort((a, b) => b.winRate - a.winRate || b.killShare - a.killShare || b.pace - a.pace);

// --- Report -------------------------------------------------------------------------------------------

const name = (c: CharacterId) => CHARACTERS[c].name;
const foe = (k: EnemyKind) => ENEMY_NAMES[k];
const sec = (t: number) => (Number.isFinite(t) ? `${t.toFixed(0)}s` : '—');
const hearts = (q: number) => (Number.isFinite(q) ? `${formatHearts(Math.round(q))} ♥` : '—');
const pct = (x: number) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : '—');
const table = (head: string[], rows: string[][]) =>
  [
    `| ${head.join(' | ')} |`,
    `|${head.map(() => '---').join('|')}|`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n');
const version = JSON.parse(readFileSync(resolve('package.json'), 'utf8')).version as string;
const runsOf = (x: number) => `${Math.round(x * SEEDS)}/${SEEDS}`;

const weaponTable = table(
  ['Friend', 'Gun', 'Damage / trigger', 'Triggers / s', 'Range', 'Move'],
  ALL_CHARACTER_IDS.map((id) => {
    const w = playerWeapon({ characterId: id, tonic: TONIC });
    return [
      name(id),
      gunInfo('en', id).name,
      String(+(w.damage * w.pellets * (w.burstCount ?? 1)).toFixed(1)),
      String(+w.fireRate.toFixed(2)),
      String(Math.round(w.range)),
      `×${w.moveSpeedMult}`,
    ];
  }),
);

const swarmFriends = friendRows(SWARM);
const lightFriends = friendRows(LIGHT);
const swarmFriendTable = table(
  ['#', 'Friend', 'Survived', 'Smashed', 'Lasted', '♥ picked up', 'Kills/s'],
  swarmFriends.map((r, i) => [
    String(i + 1),
    name(r.id),
    pct(r.winRate),
    pct(r.killShare),
    sec(r.lasted),
    r.healed.toFixed(2),
    r.killsPerSec.toFixed(2),
  ]),
);
const lightFriendTable = table(
  [
    '#',
    'Friend',
    'Survived',
    'Smashed',
    'Pace',
    'Avg ♥ lost',
    '♥ picked up',
    'Kills/s',
    'Fell to',
    'Stalemates',
  ],
  lightFriends.map((r, i) => [
    String(i + 1),
    name(r.id),
    pct(r.winRate),
    pct(r.killShare),
    Number.isFinite(r.pace) ? String(Math.round(r.pace)) : '—',
    hearts(r.lost),
    r.healed.toFixed(2),
    r.killsPerSec.toFixed(2),
    r.deaths.map(foe).join(', ') || '—',
    r.timeouts.map(foe).join(', ') || '—',
  ]),
);

const mutantRows = MUTANTS.map((k) => {
  const swarm = ALL_CHARACTER_IDS.map((c) => at(SWARM, c, k));
  const light = ALL_CHARACTER_IDS.map((c) => at(LIGHT, c, k));
  return {
    k,
    swarmWin: mean(swarm.map((r) => r.winRate)),
    swarmShare: mean(swarm.map((r) => r.killShare)),
    lightWin: mean(light.map((r) => r.winRate)),
    lightPar: par(LIGHT, k),
    lightLost: mean(light.map((r) => r.lost)),
    firstHit: mean(light.map((r) => r.firstHit).filter(Number.isFinite)),
    stalemates: ALL_CHARACTER_IDS.filter((c) => at(LIGHT, c, k).timeouts > 0),
  };
}).sort((a, b) => a.lightWin - b.lightWin || a.swarmShare - b.swarmShare);
const mutantTable = table(
  [
    'Mutant',
    'Hits for',
    'Swarm: survived',
    'Swarm: smashed',
    'Light: survived',
    'Light: avg clear',
    'Light: ♥ lost',
    'First hit',
    'Stalemates',
  ],
  mutantRows.map((m) => [
    foe(m.k),
    hearts(ENEMIES[m.k].attack),
    pct(m.swarmWin),
    pct(m.swarmShare),
    pct(m.lightWin),
    sec(m.lightPar),
    hearts(m.lightLost),
    sec(m.firstHit),
    m.stalemates.map(name).join(', ') || '—',
  ]),
);

/** Averages over the regular mutants (no summons) sharing a role or a movement. */
const REGULAR_ROWS = mutantRows.filter((m) => ENEMIES[m.k].pool !== 'summon');
const rollup = <T extends string>(label: string, group: (k: EnemyKind) => T) => {
  const groups = [...new Set(REGULAR_ROWS.map((m) => group(m.k)))];
  const rows = groups.map((g) => {
    const members = REGULAR_ROWS.filter((m) => group(m.k) === g);
    return {
      g,
      members,
      swarmShare: mean(members.map((m) => m.swarmShare)),
      lightWin: mean(members.map((m) => m.lightWin)),
      lightPar: mean(members.map((m) => m.lightPar).filter(Number.isFinite)),
      lightLost: mean(members.map((m) => m.lightLost)),
      firstHit: mean(members.map((m) => m.firstHit).filter(Number.isFinite)),
    };
  });
  rows.sort((a, b) => a.lightWin - b.lightWin || a.swarmShare - b.swarmShare);
  return table(
    [label, 'Mutants', 'Swarm: smashed', 'Light: survived', 'Light: avg clear', 'Light: ♥ lost', 'First hit'],
    rows.map((r) => [
      r.g,
      r.members.map((m) => foe(m.k)).join(', '),
      pct(r.swarmShare),
      pct(r.lightWin),
      sec(r.lightPar),
      hearts(r.lightLost),
      sec(r.firstHit),
    ]),
  );
};
const roleTable = rollup('Role', (k) => ENEMIES[k].role);
const movementTable = rollup('Movement', (k) => ENEMIES[k].movement);
const tierTable = rollup('Tier', (k) => ENEMIES[k].tier);

/** A matrix of mutants (rows) by friends (columns, in `order`). */
const matrix = (sc: Scenario, order: FriendRow[], show: (c: Cell) => string) =>
  table(
    ['Mutant', ...order.map((r) => name(r.id))],
    MUTANTS.map((k) => [foe(k), ...order.map((r) => show(at(sc, r.id, k)))]),
  );
const outcome = (c: Cell) => {
  if (c.winRate === 1) return `✓ ${sec(c.clear)}`;
  const parts = [];
  if (c.winRate > 0) parts.push(`✓${runsOf(c.winRate)} ${sec(c.clear)}`);
  if (c.died) parts.push(`☠ ${pct(c.killShare)} @${sec(c.deathAt)}`);
  if (c.timeouts) parts.push(`⏱ ${pct(c.killShare)}`);
  return parts.join(' · ');
};

/** Friends 25%+ off the average on a headline number, to look at first when tuning. */
const flags = (() => {
  const lines: string[] = [];
  const check = (rows: FriendRow[], label: string, value: (r: FriendRow) => number) => {
    const avg = mean(rows.map(value).filter(Number.isFinite));
    for (const r of rows) {
      const v = value(r);
      if (!Number.isFinite(v) || !avg) continue;
      const ratio = v / avg;
      if (ratio >= 1.25) lines.push(`- **${name(r.id)}** strong: ${label} ×${ratio.toFixed(2)} the average`);
      if (ratio <= 0.75) lines.push(`- **${name(r.id)}** weak: ${label} ×${ratio.toFixed(2)} the average`);
    }
  };
  check(swarmFriends, `${SWARM.title} smashed`, (r) => r.killShare);
  check(lightFriends, `${LIGHT.title} smashed`, (r) => r.killShare);
  check(lightFriends, `${LIGHT.title} pace`, (r) => r.pace);
  check(lightFriends, `${LIGHT.title} kills/s`, (r) => r.killsPerSec);
  return lines.sort().join('\n') || 'Every friend is within 25% of the average.';
})();

const matchups = ALL_CHARACTER_IDS.flatMap((c) => MUTANTS.map((k) => ({ c, k, cell: at(LIGHT, c, k) })));
const deadliest = matchups
  .filter((m) => m.cell.died > 0)
  .sort((a, b) => b.cell.died - a.cell.died || a.cell.killShare - b.cell.killShare)
  .slice(0, 15);
const vsPar = matchups
  .filter((m) => Number.isFinite(m.cell.clear))
  .map((m) => ({ ...m, ratio: m.cell.clear / par(LIGHT, m.k) }));
const slowest = [...vsPar].sort((a, b) => b.ratio - a.ratio).slice(0, 10);
const fastest = [...vsPar].sort((a, b) => a.ratio - b.ratio).slice(0, 10);
const matchupTable = (rows: typeof vsPar) =>
  table(
    ['Friend', 'Mutant', 'Clear', 'vs. avg'],
    rows.map((m) => [name(m.c), foe(m.k), sec(m.cell.clear), `×${m.ratio.toFixed(2)}`]),
  );

// --- Overall (without the dash-check mutants) ---------------------------------------------------------

const FAIR = MUTANTS.filter((k) => !DASH_CHECKS.includes(k));
const fairMean = (sc: Scenario, c: CharacterId, value: (cell: Cell) => number) =>
  mean(FAIR.map((k) => value(at(sc, c, k))));
const overallRows = (() => {
  const raw = ALL_CHARACTER_IDS.map((id) => ({
    id,
    swarm: fairMean(SWARM, id, (c) => c.killShare),
    light: fairMean(LIGHT, id, (c) => c.killShare),
    kps: fairMean(LIGHT, id, (c) => c.killsPerSec),
  }));
  const avg = {
    swarm: mean(raw.map((r) => r.swarm)),
    light: mean(raw.map((r) => r.light)),
    kps: mean(raw.map((r) => r.kps)),
  };
  return raw
    .map((r) => ({ ...r, score: mean([r.swarm / avg.swarm, r.light / avg.light, r.kps / avg.kps]) }))
    .sort((a, b) => b.score - a.score);
})();
/** Target band for the Overall score (docs/balance_plan.md): wider with no bottles, tight at three. */
const BAND: [number, number] = TONIC === TONIC_MAX ? [0.85, 1.15] : [0.8, 1.3];
const inBand = (x: number) => x >= BAND[0] && x <= BAND[1];
const overallTable = table(
  [
    '#',
    'Friend',
    'Overall',
    'Swarm: smashed',
    'Light: smashed',
    'Light: kills/s',
    `Band ${BAND[0]}–${BAND[1]}`,
  ],
  overallRows.map((r, i) => [
    String(i + 1),
    name(r.id),
    `×${r.score.toFixed(2)}`,
    pct(r.swarm),
    pct(r.light),
    r.kps.toFixed(2),
    inBand(r.score) ? '✓' : r.score > BAND[1] ? 'strong' : 'weak',
  ]),
);
const overallIntro = `Each friend against the ${FAIR.length} mutants a friend can survive standing still (leaving out
${DASH_CHECKS.map(foe).join(', ')}, which beat everyone who can't dash). **Overall** averages Swarm smashed,
Light smashed and Light kills/s, each against the field average (×1.00 = average). Target band:
${BAND[0]}–${BAND[1]}; ${overallRows.filter((r) => inBand(r.score)).length} of ${overallRows.length} friends are in it.`;

const md = `# Metralhadores benchmark

Generated by \`yarn bench:metralhadores\` (v${version}, ${new Date().toISOString().slice(0, 10)}): every friend
fights ${TARGET} of each mutant, ${SEEDS} runs per matchup (different seeds), averaged.

**Setup:** a fixed arena (camera locked) with the friend in the middle, exactly ${START_HP / QUARTERS} hearts
and ${TONIC ? `${TONIC} Biotônico bottle${TONIC > 1 ? 's' : ''} (their own upgrades)` : 'no Biotônico'}, **standing still**: no moving, dashing or bombs; the gun auto-aims and fires as in the
game. Mutants keep coming until all ${TARGET} have spawned: walkers and fliers from alternating sides, while
perched, burrowing and hanging mutants pop up inside the arena. Tall and support mutants come one at a time,
as the game caps them. Drops stay on as in the game (an
elite drops a heart ${Math.round(ELITE_HEART_DROP * 100)}% of the time), but a friend who stands still only
gets the ones that land under them; no crates spawn here. A run ends when all ${TARGET} (plus anything they spawn, like Queijinhos) are
smashed, the friend falls, or after ${TIMEOUT}s (a **stalemate**).

Two pressures:

- **${SWARM.title}:** about ${SWARM.alive} alive at a time (as asked). A friend who can't move rarely survives
  this, so the useful numbers are how much they smash and how long they last.
- **${LIGHT.title}:** ${LIGHT.alive} at a time. Most friends survive most of it, so clear times compare guns.

Standing still is a worst case: in play, dashing and stepping out of attacks matter a lot. Read this as
"how much the gun alone carries a friend", not as overall difficulty.

## Overall

${overallIntro}

${overallTable}

## Balance flags

Friends at least 25% above or below the average on a headline number (strong ones may want a nerf, weak
ones a buff; check the matchups below for why).

${flags}

## Friends

### ${SWARM.title} (${SWARM.alive} alive)

- **Survived:** share of the ${MUTANTS.length * SEEDS} runs that smashed all ${TARGET}.
- **Smashed:** average share of the ${TARGET} smashed before the end.
- **Lasted:** average seconds per run (until the fall, the clear or the cap).
- **♥ picked up:** hearts collected per run.
- **Kills/s:** everything smashed per second.

${swarmFriendTable}

### ${LIGHT.title} (${LIGHT.alive} alive)

- **Pace:** clear speed against an average friend on the same mutant (100 = average, 150 = clears in 2/3
  of the time); won runs only.
- **Avg ♥ lost:** damage taken per run; hearts picked up can push it past ${START_HP / QUARTERS} ♥.
- **♥ picked up:** hearts collected per run.
- **Fell to / Stalemates:** mutants that beat the friend, or that the friend couldn't finish in ${TIMEOUT}s,
  at least once.

${lightFriendTable}

### Guns (${TONIC ? `${TONIC} Biotônico` : 'no Biotônico'})

${weaponTable}

## Mutants (hardest first)

- **Hits for:** the mutant's attack.
- **Survived / smashed:** averages over every friend.
- **Light: avg clear:** average time to clear all ${TARGET}, won runs only.
- **First hit:** how long before the friend first takes damage (${LIGHT.title}).
- **Stalemates:** friends who couldn't finish them in ${TIMEOUT}s (${LIGHT.title}).

${mutantTable}

### By role, movement and tier

The mutant columns above averaged over each group (summons left out), hardest first. A group much harder
than its peers points at the mutants to tune.

${roleTable}

${movementTable}

${tierTable}

## Matchups: ${LIGHT.title}

\`✓ 42s\`: always cleared, average time. \`✓3/5 48s\`: cleared in some runs. \`☠ 40% @35s\`: fell, average
share smashed and time of the fall. \`⏱ 60%\`: stalemate at ${TIMEOUT}s. Friends ordered as in their ranking.

${matrix(LIGHT, lightFriends, outcome)}

### Hearts lost (${LIGHT.title})

Average damage taken per run, in hearts (${START_HP / QUARTERS} or more usually means a fall; picked-up hearts
can push it higher).

${matrix(LIGHT, lightFriends, (c) => formatHearts(Math.round(c.lost)))}

## Matchups: ${SWARM.title}

Same legend.

${matrix(SWARM, swarmFriends, outcome)}

## Notable matchups (${LIGHT.title})

### Deadliest

${
  deadliest.length
    ? table(
        ['Friend', 'Mutant', 'Falls', 'Smashed', 'Fell at'],
        deadliest.map((m) => [
          name(m.c),
          foe(m.k),
          `${m.cell.died}/${SEEDS}`,
          pct(m.cell.killShare),
          sec(m.cell.deathAt),
        ]),
      )
    : 'Nobody fell.'
}

### Slowest clears (vs. that mutant's average)

${matchupTable(slowest)}

### Fastest clears (vs. that mutant's average)

${matchupTable(fastest)}
`;

await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, md);
console.log(`Wrote ${OUT} in ${((Date.now() - started) / 1000).toFixed(1)}s`);
console.log(`Overall (band ${BAND[0]}–${BAND[1]}):`);
for (const r of overallRows)
  console.log(
    `  ${name(r.id).padEnd(12)} ×${r.score.toFixed(2)} ${inBand(r.score) ? '' : r.score > BAND[1] ? 'STRONG' : 'WEAK'}`,
  );
