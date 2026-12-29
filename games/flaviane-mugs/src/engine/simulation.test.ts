import { describe, expect, it } from 'vitest';
import {
  BLIMP_BAG_VALUE,
  CRIMINAL_REWARD,
  FRENZY_DURATION,
  MAX_POLICE_RUN,
  MEMORIZE_BASE,
  MEMORIZE_PER_CUSTOMER,
  STAR_GAIN_FAST_DELIVERY,
  THIEF_STEAL,
  TIP_TTL,
} from './constants';
import { ARCHETYPES } from './customers';
import {
  computeDayResult,
  createInitialState,
  type DaySetup,
  dayPerksFor,
  dispatchAction,
  drainEvents,
  stepSimulation,
  toHudSnapshot,
} from './simulation';
import { productMaxStack } from './toppings';
import type { ActiveOrder, CustomerArchetype, GameState } from './types';

const DT = 1 / 60;

function setup(overrides: Partial<DaySetup> = {}): GameState {
  const state = createInitialState({
    mode: 'speed',
    cityIndex: 2,
    dayNumber: 2,
    kitchenToppings: ['classic_mug', 'velvet_mug', 'chrome_mug'],
    toppingLevels: { classic_mug: 1, velvet_mug: 1, chrome_mug: 1 },
    seed: 42,
    ...overrides,
  });
  state.phase = 'playing';
  state.spawnTimer = 9999;
  return state;
}

function addOrder(
  state: GameState,
  archetype: CustomerArchetype,
  toppingId: string,
  extra: Partial<ActiveOrder> = {},
): ActiveOrder {
  const taken = new Set(state.orders.map((o) => o.slotId));
  const slot = state.city.customerSlots.find((s) => !taken.has(s.id));
  if (!slot) throw new Error('No free slot');
  const def = ARCHETYPES[archetype];
  const order: ActiveOrder = {
    id: state.nextId++,
    slotId: slot.id,
    archetype,
    isCriminal: def.isCriminal,
    toppingId,
    isHidden: false,
    sequenceIndex: null,
    isHighlighted: false,
    patience: 10,
    maxPatience: 10,
    isHeld: false,
    orderMultiplier: Math.max(1, def.orderMultiplier),
    countsTowardQuota: !def.isCriminal && archetype !== 'policeman',
    age: 0,
    shakeTimer: 0,
    wave: 0,
    flagged: false,
    ...extra,
  };
  state.orders.push(order);
  if (order.countsTowardQuota) state.stats.spawned++;
  return order;
}

function step(state: GameState, seconds: number) {
  for (let t = 0; t < seconds - 1e-9; t += DT) stepSimulation(state, DT);
}

function finishDeliveries(state: GameState) {
  step(state, Math.max(...state.couriers.map((courier) => courier.duration)) + DT);
}

const kitchenOf = (state: GameState, toppingId: string) =>
  state.kitchens.findIndex((k) => k.toppingId === toppingId);

function deliverOne(state: GameState, archetype: CustomerArchetype, toppingId: string) {
  const order = addOrder(state, archetype, toppingId);
  dispatchAction(state, { type: 'pickup', orderId: order.id });
  dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, toppingId) });
  return order;
}

