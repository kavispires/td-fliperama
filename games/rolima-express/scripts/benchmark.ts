/**
 * Rolimã Express rider benchmark: every campaign ride × every rider, played by the Demo autopilot at three skill
 * tiers, to find the best driver for each ride.
 *
 * - The rider fills both seats, so a bail-out keeps the same perks up front.
 * - Pro: the plain autopilot (perfect timing).
 * - Skilled / Casual: each press lands a random 0–5 / 0–10 frames late (re-rolled in quiet moments), so retries
 *   vary like a human's. After `MAX_DEATHS` deaths or `MAX_RIDE_SEC` of ride time the run is a DNF.
 * - Run score: 100 clear + 25 × stamps − 10 × deaths − 3 × hits − 0.5 × seconds (a DNF scores −100 at most,
 *   so it always ranks below a clear). Riders are ranked per ride by their mean score over every run.
 *
 * Writes `docs/benchmark.md` (and the raw runs to the git-ignored `docs/benchmark-results.json`). Run with `yarn bench:rolima-express`;
 * `--seeds N` sets runs per tier (default 8), `--rides a,b` and `--riders x,y` narrow the grid, and `--report`
 * rebuilds the report from the saved runs without playing them again.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAutopilot } from '../src/engine/autopilot';
import { RIDERS, roleOf, SECRET_RIDER } from '../src/engine/characters';
import { LEVELS } from '../src/engine/levels';
import { random, randomInt, seedFrom } from '../src/engine/prng';
import { createGame, drainEvents, stepGame } from '../src/engine/simulation';
import type { InputFrame, LevelId, RideResult, RiderId } from '../src/engine/types';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(HERE, '../docs');

const TIERS = [
  { id: 'pro', label: 'Pro', jitter: 0 },
  { id: 'skilled', label: 'Skilled', jitter: 5 },
  { id: 'casual', label: 'Casual', jitter: 10 },
] as const;
type TierId = (typeof TIERS)[number]['id'];

const MAX_DEATHS = 30;
const MAX_RIDE_SEC = 600;
/** Score gaps under this are a toss-up even when the runs barely vary (about 2 s of ride time). */
const TIE_FLOOR = 1;
const IDLE: InputFrame = { jump: false, drop: false, lean: 0, swap: false };

type Job = { levelId: LevelId; rider: RiderId; tier: TierId; seed: number };
type Run = Job & {
  cleared: boolean;
  dnf: boolean;
  timeSec: number;
  coins: number;
  letters: number;
  golden: boolean;
  rank: number | null;
  stamps: number;
  deaths: number;
  hits: number;
  score: number;
};

/** The autopilot, with each press landing 0–`jitter` frames late. */
function humanPilot(
  jitter: number,
  seed: number,
): (state: Parameters<ReturnType<typeof createAutopilot>>[0]) => InputFrame {
  const pilot = createAutopilot();
  if (jitter === 0) return pilot;
  const rng = { rngState: seedFrom(`jitter-${seed}`) };
  const history: InputFrame[] = [];
  let lag = randomInt(rng, jitter + 1);
  const busy = (f: InputFrame | undefined) => !!f && (f.jump || f.drop);
  return (state) => {
    history.push(pilot(state));
    const n = history.length;
    // Re-roll the lag only while nothing is pressed in the window, so a press is never cut or doubled.
    let quiet = true;
    for (let i = Math.max(0, n - 1 - jitter); i < n && quiet; i++) quiet = !busy(history[i]);
    if (quiet && random(rng) < 0.1) lag = randomInt(rng, jitter + 1);
    if (history.length > 64) history.shift();
    return history[history.length - 1 - lag] ?? IDLE;
  };
}

