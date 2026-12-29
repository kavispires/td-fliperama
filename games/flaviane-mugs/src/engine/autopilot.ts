import { productMaxStack } from './toppings';
import type { ActiveOrder, GameAction, GameState } from './types';

/**
 * The CPU dispatcher shared by the title-screen Demo and the balance bot (`fm-balance.mts`). It only acts on
 * what a player sees (or memorized) on the board, one action per reaction time.
 */
export interface AutopilotOptions {
  /** Seconds between actions, standing in for a player's reaction time. */
  reaction: number;
  /** Pick up extra matching orders before shipping. */
  stack: boolean;
  /** Spend promo codes when one product dominates the line. */
  coupons: boolean;
}

export const DEFAULT_AUTOPILOT: AutopilotOptions = { reaction: 1, stack: true, coupons: false };

function legitOrders(state: GameState): ActiveOrder[] {
  return state.orders.filter((order) => !order.isCriminal);
}

function stackCandidate(state: GameState, toppingId: string): ActiveOrder | null {
  const free = legitOrders(state).filter((order) => !order.isHeld && order.toppingId === toppingId);
  if (state.mode !== 'simon_says') return free.sort((a, b) => a.patience - b.patience)[0] ?? null;
  const held = state.held?.orderIds ?? [];
  const heldSequence = held
    .map((id) => state.orders.find((order) => order.id === id)?.sequenceIndex)
    .filter((index) => index !== null && index !== undefined);
  const want = (state.wave?.nextExpectedSequence ?? 0) + heldSequence.length;
  return free.find((order) => order.sequenceIndex === want) ?? null;
}

/** The bot's next action for this moment of the day, or null to wait. */
export function autopilotAction(
  state: GameState,
  options: Pick<AutopilotOptions, 'stack' | 'coupons'> & { reaction?: number } = DEFAULT_AUTOPILOT,
): GameAction | null {
  const reaction = options.reaction ?? DEFAULT_AUTOPILOT.reaction;
  const kitchenOf = (toppingId: string) => state.kitchens.findIndex((k) => k.toppingId === toppingId);
  if (state.phase === 'blimp') {
    const bag = state.blimp?.drops[0];
    return bag ? { type: 'collectBag', bagId: bag.id } : null;
  }
  if (state.phase !== 'playing') return null;
  if (state.mode !== 'speed' && state.wave?.subPhase !== 'recall') return null;

  const held = state.held;
  if (held) {
    if (held.isCriminal) return { type: 'police' };
    const cap = productMaxStack(held.toppingId, state.toppingLevels[held.toppingId]);
    if (options.stack && held.orderIds.length < cap) {
      const extra = stackCandidate(state, held.toppingId);
      if (extra) return { type: 'pickup', orderId: extra.id };
    }
    return { type: 'kitchen', index: kitchenOf(held.toppingId) };
  }

  const legit = legitOrders(state);
  const urgent = state.mode === 'speed' ? Math.min(...legit.map((order) => order.patience), 99) : 99;

  if (options.coupons && state.mode !== 'simon_says' && legit.length >= 3) {
    const counts = new Map<string, number>();
    for (const order of legit) counts.set(order.toppingId, (counts.get(order.toppingId) ?? 0) + 1);
    const [best, count] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    const kitchen = kitchenOf(best);
    if (legit.length - count >= 2 && state.cash >= state.kitchens[kitchen].couponCost + 100)
      return { type: 'coupon', index: kitchen };
  }

  const criminal = state.orders.find((order) => order.isCriminal);
  if (criminal && state.police && urgent > 4 * reaction) return { type: 'pickup', orderId: criminal.id };
  if (state.tips.length > 0 && urgent > 3 * reaction) return { type: 'collectTip', tipId: state.tips[0].id };
  if (legit.length === 0) return null;

  const first =
    state.mode === 'simon_says'
      ? (legit.find((order) => order.sequenceIndex === state.wave?.nextExpectedSequence) ??
        legit.find((order) => order.sequenceIndex === null))
      : [...legit].sort((a, b) => a.patience - b.patience)[0];
  return first ? { type: 'pickup', orderId: first.id } : null;
}

/** The bot's stocking: the highest-level owned products, one per packing bay. */
export function autopilotKitchen(owned: readonly string[], levels: Record<string, number>, bays: number) {
  return [...owned].sort((a, b) => (levels[b] ?? 1) - (levels[a] ?? 1)).slice(0, bays);
}
