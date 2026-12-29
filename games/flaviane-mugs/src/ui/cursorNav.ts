import { POLICE_SLOT_ID } from '../engine/constants';
import { productMaxStack } from '../engine/toppings';
import type { ActiveOrder, GameState, Point } from '../engine/types';

/**
 * Keyboard and gamepad aiming on the map: a virtual cursor that snaps onto nearby nodes, plus Tab /
 * D-pad hops between them. Pure geometry over the game state, so it is unit-tested without a DOM.
 */

/** Interactive map node reachable by the virtual cursor or directional snap. */
export type NavTargetKind = 'order' | 'tip' | 'bag' | 'kitchen' | 'police';

/** Single snapped or cycleable point in SVG map coordinates. */
export type NavTarget = {
  id: string;
  kind: NavTargetKind;
  x: number;
  y: number;
  /** Underlying entity id or bay index used to build the `act(...)` payload. */
  refId: number;
  /** Product id for orders and bays, used to prioritize stack matches (unset for hidden or scam orders). */
  productId?: string;
  /** Orders already in the held stack. */
  held?: boolean;
};

export const SNAP_RADIUS = 52;
/** Map units the cursor travels per second with a key or full stick tilt. */
export const CURSOR_SPEED = 580;

/** Where an order's customer stands; officers order from the roof of the station, kept on the map. */
export function orderAnchor(state: GameState, order: ActiveOrder): Point | undefined {
  if (order.slotId === POLICE_SLOT_ID && state.police)
    return { x: state.police.x, y: Math.max(state.police.y - 44, 68) };
  return state.city.customerSlots.find((s) => s.id === order.slotId);
}

/** How far above its anchor an order's speech bubble floats (MapLayer draws it there). */
export const ORDER_BUBBLE_OFFSET = 40;

export function collectTargets(state: GameState): NavTarget[] {
  const targets: NavTarget[] = [];
  for (const order of state.orders) {
    const anchor = orderAnchor(state, order);
    if (!anchor) continue;
    targets.push({
      id: `order:${order.id}`,
      kind: 'order',
      x: anchor.x,
      y: anchor.y - ORDER_BUBBLE_OFFSET,
      refId: order.id,
      productId: order.isHidden || order.isCriminal ? undefined : order.toppingId,
      held: order.isHeld,
    });
  }
  for (const tip of state.tips)
    targets.push({ id: `tip:${tip.id}`, kind: 'tip', x: tip.x, y: tip.y, refId: tip.id });
  for (const bag of state.blimp?.drops ?? [])
    targets.push({ id: `bag:${bag.id}`, kind: 'bag', x: bag.x, y: bag.y, refId: bag.id });
  state.kitchens.forEach((kitchen, index) => {
    targets.push({
      id: `kitchen:${index}`,
      kind: 'kitchen',
      x: kitchen.x,
      y: kitchen.y,
      refId: index,
      productId: kitchen.toppingId,
    });
  });
  if (state.police)
    targets.push({ id: 'police', kind: 'police', x: state.police.x, y: state.police.y, refId: 0 });
  return targets;
}

export interface SnapContext {
  phase: GameState['phase'];
  /** The held stack, if any: its product (unset for scammers), size and capacity. */
  held: { productId?: string; count: number; maxStack: number } | null;
}

export function snapContext(state: GameState): SnapContext {
  const held = state.held;
  if (!held) return { phase: state.phase, held: null };
  return {
    phase: state.phase,
    held: {
      productId: held.isCriminal ? undefined : held.toppingId,
      count: held.orderIds.length,
      maxStack: held.isCriminal ? 1 : productMaxStack(held.toppingId, state.toppingLevels[held.toppingId]),
    },
  };
}