describe('picking up orders', () => {
  it('holds an order and returns it on cancel without penalty', () => {
    const state = setup();
    const order = addOrder(state, 'regular_a', 'classic_mug');
    expect(dispatchAction(state, { type: 'pickup', orderId: order.id })).toBe(true);
    expect(state.held?.orderIds).toEqual([order.id]);
    expect(order.isHeld).toBe(true);
    dispatchAction(state, { type: 'cancel' });
    expect(state.held).toBeNull();
    expect(order.isHeld).toBe(false);
    expect(state.stars).toBe(5);
  });

  it('stacks matching orders up to the topping level capacity', () => {
    const state = setup({ toppingLevels: { classic_mug: 2, velvet_mug: 1, chrome_mug: 1 } });
    const [a, b, c] = [0, 1, 2].map(() => addOrder(state, 'regular_a', 'classic_mug'));
    dispatchAction(state, { type: 'pickup', orderId: a.id });
    dispatchAction(state, { type: 'pickup', orderId: b.id });
    expect(dispatchAction(state, { type: 'pickup', orderId: c.id })).toBe(false);
    expect(state.held?.orderIds).toEqual([a.id, b.id]);
    expect(drainEvents(state).some((e) => e.type === 'reject' && e.reason === 'stack_full')).toBe(true);
  });

  it('swaps the held stack when picking up a different topping', () => {
    const state = setup();
    const cheese = addOrder(state, 'regular_a', 'classic_mug');
    const pepperoni = addOrder(state, 'regular_a', 'velvet_mug');
    dispatchAction(state, { type: 'pickup', orderId: cheese.id });
    dispatchAction(state, { type: 'pickup', orderId: pepperoni.id });
    expect(state.held).toMatchObject({ toppingId: 'velvet_mug', orderIds: [pepperoni.id] });
    expect(cheese.isHeld).toBe(false);
  });

  it('never stacks criminals with regular orders', () => {
    const state = setup({ toppingLevels: { classic_mug: 4, velvet_mug: 1, chrome_mug: 1 } });
    const cheese = addOrder(state, 'regular_a', 'classic_mug');
    const crank = addOrder(state, 'crank_caller', 'classic_mug');
    dispatchAction(state, { type: 'pickup', orderId: cheese.id });
    dispatchAction(state, { type: 'pickup', orderId: crank.id });
    expect(state.held).toMatchObject({ isCriminal: true, orderIds: [crank.id] });
  });

  it('freezes patience while an order is held', () => {
    const state = setup();
    const held = addOrder(state, 'regular_a', 'classic_mug');
    const waiting = addOrder(state, 'regular_a', 'velvet_mug');
    dispatchAction(state, { type: 'pickup', orderId: held.id });
    step(state, 1);
    expect(held.patience).toBe(10);
    expect(waiting.patience).toBeCloseTo(9, 1);
  });
});

describe('dispatching', () => {
  it('pays value × multiplier for a correct match and drops a collectible tip', () => {
    const state = setup();
    deliverOne(state, 'regular_b', 'velvet_mug');
    expect(state.cash).toBe(20);
    expect(state.stats).toMatchObject({ delivered: 1, resolved: 1 });
    expect(state.couriers).toHaveLength(1);
    step(state, state.couriers[0].duration / 2);
    expect(state.tips).toHaveLength(0);
    finishDeliveries(state);
    expect(state.couriers).toHaveLength(0);
    expect(state.tips).toHaveLength(1);
    const tip = state.tips[0];
    expect(tip.amount).toBeGreaterThan(0);
    dispatchAction(state, { type: 'collectTip', tipId: tip.id });
    expect(state.cash).toBe(20 + tip.amount);
  });

  it('lets uncollected tips expire', () => {
    const state = setup();
    deliverOne(state, 'regular_a', 'classic_mug');
    finishDeliveries(state);
    expect(state.tips).toHaveLength(1);
    step(state, TIP_TTL);
    expect(state.tips).toHaveLength(0);
    expect(state.cash).toBe(10);
  });

  it('penalizes a wrong kitchen and consumes the order', () => {
    const state = setup();
    const order = addOrder(state, 'regular_a', 'classic_mug');
    dispatchAction(state, { type: 'pickup', orderId: order.id });
    dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, 'chrome_mug') });
    expect(state.stars).toBe(4);
    expect(state.orders).toHaveLength(0);
    expect(state.stats).toMatchObject({ wrong: 1, resolved: 1, delivered: 0 });
  });

  it('ends the day in failure when the stars run out from hang-ups', () => {
    const state = setup();
    for (let i = 0; i < 5; i++) addOrder(state, 'regular_a', 'classic_mug', { patience: 0.1 });
    step(state, 0.2);
    expect(state.phase).toBe('failed');
    expect(state.stats.hangups).toBe(5);
  });

  it('completes the day once every order is resolved and tips are gone', () => {
    const state = setup();
    state.day.totalOrders = 1;
    deliverOne(state, 'regular_a', 'classic_mug');
    finishDeliveries(state);
    expect(state.phase).toBe('playing');
    dispatchAction(state, { type: 'collectTip', tipId: state.tips[0].id });
    step(state, DT);
    // A perfect Speed day launches the blimp before completing.
    expect(state.phase).toBe('blimp');
  });
});

