import { VIEW_WIDTH } from '../engine/constants';
import type { GameEvent, GameState, PickupKind } from '../engine/types';
import { TONIC_UPGRADES } from '../engine/weapons';
import type { MetralhadoresText } from '../i18n/text';
import { perkText } from './tonicPerks';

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
  perks: MetralhadoresText['perks'],
): Omit<PickupSplash, 'key'> | null {
  let got: Omit<PickupSplash, 'key' | 'side'> | null = null;
  for (const event of events) {
    if (event.type !== 'pickup') continue;
    const { name, help } = text[event.kind];
    // A bottle shows what it just gave this friend (the upgrade for their new level).
    const perk =
      event.kind === 'tonic' && !event.full
        ? TONIC_UPGRADES[state.player.characterId][state.player.tonic - 1]
        : undefined;
    const what = event.full ? text.full : perk ? `${perkText(perk, perks)} · ${help}` : help;
    got = { kind: event.kind, text: `${name} · ${what}` };
  }
  if (!got) return null;
  const screenX = state.player.x - state.cameraX;
  return { ...got, side: screenX < VIEW_WIDTH / 2 ? 'right' : 'left' };
}
