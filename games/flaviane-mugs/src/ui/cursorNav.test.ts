import { describe, expect, it } from 'vitest';
import { createInitialState } from '../engine/simulation';
import type { ActiveOrder, GameState } from '../engine/types';
import {
  collectTargets,
  findDirectionalTarget,
  findNearestCollectible,
  findNextCycleTarget,
  findSnapTarget,
  type NavTarget,
  ORDER_BUBBLE_OFFSET,
  type SnapContext,
  snapContext,
} from './cursorNav';

const target = (id: string, kind: NavTarget['kind'], x: number, y: number, extra: Partial<NavTarget> = {}) =>
  ({ id, kind, x, y, refId: 0, ...extra }) satisfies NavTarget;

const EMPTY: SnapContext = { phase: 'playing', held: null };

function playingState(): GameState {
  const state = createInitialState({
    mode: 'speed',
    cityIndex: 2,
    dayNumber: 2,
    kitchenToppings: ['classic_mug', 'velvet_mug', 'chrome_mug'],
    toppingLevels: { classic_mug: 1, velvet_mug: 1, chrome_mug: 1 },
    seed: 42,
  });
  state.phase = 'playing';
  return state;
}

function order(state: GameState, toppingId: string, extra: Partial<ActiveOrder> = {}): ActiveOrder {
  const slot = state.city.customerSlots[state.orders.length];
  const added: ActiveOrder = {
    id: state.nextId++,
    slotId: slot.id,
    archetype: 'regular_a',
    isCriminal: false,
    toppingId,
    isHidden: false,
    sequenceIndex: null,
    isHighlighted: false,
    patience: 10,
    maxPatience: 10,
    isHeld: false,
    orderMultiplier: 1,
    countsTowardQuota: true,
    age: 0,
    shakeTimer: 0,
    wave: 0,
    flagged: false,
    ...extra,
  };
  state.orders.push(added);
  return added;
}

describe('collectTargets', () => {
  it('places orders on their speech bubble and hides the product of hidden or scam orders', () => {
    const state = playingState();
    const shown = order(state, 'velvet_mug');
    order(state, 'velvet_mug', { isHidden: true });
    const targets = collectTargets(state);
    const slot = state.city.customerSlots[0];
    expect(targets.find((t) => t.id === `order:${shown.id}`)).toMatchObject({
      x: slot.x,
      y: slot.y - ORDER_BUBBLE_OFFSET,
      productId: 'velvet_mug',
    });
    expect(targets.filter((t) => t.kind === 'order')[1].productId).toBeUndefined();
    expect(targets.filter((t) => t.kind === 'kitchen')).toHaveLength(state.kitchens.length);
  });
});

describe('findSnapTarget', () => {
  const order1 = target('order:1', 'order', 30, 0, { productId: 'a' });
  const tip = target('tip:1', 'tip', 10, 0);
  const bay = target('kitchen:0', 'kitchen', 5, 0, { productId: 'a' });
  const bag = target('bag:1', 'bag', 40, 0);
  const all = [order1, tip, bay, bag];

  it('ignores targets outside the snap radius', () => {
    expect(findSnapTarget({ x: 200, y: 0 }, all, EMPTY)).toBeNull();
  });

  it('prefers ringing orders, then tips, when empty-handed', () => {
    expect(findSnapTarget({ x: 0, y: 0 }, all, EMPTY)?.id).toBe('order:1');
    expect(findSnapTarget({ x: 0, y: 0 }, [tip, bay], EMPTY)?.id).toBe('tip:1');
  });

  it('prefers bays and matching orders while holding a stack with room', () => {
    const holding: SnapContext = { phase: 'playing', held: { productId: 'a', count: 1, maxStack: 2 } };
    expect(findSnapTarget({ x: 0, y: 0 }, [order1, tip, bay], holding)?.id).toBe('kitchen:0');
    expect(findSnapTarget({ x: 25, y: 0 }, [order1, tip, bay], holding)?.id).toBe('order:1');
    const full: SnapContext = { phase: 'playing', held: { productId: 'a', count: 2, maxStack: 2 } };
    expect(findSnapTarget({ x: 25, y: 0 }, [order1, tip], full)?.id).toBe('tip:1');
    const other: SnapContext = { phase: 'playing', held: { productId: 'b', count: 1, maxStack: 2 } };
    expect(findSnapTarget({ x: 25, y: 0 }, [order1, tip], other)?.id).toBe('tip:1');
  });

  it('prefers cash bags, then tips, during the Air Force Mug', () => {
    const blimp: SnapContext = { phase: 'blimp', held: null };
    expect(findSnapTarget({ x: 0, y: 0 }, all, blimp)?.id).toBe('bag:1');
    expect(findSnapTarget({ x: 0, y: 0 }, [order1, tip, bay], blimp)?.id).toBe('tip:1');
  });

  it('reads the held stack from the state', () => {
    const state = playingState();
    const first = order(state, 'classic_mug', { isHeld: true });
    state.held = { toppingId: 'classic_mug', isCriminal: false, orderIds: [first.id] };
    expect(snapContext(state).held).toMatchObject({ productId: 'classic_mug', count: 1 });
    state.held = { toppingId: 'classic_mug', isCriminal: true, orderIds: [first.id] };
    expect(snapContext(state).held).toEqual({ productId: undefined, count: 1, maxStack: 1 });
  });
});