/** Lower tiers win inside the snap radius; ties go to the nearest. */
function snapTier(target: NavTarget, context: SnapContext): number {
  if (context.phase === 'blimp') return target.kind === 'bag' ? 0 : target.kind === 'tip' ? 1 : 2;
  const held = context.held;
  if (!held) {
    if (target.kind === 'order') return 0;
    if (target.kind === 'tip' || target.kind === 'bag') return 1;
    return 2;
  }
  if (target.kind === 'kitchen' || target.kind === 'police') return 0;
  if (
    target.kind === 'order' &&
    !target.held &&
    held.productId !== undefined &&
    target.productId === held.productId &&
    held.count < held.maxStack
  )
    return 0;
  if (target.kind === 'tip' || target.kind === 'bag') return 1;
  return 2;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function findSnapTarget(
  cursor: Point,
  targets: readonly NavTarget[],
  context: SnapContext,
  radius = SNAP_RADIUS,
): NavTarget | null {
  let best: NavTarget | null = null;
  let bestTier = Infinity;
  let bestDistance = Infinity;
  for (const target of targets) {
    const d = distance(cursor, target);
    if (d > radius) continue;
    const tier = snapTier(target, context);
    if (tier < bestTier || (tier === bestTier && d < bestDistance)) {
      best = target;
      bestTier = tier;
      bestDistance = d;
    }
  }
  return best;
}

/** Half-angle of the D-pad's forward cone (60°): nodes further sideways than this are ignored. */
const CONE_SLOPE = Math.tan(Math.PI / 3);

/** The nearest node ahead of `origin` along `dir` (e.g. `{x: 1, y: 0}` for right), favouring straight ahead. */
export function findDirectionalTarget(
  origin: Point,
  dir: Point,
  targets: readonly NavTarget[],
  excludeId?: string,
): NavTarget | null {
  const length = Math.hypot(dir.x, dir.y);
  if (length === 0) return null;
  const ux = dir.x / length;
  const uy = dir.y / length;
  let best: NavTarget | null = null;
  let bestScore = Infinity;
  for (const target of targets) {
    if (target.id === excludeId) continue;
    const dx = target.x - origin.x;
    const dy = target.y - origin.y;
    const forward = dx * ux + dy * uy;
    if (forward <= 1) continue;
    const sideways = Math.abs(dx * uy - dy * ux);
    if (sideways > forward * CONE_SLOPE) continue;
    const score = forward + 2 * sideways;
    if (score < bestScore) {
      best = target;
      bestScore = score;
    }
  }
  return best;
}

const CYCLE_RANK: Record<NavTargetKind, number> = { bag: 0, order: 1, tip: 2, kitchen: 3, police: 4 };

/**
 * Tab / Shift+Tab order: bags, orders, tips, then bays and the desk, each left to right. While holding a
 * stack (`productId`), its matching orders come first. Wraps at both ends; an unknown `currentId` starts
 * at the first (or, reversed, the last) node.
 */
export function findNextCycleTarget(
  currentId: string | null,
  targets: readonly NavTarget[],
  productId?: string,
  reverse = false,
): NavTarget | null {
  if (targets.length === 0) return null;
  const rank = (target: NavTarget) =>
    productId !== undefined && target.kind === 'order' && !target.held && target.productId === productId
      ? -1
      : CYCLE_RANK[target.kind];
  const sorted = [...targets].sort((a, b) => rank(a) - rank(b) || a.x - b.x || a.y - b.y);
  const index = sorted.findIndex((target) => target.id === currentId);
  if (index < 0) return reverse ? sorted[sorted.length - 1] : sorted[0];
  return sorted[(index + (reverse ? -1 : 1) + sorted.length) % sorted.length];
}

/** The closest tip, or during the Air Force Mug the closest cash bag (tips only if no bag is left). */
export function findNearestCollectible(origin: Point, state: GameState): NavTarget | null {
  const targets = collectTargets(state);
  const pick = (kind: NavTargetKind) => {
    let best: NavTarget | null = null;
    for (const target of targets) {
      if (target.kind !== kind) continue;
      if (!best || distance(origin, target) < distance(origin, best)) best = target;
    }
    return best;
  };
  return state.phase === 'blimp' ? (pick('bag') ?? pick('tip')) : pick('tip');
}