describe('combos and Frenzy', () => {
  it('levels up the topping after five same-topping deliveries and doubles cash', () => {
    const state = setup();
    for (let i = 0; i < 5; i++) deliverOne(state, 'regular_a', 'classic_mug');
    expect(state.frenzyTimer).toBe(FRENZY_DURATION);
    expect(state.toppingLevels.classic_mug).toBe(2);
    expect(state.stats.levelUps).toEqual(['classic_mug']);
    const before = state.cash;
    deliverOne(state, 'regular_a', 'classic_mug');
    expect(state.cash - before).toBe(20 * 2);
  });

  it('restarts the combo on a different topping and resets it on a mistake', () => {
    const state = setup();
    deliverOne(state, 'regular_a', 'classic_mug');
    deliverOne(state, 'regular_a', 'classic_mug');
    deliverOne(state, 'regular_a', 'velvet_mug');
    expect(state).toMatchObject({ comboCount: 1, comboToppingId: 'velvet_mug' });
    const order = addOrder(state, 'regular_a', 'velvet_mug');
    dispatchAction(state, { type: 'pickup', orderId: order.id });
    dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, 'classic_mug') });
    expect(state.comboCount).toBe(0);
  });

  it('counts every order in a dispatched stack toward the combo', () => {
    const state = setup({ toppingLevels: { classic_mug: 3, velvet_mug: 1, chrome_mug: 1 } });
    deliverOne(state, 'regular_a', 'classic_mug');
    const stack = [0, 1, 2].map(() => addOrder(state, 'regular_a', 'classic_mug'));
    for (const order of stack) dispatchAction(state, { type: 'pickup', orderId: order.id });
    dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, 'classic_mug') });
    expect(state.comboCount).toBe(4);
    deliverOne(state, 'regular_a', 'classic_mug');
    expect(state.stats.frenzies).toBe(1);
  });
});

