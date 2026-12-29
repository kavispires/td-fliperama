import type { BomberId, GameEvent } from '../engine/types';

export interface BomberStats {
  kos: number;
  falls: number;
  bombs: number;
  powerUps: number;
  coins: number;
}

export type MatchStats = Record<BomberId, BomberStats>;

const empty = (): BomberStats => ({ kos: 0, falls: 0, bombs: 0, powerUps: 0, coins: 0 });

export function emptyStats(): MatchStats {
  return { p1: empty(), cpu1: empty(), cpu2: empty(), cpu3: empty() };
}

/** Tallies the match summary numbers from simulation events (the engine keeps no history). */
export function tallyEvents(stats: MatchStats, events: readonly GameEvent[]): MatchStats {
  for (const event of events) {
    switch (event.type) {
      case 'bomber_ko':
        stats[event.bomberId].falls += 1;
        if (event.byId && event.byId !== event.bomberId) stats[event.byId].kos += 1;
        break;
      case 'bomb_placed':
        stats[event.ownerId].bombs += 1;
        break;
      case 'powerup_collected':
        stats[event.bomberId].powerUps += 1;
        break;
      case 'coin_collected':
        stats[event.bomberId].coins += event.value;
        break;
    }
  }
  return stats;
}

/** The player's bombs placed and rivals KO'd in a batch of events (feeds the lifetime per-friend tallies). */
export function playerTally(events: readonly GameEvent[]): { bombs: number; kills: number } {
  let bombs = 0;
  let kills = 0;
  for (const event of events) {
    if (event.type === 'bomb_placed' && event.ownerId === 'p1') bombs += 1;
    else if (event.type === 'bomber_ko' && event.byId === 'p1' && event.bomberId !== 'p1') kills += 1;
  }
  return { bombs, kills };
}
