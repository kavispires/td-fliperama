import { VIEW_WIDTH } from '../engine/constants';
import type { GameEvent, GameState, PickupKind } from '../engine/types';
import type { MetralhadoresText } from '../i18n/text';

export interface PickupSplash {
  key: number;
  kind: PickupKind;
  text: string;
  side: 'left' | 'right';
}

/**
 * The splash for the item just grabbed in this batch of events (the last one wins): its name and what it
 * did, on the half of the screen away from the friend so it never covers them.
 */
export function splashFor(
  events: readonly GameEvent[],
  state: GameState,
  text: MetralhadoresText['pickups'],
): Omit<PickupSplash, 'key'> | null {
  let got: Omit<PickupSplash, 'key' | 'side'> | null = null;
  for (const event of events) {
    if (event.type !== 'pickup') continue;
    const { name, help } = text[event.kind];
    got = { kind: event.kind, text: `${name} · ${event.full ? text.full : help}` };
  }
  if (!got) return null;
  const screenX = state.player.x - state.cameraX;
  return { ...got, side: screenX < VIEW_WIDTH / 2 ? 'right' : 'left' };
}