describe('special callers', () => {
  it('sends a police car to arrest a reported criminal, then a Policeman orders from the station', () => {
    const state = setup();
    const thief = addOrder(state, 'thief', 'chrome_mug');
    dispatchAction(state, { type: 'pickup', orderId: thief.id });
    dispatchAction(state, { type: 'police' });
    expect(state.cash).toBe(CRIMINAL_REWARD);
    expect(state.orders).toHaveLength(0);
    const [run] = state.policeRuns;
    expect(run).toMatchObject({ slotId: thief.slotId, arrested: false });
    expect(run.route.points[0]).toEqual(run.route.points.at(-1));

    // The bandit's house stays taken until the car arrives.
    const others = state.city.customerSlots.filter((s) => s.id !== thief.slotId);
    for (const slot of others) addOrder(state, 'regular_a', 'classic_mug', { slotId: slot.id, patience: 99 });
    state.day.maxConcurrentOrders = 99;
    state.day.totalOrders = 99;
    state.spawnTimer = 0;
    step(state, DT);
    expect(state.orders.some((o) => o.slotId === thief.slotId)).toBe(false);
    state.orders = [];
    state.spawnTimer = 9999;

    step(state, run.duration / 2 + DT);
    expect(run.arrested).toBe(true);
    expect(drainEvents(state).some((e) => e.type === 'arrested')).toBe(true);
    expect(state.orders.some((o) => o.archetype === 'policeman')).toBe(false);

    step(state, run.duration / 2);
    expect(state.policeRuns).toHaveLength(0);
    const cop = state.orders.find((o) => o.archetype === 'policeman');
    expect(cop).toMatchObject({
      slotId: 'police',
      toppingId: 'chrome_mug',
      orderMultiplier: 4,
      countsTowardQuota: false,
    });
  });

  it('lets one Policeman order from the station at a time and drops his tip beside it', () => {
    const state = setup();
    state.policemanQueue.push('classic_mug', 'chrome_mug');
    step(state, DT);
    const cops = () => state.orders.filter((o) => o.archetype === 'policeman');
    expect(cops()).toHaveLength(1);
    const [cop] = cops();
    dispatchAction(state, { type: 'pickup', orderId: cop.id });
    dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, 'classic_mug') });
    finishDeliveries(state);
    expect(state.tips[0]).toMatchObject({ slotId: 'police', x: (state.police?.x ?? 0) + 62 });
    expect(cops()).toMatchObject([{ toppingId: 'chrome_mug', slotId: 'police' }]);
  });

  it('applies criminal penalties when sent to a kitchen', () => {
    const state = setup();
    state.cash = 400;
    const thief = addOrder(state, 'thief', 'classic_mug');
    dispatchAction(state, { type: 'pickup', orderId: thief.id });
    dispatchAction(state, { type: 'kitchen', index: 0 });
    expect(state.cash).toBe(400 - THIEF_STEAL);
    expect(state.stars).toBe(4.5);

    const artist = addOrder(state, 'graffiti_artist', 'classic_mug');
    dispatchAction(state, { type: 'pickup', orderId: artist.id });
    dispatchAction(state, { type: 'kitchen', index: 1 });
    expect(state.kitchens[1].obscuredTimer).toBeGreaterThan(0);

    deliverOne(state, 'regular_a', 'classic_mug');
    const crank = addOrder(state, 'crank_caller', 'classic_mug');
    dispatchAction(state, { type: 'pickup', orderId: crank.id });
    dispatchAction(state, { type: 'kitchen', index: 0 });
    expect(state.comboCount).toBe(0);
    expect(state.stats.resolved).toBe(1);
  });

  it('Gossip converts every other waiting order to her topping', () => {
    const state = setup();
    const others = [addOrder(state, 'regular_a', 'classic_mug'), addOrder(state, 'regular_b', 'chrome_mug')];
    const crank = addOrder(state, 'crank_caller', 'classic_mug');
    deliverOne(state, 'gossip', 'velvet_mug');
    expect(others.map((o) => o.toppingId)).toEqual(['velvet_mug', 'velvet_mug']);
    expect(crank.toppingId).toBe('classic_mug');
  });

  it('Clown shifts groups sharing a topping together to a different kitchen topping', () => {
    const state = setup();
    const cheeses = [
      addOrder(state, 'regular_a', 'classic_mug'),
      addOrder(state, 'regular_a', 'classic_mug'),
    ];
    const mushroom = addOrder(state, 'regular_a', 'chrome_mug');
    deliverOne(state, 'clown', 'velvet_mug');
    expect(cheeses[0].toppingId).not.toBe('classic_mug');
    expect(cheeses[1].toppingId).toBe(cheeses[0].toppingId);
    expect(mushroom.toppingId).not.toBe('chrome_mug');
  });

  it('resolves Gossip and Clown in pickup order within one stack', () => {
    const state = setup({ toppingLevels: { classic_mug: 2, velvet_mug: 1, chrome_mug: 1 } });
    const waiting = addOrder(state, 'regular_a', 'chrome_mug');
    const clown = addOrder(state, 'clown', 'classic_mug');
    const gossip = addOrder(state, 'gossip', 'classic_mug');
    dispatchAction(state, { type: 'pickup', orderId: clown.id });
    dispatchAction(state, { type: 'pickup', orderId: gossip.id });
    dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, 'classic_mug') });
    // Clown scrambles first, then Gossip converts everyone to the classic mug.
    expect(waiting.toppingId).toBe('classic_mug');
  });

  it('Banker vacuums existing and future tips', () => {
    const state = setup();
    deliverOne(state, 'regular_a', 'classic_mug');
    finishDeliveries(state);
    expect(state.tips).toHaveLength(1);
    deliverOne(state, 'banker', 'velvet_mug');
    finishDeliveries(state);
    expect(state.tips).toHaveLength(0);
    expect(state.stats.tipsCollected).toBeGreaterThan(0);
  });

  it('Monk halves patience drain', () => {
    const state = setup();
    deliverOne(state, 'monk', 'classic_mug');
    const waiting = addOrder(state, 'regular_a', 'velvet_mug');
    step(state, 1);
    expect(waiting.patience).toBeCloseTo(9.5, 1);
  });

  it('Movie Star tips $500', () => {
    const state = setup();
    deliverOne(state, 'movie_star', 'classic_mug');
    finishDeliveries(state);
    expect(state.tips[0].amount).toBe(500);
  });

  it('coupons convert waiting orders and get pricier', () => {
    const state = setup();
    state.cash = 1000;
    const orders = [addOrder(state, 'regular_a', 'classic_mug'), addOrder(state, 'regular_a', 'chrome_mug')];
    expect(dispatchAction(state, { type: 'coupon', index: kitchenOf(state, 'velvet_mug') })).toBe(true);
    expect(orders.every((o) => o.toppingId === 'velvet_mug')).toBe(true);
    expect(state.cash).toBe(800);
    expect(state.kitchens[kitchenOf(state, 'velvet_mug')].couponCost).toBe(300);
  });
});