function runJob(job: Job): Run {
  const jitter = TIERS.find((t) => t.id === job.tier)?.jitter ?? 0;
  const state = createGame({
    mode: 'ride',
    levelId: job.levelId,
    pair: [job.rider, job.rider],
    seed: `bench-${job.seed}`,
    rosterMode: 'extended',
    trackStats: false,
  });
  const pilot = humanPilot(jitter, job.seed * 7919 + job.levelId.length);
  let hits = 0;
  let deaths = 0;
  let rideFrames = 0;
  while (!state.result && deaths < MAX_DEATHS && rideFrames < MAX_RIDE_SEC * 60) {
    stepGame(state, pilot(state));
    if (state.phase === 'ride') rideFrames++;
    for (const e of drainEvents(state)) {
      if (e.type === 'hit') hits++;
      else if (e.type === 'fail') deaths++;
    }
  }
  const r = state.result as RideResult | null;
  if (!r) {
    const progress = Math.max(
      0,
      Math.min(
        1,
        (state.car.x - state.track.startX) / ((state.track.finishX ?? state.car.x) - state.track.startX || 1),
      ),
    );
    return {
      ...job,
      cleared: false,
      dnf: true,
      timeSec: rideFrames / 60,
      coins: 0,
      letters: 0,
      golden: false,
      rank: null,
      stamps: 0,
      deaths,
      hits,
      score: -200 + 100 * progress - 3 * hits,
    };
  }
  const stamps = Object.values(r.stamps).filter(Boolean).length;
  const score = (r.cleared ? 100 : 0) + 25 * stamps - 10 * r.deaths - 3 * hits - 0.5 * r.timeSec;
  return {
    ...job,
    cleared: r.cleared,
    dnf: false,
    timeSec: r.timeSec,
    coins: r.coins,
    letters: r.letters.length,
    golden: r.golden,
    rank: r.rank,
    stamps,
    deaths: r.deaths,
    hits,
    score,
  };
}

// ---- worker mode: run the jobs given on stdin, print one JSON line per run ----

async function worker() {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  for (const job of JSON.parse(input) as Job[]) process.stdout.write(`${JSON.stringify(runJob(job))}\n`);
}

// ---- main mode ----

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function runWorkers(jobs: Job[]): Promise<Run[]> {
  const count = Math.max(1, Math.min(cpus().length - 1, jobs.length));
  // Deal jobs round-robin so every worker gets a mix of rides and tiers.
  const buckets: Job[][] = Array.from({ length: count }, (_, b) => jobs.filter((_, i) => i % count === b));
  const runs: Run[] = [];
  let done = 0;
  return Promise.all(
    buckets.map(
      (bucket) =>
        new Promise<void>((resolveBucket, reject) => {
          const child = spawn(
            process.execPath,
            [...process.execArgv, fileURLToPath(import.meta.url), '--worker'],
            {
              stdio: ['pipe', 'pipe', 'inherit'],
            },
          );
          let buffer = '';
          child.stdout.on('data', (data: Buffer) => {
            buffer += data.toString();
            let nl = buffer.indexOf('\n');
            while (nl >= 0) {
              runs.push(JSON.parse(buffer.slice(0, nl)) as Run);
              buffer = buffer.slice(nl + 1);
              nl = buffer.indexOf('\n');
              done++;
              if (done % 50 === 0 || done === jobs.length)
                process.stderr.write(`\r${done}/${jobs.length} runs`);
            }
          });
          child.on('error', reject);
          child.on('exit', (code) =>
            code === 0 ? resolveBucket() : reject(new Error(`worker exited ${code}`)),
          );
          child.stdin.end(JSON.stringify(bucket));
        }),
    ),
  ).then(() => {
    process.stderr.write('\n');
    return runs;
  });
}