describe('findDirectionalTarget', () => {
  const right = target('right', 'order', 100, 10);
  const farRight = target('far', 'order', 200, 0);
  const steep = target('steep', 'order', 20, 120);
  const left = target('left', 'order', -50, 0);

  it('picks the nearest node inside the forward cone', () => {
    expect(findDirectionalTarget({ x: 0, y: 0 }, { x: 1, y: 0 }, [farRight, right, steep, left])?.id).toBe(
      'right',
    );
    expect(findDirectionalTarget({ x: 0, y: 0 }, { x: -1, y: 0 }, [right, left])?.id).toBe('left');
  });

  it('ignores nodes outside the cone, behind, or excluded', () => {
    expect(findDirectionalTarget({ x: 0, y: 0 }, { x: 1, y: 0 }, [steep, left])).toBeNull();
    expect(findDirectionalTarget({ x: 0, y: 0 }, { x: 1, y: 0 }, [right], 'right')).toBeNull();
    expect(findDirectionalTarget({ x: 0, y: 0 }, { x: 0, y: 1 }, [steep])?.id).toBe('steep');
  });
});

describe('findNextCycleTarget', () => {
  const bay = target('kitchen:0', 'kitchen', 0, 0);
  const a = target('order:1', 'order', 300, 0, { productId: 'a' });
  const b = target('order:2', 'order', 100, 0, { productId: 'b' });
  const tip = target('tip:1', 'tip', 50, 0);
  const targets = [bay, a, b, tip];

  it('cycles orders left to right, then tips, then bays, and wraps both ways', () => {
    expect(findNextCycleTarget(null, targets)?.id).toBe('order:2');
    expect(findNextCycleTarget('order:2', targets)?.id).toBe('order:1');
    expect(findNextCycleTarget('order:1', targets)?.id).toBe('tip:1');
    expect(findNextCycleTarget('kitchen:0', targets)?.id).toBe('order:2');
    expect(findNextCycleTarget('order:2', targets, undefined, true)?.id).toBe('kitchen:0');
    expect(findNextCycleTarget(null, targets, undefined, true)?.id).toBe('kitchen:0');
  });

  it('puts orders matching the held product first', () => {
    expect(findNextCycleTarget(null, targets, 'a')?.id).toBe('order:1');
    expect(findNextCycleTarget('order:1', targets, 'a')?.id).toBe('order:2');
  });

  it('returns null with nothing to cycle', () => {
    expect(findNextCycleTarget(null, [])).toBeNull();
  });
});

describe('findNearestCollectible', () => {
  it('finds the closest tip, and cash bags first during the Air Force Mug', () => {
    const state = playingState();
    expect(findNearestCollectible({ x: 0, y: 0 }, state)).toBeNull();
    const tip = { slotId: 'x', amount: 5, ttl: 5, maxTtl: 5 };
    state.tips.push({ ...tip, id: 1, x: 500, y: 100 }, { ...tip, id: 2, x: 50, y: 100 });
    expect(findNearestCollectible({ x: 0, y: 0 }, state)?.id).toBe('tip:2');

    state.phase = 'blimp';
    state.blimp = {
      x: 0,
      timer: 5,
      dropsLeft: 0,
      dropTimer: 0,
      drops: [{ id: 3, x: 900, y: 300, targetY: 300, amount: 100, ttl: 3, landed: false }],
    };
    expect(findNearestCollectible({ x: 0, y: 0 }, state)?.id).toBe('bag:3');
  });
});