describe('blimp and day results', () => {
  it('drops collectible money bags after a perfect Speed day, then completes', () => {
    const state = setup();
    state.day.totalOrders = 1;
    deliverOne(state, 'regular_a', 'classic_mug');
    finishDeliveries(state);
    dispatchAction(state, { type: 'collectTip', tipId: state.tips[0].id });
    step(state, DT);
    expect(state.phase).toBe('blimp');
    step(state, 4);
    const bag = state.blimp?.drops.find((d) => d.landed);
    expect(bag).toBeDefined();
    dispatchAction(state, { type: 'collectBag', bagId: bag?.id ?? -1 });
    expect(state.stats.blimpCash).toBe(BLIMP_BAG_VALUE);
    step(state, 10);
    expect(state.phase).toBe('complete');
  });

  it('computes sales and satisfaction bonuses', () => {
    const state = setup();
    state.cash = state.day.cashGoal;
    state.stars = 3.5;
    const result = computeDayResult(state);
    expect(result.salesBonus).toBeGreaterThan(0);
    expect(result.satisfactionBonus).toBe(7 * 250);
    expect(result.total).toBe(state.cash + result.salesBonus + result.satisfactionBonus);
  });
});

describe('Memory mode', () => {
  it('shows a wave, then hides it for recall without patience drain', () => {
    const state = setup({ mode: 'memory' });
    state.phase = 'ready';
    state.phaseTimer = 0;
    step(state, DT);
    const size = state.day.waveSizes[0];
    expect(state.wave?.subPhase).toBe('memorize');
    expect(state.orders.filter((o) => o.countsTowardQuota)).toHaveLength(size);
    expect(dispatchAction(state, { type: 'pickup', orderId: state.orders[0].id })).toBe(false);
    step(state, MEMORIZE_BASE + state.orders.length * MEMORIZE_PER_CUSTOMER + 0.05);
    expect(state.wave?.subPhase).toBe('recall');
    expect(state.orders.every((o) => o.isHidden)).toBe(true);
    const patience = state.orders.map((o) => o.patience);
    step(state, 2);
    expect(state.orders.map((o) => o.patience)).toEqual(patience);
    expect(toHudSnapshot(state).waveSubPhase).toBe('recall');
  });

  it('keeps the Policeman visible and starts the next wave once one is cleared', () => {
    const state = setup({ mode: 'memory' });
    state.phase = 'ready';
    state.phaseTimer = 0;
    step(state, DT);
    step(state, 20);
    for (const order of [...state.orders]) {
      dispatchAction(state, { type: 'pickup', orderId: order.id });
      if (order.isCriminal) dispatchAction(state, { type: 'police' });
      else dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, order.toppingId) });
    }
    step(state, MAX_POLICE_RUN + DT);
    const cop = state.orders.find((o) => o.archetype === 'policeman');
    if (cop) {
      expect(cop.isHidden).toBe(false);
      dispatchAction(state, { type: 'pickup', orderId: cop.id });
      dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, cop.toppingId) });
    }
    step(state, 1.2);
    expect(state.wave?.index).toBe(1);
  });

  it('a delivered Monk makes the next memorize phase longer', () => {
    const state = setup({ mode: 'memory' });
    state.phase = 'ready';
    state.phaseTimer = 0;
    step(state, DT);
    step(state, 20);
    const monk = state.orders.find((o) => !o.isCriminal) as ActiveOrder;
    monk.archetype = 'monk';
    for (const order of [...state.orders]) {
      if (order.isCriminal) continue;
      dispatchAction(state, { type: 'pickup', orderId: order.id });
      dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, order.toppingId) });
    }
    expect(toHudSnapshot(state).calmNextWave).toBe(true);
    for (const cop of state.orders.filter((o) => o.archetype === 'policeman')) {
      dispatchAction(state, { type: 'pickup', orderId: cop.id });
      dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, cop.toppingId) });
    }
    step(state, 1.2);
    const size = state.wave?.size ?? 0;
    expect(state.wave).toMatchObject({ index: 1, subPhase: 'memorize' });
    expect(state.wave?.timer).toBeGreaterThan((MEMORIZE_BASE + size * MEMORIZE_PER_CUSTOMER) * 1.4);
    expect(state.calmNextWave).toBe(false);
    expect(state.monkTimer).toBe(0);
  });
});

