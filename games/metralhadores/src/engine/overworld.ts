/** The campaign map: one node per stage along the road to Yvolanda's tower (480×360 map space). */
import { isStageUnlocked } from './progress';
import { FINAL_STAGE } from './stages';
import type { SaveData } from './types';

/** Where each stage's node stands (its foot point): the street bottom-left, the tower top-right. */
export const MAP_NODES: readonly { x: number; y: number }[] = [
  { x: 58, y: 318 },
  { x: 160, y: 330 },
  { x: 266, y: 306 },
  { x: 326, y: 320 },
  { x: 384, y: 284 },
  { x: 322, y: 222 },
  { x: 196, y: 214 },
  { x: 112, y: 206 },
  { x: 82, y: 166 },
  { x: 178, y: 100 },
  { x: 282, y: 128 },
  { x: 380, y: 92 },
];

/** The node a step left (-1) or right (+1) leads to: only open stages can be reached. */
export function hopStage(save: SaveData, from: number, dir: -1 | 1): number {
  const to = from + dir;
  return to >= 0 && to <= FINAL_STAGE && isStageUnlocked(save, to) ? to : from;
}

/** The node the map opens on: the newest open stage. */
export function newestStage(save: SaveData): number {
  let node = 0;
  for (let i = 0; i <= FINAL_STAGE; i++) if (isStageUnlocked(save, i)) node = i;
  return node;
}