type Summary = {
  rider: RiderId;
  runs: number;
  score: number;
  /** Standard error of the mean score. */
  se: number;
  clearRate: number;
  stamps: number;
  deaths: number;
  hits: number;
  timeSec: number | null;
  coins: number;
  goldenRate: number;
  byTier: Record<TierId, number>;
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function summarize(rider: RiderId, runs: Run[]): Summary {
  const scores = runs.map((r) => r.score);
  const m = mean(scores);
  const variance = mean(scores.map((s) => (s - m) ** 2));
  const cleared = runs.filter((r) => r.cleared);
  const byTier = Object.fromEntries(
    TIERS.map((t) => [t.id, mean(runs.filter((r) => r.tier === t.id).map((r) => r.score))]),
  ) as Record<TierId, number>;
  return {
    rider,
    runs: runs.length,
    // Every tier weighs the same, however many runs it has.
    score: mean(Object.values(byTier)),
    se: Math.sqrt(variance / Math.max(1, runs.length)),
    clearRate: cleared.length / runs.length,
    stamps: mean(runs.map((r) => r.stamps)),
    deaths: mean(runs.map((r) => r.deaths)),
    hits: mean(runs.map((r) => r.hits)),
    timeSec: cleared.length ? mean(cleared.map((r) => r.timeSec)) : null,
    coins: mean(runs.map((r) => r.coins)),
    goldenRate: mean(runs.map((r) => (r.golden ? 1 : 0))),
    byTier,
  };
}

const name = (id: RiderId) => RIDERS[id].name;
const role = (id: RiderId) => roleOf(id).replace(/^./, (c) => c.toUpperCase());
const fmt = (n: number, d = 1) => n.toFixed(d);
const pct = (n: number) => `${Math.round(n * 100)}%`;

type Pick = { tied: Summary[]; tossUp: boolean; second?: Summary; margin: number };

/** Leader of `rows` (sorted best first); a toss-up shares the win with everyone within noise of the leader. */
function pickBest(rows: Summary[]): Pick | null {
  const [top, second] = rows;
  if (!top) return null;
  const margin = second ? top.score - second.score : 0;
  const tossUp = !!second && margin < Math.max(top.se, second.se, TIE_FLOOR);
  const tied = tossUp ? rows.filter((s) => top.score - s.score < Math.max(top.se, s.se, TIE_FLOOR)) : [top];
  return { tied, tossUp, second, margin };
}

const label = (id: RiderId) => (id === SECRET_RIDER ? `★ ${name(id)}` : name(id));
const pickText = (p: Pick) =>
  p.tossUp
    ? `Toss-up: ${p.tied.map((s) => label(s.rider)).join(', ')}`
    : `**${label(p.tied[0].rider)}** (${role(p.tied[0].rider)})`;

function report(runs: Run[], levels: LevelId[], riders: RiderId[], seeds: number): string {
  const hasSecret = riders.includes(SECRET_RIDER);
  const lines: string[] = [];
  const wins = new Map<RiderId, number>();
  const roleWins = new Map<string, number>();
  const overall = new Map<RiderId, number[]>();
  const best: string[] = [];
  const detail: string[] = [];

  for (const levelId of levels) {
    const level = LEVELS.find((l) => l.id === levelId);
    if (!level) continue;
    const rows = riders
      .map((rider) =>
        summarize(
          rider,
          runs.filter((r) => r.levelId === levelId && r.rider === rider),
        ),
      )
      .filter((s) => s.runs > 0)
      .sort((a, b) => b.score - a.score);
    for (const s of rows) overall.set(s.rider, [...(overall.get(s.rider) ?? []), s.score]);
    const pick = pickBest(rows);
    if (!pick) continue;
    for (const s of pick.tied) {
      wins.set(s.rider, (wins.get(s.rider) ?? 0) + 1 / pick.tied.length);
      roleWins.set(role(s.rider), (roleWins.get(role(s.rider)) ?? 0) + 1 / pick.tied.length);
    }
    // Kafla unlocks last, so also name the best of the friends a player can pick before her.
    const withoutSecret = pick.tied.some((s) => s.rider === SECRET_RIDER)
      ? pickBest(rows.filter((s) => s.rider !== SECRET_RIDER))
      : pick;
    const ride = `${level.index + 1}. ${level.name}`;
    const runnerUp = pick.second ? `${label(pick.second.rider)} (${fmt(pick.margin)} behind)` : '–';
    best.push(
      `| ${ride} | ${pickText(pick)} | ${runnerUp} | ${fmt(pick.tied[0].score)} |${
        hasSecret
          ? ` ${withoutSecret === pick ? 'same' : withoutSecret ? pickText(withoutSecret) : '–'} |`
          : ''
      }`,
    );
    detail.push(
      `### ${ride}`,
      '',
      '| # | Rider | Role | Score | Pro | Skilled | Casual | Clear | Stamps | Deaths | Hits | Time (s) | Coins | Mug |',
      '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|',
      ...rows.map(
        (s, i) =>
          `| ${i + 1} | ${label(s.rider)} | ${role(s.rider)} | ${fmt(s.score)} ± ${fmt(s.se)} | ${fmt(s.byTier.pro)} | ${fmt(s.byTier.skilled)} | ${fmt(s.byTier.casual)} | ${pct(s.clearRate)} | ${fmt(s.stamps, 2)} | ${fmt(s.deaths)} | ${fmt(s.hits)} | ${s.timeSec === null ? '–' : fmt(s.timeSec)} | ${fmt(s.coins, 0)} | ${pct(s.goldenRate)} |`,
      ),
      '',
    );
  }

  const ranking = riders
    .filter((rider) => overall.has(rider))
    .map((rider) => ({ rider, score: mean(overall.get(rider) ?? []), wins: wins.get(rider) ?? 0 }))
    .sort((a, b) => b.score - a.score);

  lines.push(
    '# Rolimã Express: rider benchmark',
    '',
    `Generated by \`yarn bench:rolima-express\` (${runs.length} runs, ${seeds} seeds for Skilled and Casual, ${Math.min(seeds, 2)} for Pro).`,
    '',
    '## How it works',
    '',
    '- Each rider fills **both seats**, so a bail-out keeps the same perks up front.',
    '- The Demo autopilot drives at three tiers: **Pro** (perfect timing), **Skilled** (each press 0–5 frames late) and **Casual** (0–10 frames late).',
    `- A run that dies ${MAX_DEATHS} times or rides ${MAX_RIDE_SEC} s is a DNF.`,
    '- **Run score:** 100 for a clear + 25 per stamp − 10 per death − 3 per hit − 0.5 per second. A DNF scores −200 + 100 × progress − 3 per hit.',
    "- A rider's ride score is the mean of the three tier means.",
    '- **Toss-up:** the runner-up is within one standard error of the leader, or within 1 point. The win is then shared.',
    ...(hasSecret
      ? [
          `- **Every rider competes**, including ★ ${name(SECRET_RIDER)} (Wild, the secret rider unlocked by all 21 golden stamps).`,
          `  **Without ${name(SECRET_RIDER)}** names the best pick before she unlocks ("same" when she isn't among the winners).`,
        ]
      : []),
    '',
    '## Best driver per ride',
    '',
    `| Ride | Best | Runner-up | Score |${hasSecret ? ` Without ${name(SECRET_RIDER)} |` : ''}`,
    `|---|---|---|---|${hasSecret ? '---|' : ''}`,
    ...best,
    '',
    '## Overall',
    '',
    '| # | Rider | Role | Mean score | Ride wins |',
    '|---|---|---|---|---|',
    ...ranking.map(
      (r, i) =>
        `| ${i + 1} | ${label(r.rider)} | ${role(r.rider)} | ${fmt(r.score)} | ${fmt(r.wins, r.wins % 1 ? 1 : 0)} |`,
    ),
    '',
    `Ride wins by role: ${[...roleWins.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([r, w]) => `${r} ${fmt(w, w % 1 ? 1 : 0)}`)
      .join(' · ')}`,
    '',
    '## Every ride',
    '',
    ...detail,
  );
  return lines.join('\n');
}

async function main() {
  const seeds = Number(arg('seeds') ?? 8);
  const levels =
    (arg('rides')?.split(',') as LevelId[] | undefined) ??
    LEVELS.filter((l) => l.index >= 0).map((l) => l.id);
  const riders = (arg('riders')?.split(',') as RiderId[] | undefined) ?? (Object.keys(RIDERS) as RiderId[]);
  const resultsPath = resolve(OUT_DIR, 'benchmark-results.json');
  const reportPath = resolve(OUT_DIR, 'benchmark.md');
  if (process.argv.includes('--report')) {
    const saved = JSON.parse(readFileSync(resultsPath, 'utf8')) as Run[];
    const savedSeeds = Math.max(...saved.map((r) => r.seed)) + 1;
    const savedLevels = levels.filter((id) => saved.some((r) => r.levelId === id));
    const savedRiders = riders.filter((id) => saved.some((r) => r.rider === id));
    writeFileSync(reportPath, `${report(saved, savedLevels, savedRiders, savedSeeds)}\n`);
    process.stderr.write(`wrote ${reportPath}\n`);
    return;
  }
  const jobs: Job[] = [];
  for (const levelId of levels)
    for (const rider of riders)
      for (const tier of TIERS)
        for (let seed = 0; seed < (tier.jitter === 0 ? Math.min(seeds, 2) : seeds); seed++)
          jobs.push({ levelId, rider, tier: tier.id, seed });
  const t0 = Date.now();
  const runs = await runWorkers(jobs);
  process.stderr.write(`done in ${Math.round((Date.now() - t0) / 1000)} s\n`);
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(resultsPath, `${JSON.stringify(runs)}\n`);
  writeFileSync(reportPath, `${report(runs, levels, riders, seeds)}\n`);
  process.stderr.write(`wrote ${reportPath}\n`);
}

if (process.argv.includes('--worker')) await worker();
else await main();