describe('Simon Says mode', () => {
  function simonWave() {
    const state = setup({
      mode: 'simon_says',
      toppingLevels: { classic_mug: 4, velvet_mug: 4, chrome_mug: 4 },
    });
    state.day.criminalChance = 0;
    state.phase = 'ready';
    state.phaseTimer = 0;
    step(state, DT);
    return state;
  }

  it('reveals customers one at a time, then hides them', () => {
    const state = simonWave();
    const size = state.day.waveSizes[0];
    step(state, 0.4);
    expect(state.orders).toHaveLength(1);
    expect(state.orders[0]).toMatchObject({ sequenceIndex: 0, isHighlighted: true });
    step(state, size * 0.85 + 0.2);
    expect(state.wave?.subPhase).toBe('recall');
    expect(state.orders).toHaveLength(size);
    expect(state.orders.every((o) => o.isHidden && !o.isHighlighted)).toBe(true);
  });

  it('rejects out-of-order dispatches and returns the orders', () => {
    const state = simonWave();
    step(state, 10);
    const second = state.orders.find((o) => o.sequenceIndex === 1) as ActiveOrder;
    dispatchAction(state, { type: 'pickup', orderId: second.id });
    dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, second.toppingId) });
    expect(state.stats.outOfOrder).toBe(1);
    expect(state.stars).toBe(4);
    expect(state.orders).toContain(second);
    expect(second.isHeld).toBe(false);

    const first = state.orders.find((o) => o.sequenceIndex === 0) as ActiveOrder;
    dispatchAction(state, { type: 'pickup', orderId: first.id });
    dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, first.toppingId) });
    expect(state.stats.delivered).toBe(1);
    expect(state.wave?.nextExpectedSequence).toBe(1);
  });

  it('accepts a contiguous same-topping stack and lets the Policeman skip the line', () => {
    const state = simonWave();
    step(state, 10);
    for (const order of state.orders) order.toppingId = 'classic_mug';
    const [a, b] = [0, 1].map((i) => state.orders.find((o) => o.sequenceIndex === i) as ActiveOrder);
    dispatchAction(state, { type: 'pickup', orderId: b.id });
    dispatchAction(state, { type: 'pickup', orderId: a.id });
    dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, 'classic_mug') });
    expect(state.stats.delivered).toBe(2);
    expect(state.wave?.nextExpectedSequence).toBe(2);

    const cop = addOrder(state, 'policeman', 'chrome_mug');
    dispatchAction(state, { type: 'pickup', orderId: cop.id });
    dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, 'chrome_mug') });
    expect(state.stats.outOfOrder).toBe(0);
    expect(state.wave?.nextExpectedSequence).toBe(2);
  });

  it('disables coupons', () => {
    const state = simonWave();
    state.cash = 5000;
    step(state, 10);
    expect(dispatchAction(state, { type: 'coupon', index: 0 })).toBe(false);
  });
});

