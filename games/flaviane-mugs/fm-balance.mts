// Balance bot for Flaviane Mugs. Usage: REACTION=1.0 COUPONS=1 SEEDS=6 MODE=speed yarn balance:flaviane-mugs
const { CITIES } = await import(new URL('./src/engine/cities.ts', import.meta.url).href);
const sim = await import(new URL('./src/engine/simulation.ts', import.meta.url).href);
const { unlockChoices } = await import(new URL('./src/engine/progression.ts', import.meta.url).href);
const { STARTING_TOPPINGS } = await import(new URL('./src/engine/constants.ts', import.meta.url).href);
const { autopilotAction, autopilotKitchen } = await import(
  new URL('./src/engine/autopilot.ts', import.meta.url).href
);

const R = Number(process.env.REACTION ?? 1);
const COUPONS = process.env.COUPONS === '1';
const SEEDS = Number(process.env.SEEDS ?? 6);
const MODES = (process.env.MODE ?? 'speed,memory,simon_says').split(',');
const DT = 1 / 60;
const STACK = process.env.STACK !== '0';

// biome-ignore lint/suspicious/noExplicitAny: throwaway script
type S = any;

function playDay(
  mode: string,
  cityIndex: number,
  dayNumber: 1 | 2 | 3,
  owned: string[],
  levels: S,
  seed: number,
) {
  const city = CITIES[cityIndex];
  const kitchenToppings: string[] = autopilotKitchen(owned, levels, city.kitchenSlots.length);
  const s = sim.createInitialState({
    mode,
    cityIndex,
    dayNumber,
    kitchenToppings,
    toppingLevels: Object.fromEntries(kitchenToppings.map((t) => [t, levels[t] ?? 1])),
    seed,
  });
  let busy = 0;
  let guard = 0;
  while (s.phase !== 'complete' && s.phase !== 'failed' && guard++ < 60 * 60 * 20) {
    sim.stepSimulation(s, DT);
    sim.drainEvents(s);
    if (s.time < busy) continue;
    const action = autopilotAction(s, { reaction: R, stack: STACK, coupons: COUPONS });
    if (action) {
      sim.dispatchAction(s, action);
      busy = s.time + R;
    }
  }
  return sim.computeDayResult(s);
}

const q = (a: number[], f: number) => [...a].sort((x, y) => x - y)[Math.floor(a.length * f)]?.toFixed(2);
for (const mode of MODES) {
  const fails = new Array(12).fill(0);
  const missedGoal = new Array(12).fill(0);
  const days = new Array(12).fill(0);
  let stars = 0;
  let starDays = 0;
  const ratios: number[] = [];
  const townRatios: number[][] = Array.from({ length: 12 }, () => []);
  for (let seed = 1; seed <= SEEDS; seed++) {
    const owned: string[] = [...STARTING_TOPPINGS];
    const levels: Record<string, number> = {};
    for (let c = 0; c < 12; c++) {
      for (const d of [1, 2, 3] as const) {
        const r = playDay(mode, c, d, owned, levels, seed * 1000 + c * 10 + d);
        days[c]++;
        for (const [t, l] of Object.entries(r.toppingLevels))
          levels[t] = Math.max(levels[t] ?? 1, l as number);
        if (r.stars > 0) ratios.push(r.cash / r.cashGoal);
        if (r.stars > 0 && !(c === 0 && d === 1)) townRatios[c].push(r.cash / r.cashGoal);
        if (r.stars <= 0) fails[c]++;
        else if (r.cash < r.cashGoal) missedGoal[c]++;
        stars += r.stars;
        starDays++;
      }
      const choice = unlockChoices(c, owned)[0];
      if (choice) owned.push(choice);
    }
  }
  console.log(
    `${mode.padEnd(10)} R=${R}s coupons=${COUPONS} fails/town: ${fails.join(' ')} (total ${fails.reduce((a, b) => a + b, 0)}/${SEEDS * 36})` +
      ` | missed goal/town: ${missedGoal.join(' ')} | avg stars ${(stars / starDays).toFixed(2)} | cash/goal p10 ${q(ratios, 0.1)} p50 ${q(ratios, 0.5)}`,
  );
  if (process.env.DETAIL)
    console.log(
      '  town p10:',
      townRatios.map((t) => q(t, 0.1)).join(' '),
      '\n  town p50:',
      townRatios.map((t) => q(t, 0.5)).join(' '),
    );
}
