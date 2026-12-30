/**
 * Drop-in coaster-car sheets (`assets/cars/<id>.png`, see that folder's README): 3 equal 3:2 cells side by
 * side (seat backs, body, wheel). Each sheet replaces the procedural car on its own.
 */
import { loadedImage } from '@shared/preload';

export type CarSheetId = 'player' | 'golden' | `rival_${1 | 2 | 3 | 4 | 5}`;

export const CAR_SHEET_IDS: readonly CarSheetId[] = [
  'player',
  'golden',
  'rival_1',
  'rival_2',
  'rival_3',
  'rival_4',
  'rival_5',
];

const SHEETS = import.meta.glob('../../assets/cars/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Drop-in car sheets, preloaded behind the loading screen. */
export const CAR_SPRITE_URLS: readonly string[] = Object.values(SHEETS);

export function carSheetFor(id: CarSheetId): HTMLImageElement | undefined {
  const url = SHEETS[`../../assets/cars/${id}.png`];
  return url ? loadedImage(url) : undefined;
}