describe('product perks', () => {
  const stocked = (ids: string[]) =>
    setup({
      kitchenToppings: ids,
      toppingLevels: Object.fromEntries(ids.map((id) => [id, 1 as const])),
    });

  it('combines day-wide perks from every stocked product', () => {
    expect(dayPerksFor(['classic_mug', 'chrome_mug', 'velvet_mug'])).toEqual({
      autoCollectTips: false,
      tipTtlMult: 1,
      frenzyFillMult: 1,
      frenzyExtendOnDeliver: 0,
      globalPatienceOnDeliver: 0,
      airForceCashMult: 1,
      fraudReportBonus: 0,
    });
    expect(dayPerksFor(['glitter_mug', 'eau_de_flav', 'disco_mug', 'mug_handbag'])).toMatchObject({
      autoCollectTips: true,
      tipTtlMult: 2,
      frenzyFillMult: 2,
      airForceCashMult: 1.5,
      fraudReportBonus: 150,
    });
  });

  it('pays payoutMult only on that product and clamps maxStackDelta to at least 1', () => {
    const state = stocked(['classic_mug', 'xl_diva', 'chrome_mug']);
    deliverOne(state, 'regular_a', 'classic_mug');
    expect(state.cash).toBe(10);
    deliverOne(state, 'regular_a', 'xl_diva');
    expect(state.cash).toBe(10 + 14);
    expect(productMaxStack('xl_diva', 1)).toBe(1);
    const [a, b] = [0, 1].map(() => addOrder(state, 'regular_a', 'xl_diva'));
    dispatchAction(state, { type: 'pickup', orderId: a.id });
    dispatchAction(state, { type: 'pickup', orderId: b.id });
    expect(state.held?.orderIds).toEqual([a.id]);
  });

  it('lets the Clutch Mug carry one extra order', () => {
    const state = stocked(['clutch_mug', 'classic_mug', 'chrome_mug']);
    const [a, b] = [0, 1].map(() => addOrder(state, 'regular_a', 'clutch_mug'));
    dispatchAction(state, { type: 'pickup', orderId: a.id });
    dispatchAction(state, { type: 'pickup', orderId: b.id });
    expect(state.held?.orderIds).toEqual([a.id, b.id]);
  });

  it('speeds up couriers for chrome mug orders only', () => {
    const durationFrom = (id: string) => {
      const state = stocked([id, 'velvet_mug', 'clutch_mug']);
      deliverOne(state, 'regular_a', id);
      return state.couriers[0].duration;
    };
    expect(durationFrom('classic_mug') / durationFrom('chrome_mug')).toBeCloseTo(1.3);
  });

  it('gives velvet mug callers more patience when they call', () => {
    const state = stocked(['classic_mug', 'velvet_mug', 'chrome_mug']);
    const seen = new Set<string>();
    for (let i = 0; i < 2000 && seen.size < 3; i++) {
      state.spawnTimer = 0;
      step(state, DT);
      for (const order of state.orders) {
        const base = state.city.basePatienceSec * ARCHETYPES[order.archetype].patienceFactor;
        expect(order.maxPatience).toBeCloseTo(base * (order.toppingId === 'velvet_mug' ? 1.25 : 1));
        seen.add(order.toppingId);
      }
      state.orders = [];
    }
    expect(seen.has('velvet_mug')).toBe(true);
  });

  it('awards the Silk Robe fast-approval bonus instead of the default', () => {
    const state = stocked(['silk_robe', 'classic_mug', 'chrome_mug']);
    state.stars = 3;
    deliverOne(state, 'regular_a', 'silk_robe');
    expect(state.stars).toBe(3.5);
    deliverOne(state, 'regular_a', 'classic_mug');
    expect(state.stars).toBe(3.5 + STAR_GAIN_FAST_DELIVERY);
  });

  it('auto-collects tips and stretches tip lifetimes day-wide', () => {
    const glitter = stocked(['glitter_mug', 'classic_mug', 'chrome_mug']);
    deliverOne(glitter, 'regular_a', 'classic_mug');
    finishDeliveries(glitter);
    expect(glitter.tips).toHaveLength(0);
    expect(glitter.stats.tipsCollected).toBeGreaterThan(0);

    const perfume = stocked(['eau_de_flav', 'classic_mug', 'chrome_mug']);
    deliverOne(perfume, 'regular_a', 'classic_mug');
    finishDeliveries(perfume);
    expect(perfume.tips[0].ttl).toBeGreaterThan(TIP_TTL * 1.9);
  });

  it('fills frenzy faster and extends it on every delivery', () => {
    const disco = stocked(['disco_mug', 'classic_mug', 'chrome_mug']);
    deliverOne(disco, 'regular_a', 'classic_mug');
    expect(disco.comboCount).toBe(2);
    for (let i = 0; i < 2; i++) deliverOne(disco, 'regular_a', 'classic_mug');
    expect(disco.stats.frenzies).toBe(1);

    const fan = stocked(['wind_fan', 'classic_mug', 'chrome_mug']);
    fan.frenzyTimer = 5;
    deliverOne(fan, 'regular_a', 'classic_mug');
    expect(fan.frenzyTimer).toBe(6.5);
  });

  it("refills everyone else's patience on each delivery with Mug Shades stocked", () => {
    const state = stocked(['mug_shades', 'classic_mug', 'chrome_mug']);
    const waiting = addOrder(state, 'regular_a', 'chrome_mug', { patience: 5 });
    deliverOne(state, 'regular_a', 'classic_mug');
    expect(waiting.patience).toBe(6.5);
  });

  it('keeps Gold Lanyard orders from being scrambled by the Clown', () => {
    const state = stocked(['gold_lanyard', 'classic_mug', 'chrome_mug']);
    const safe = addOrder(state, 'regular_a', 'gold_lanyard');
    const other = addOrder(state, 'regular_a', 'classic_mug');
    deliverOne(state, 'clown', 'chrome_mug');
    expect(safe.toppingId).toBe('gold_lanyard');
    expect(other.toppingId).not.toBe('classic_mug');
  });

  it('protects the Ring Light bay from graffiti', () => {
    const state = stocked(['ring_light', 'classic_mug', 'chrome_mug']);
    for (const id of ['ring_light', 'classic_mug']) {
      const artist = addOrder(state, 'graffiti_artist', id);
      dispatchAction(state, { type: 'pickup', orderId: artist.id });
      dispatchAction(state, { type: 'kitchen', index: kitchenOf(state, id) });
    }
    expect(state.kitchens[kitchenOf(state, 'ring_light')].obscuredTimer).toBe(0);
    expect(state.kitchens[kitchenOf(state, 'classic_mug')].obscuredTimer).toBeGreaterThan(0);
  });

  it('flags scammers calling for the VIP Mug as they call', () => {
    const state = stocked(['vip_mug', 'classic_mug', 'chrome_mug']);
    state.day.criminalChance = 1;
    state.spawnTimer = 0;
    for (let i = 0; i < 600 && !state.orders.some((o) => o.isCriminal && o.toppingId === 'vip_mug'); i++) {
      step(state, DT);
    }
    for (const order of state.orders) {
      expect(order.flagged).toBe(order.isCriminal && order.toppingId === 'vip_mug');
    }
    expect(state.orders.some((o) => o.flagged)).toBe(true);
  });

  it('pays the Mug Handbag fraud-desk bonus', () => {
    const state = stocked(['mug_handbag', 'classic_mug', 'chrome_mug']);
    const thief = addOrder(state, 'thief', 'classic_mug');
    dispatchAction(state, { type: 'pickup', orderId: thief.id });
    dispatchAction(state, { type: 'police' });
    expect(state.cash).toBe(CRIMINAL_REWARD + 150);
  });

  it('makes Air Force drops richer with the Mug Handbag stocked', () => {
    const state = stocked(['mug_handbag', 'classic_mug', 'chrome_mug']);
    state.day.totalOrders = 1;
    deliverOne(state, 'regular_a', 'classic_mug');
    finishDeliveries(state);
    dispatchAction(state, { type: 'collectTip', tipId: state.tips[0].id });
    step(state, DT);
    expect(state.phase).toBe('blimp');
    step(state, 4);
    const bag = state.blimp?.drops.find((d) => d.landed);
    expect(bag).toBeDefined();
    dispatchAction(state, { type: 'collectBag', bagId: bag?.id ?? -1 });
    expect(state.stats.blimpCash).toBe(Math.round(BLIMP_BAG_VALUE * 1.5));
  });
});
