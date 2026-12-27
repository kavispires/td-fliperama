import { describe, expect, it } from 'vitest';
import { rosterOrder } from './rosterOrder';

const NAMES: Record<string, string> = {
  kavis: 'Kavis',
  astephanie: 'AStephanie',
  bia: 'Bia',
  maris: 'Maris',
  kafladidristemarmaris: 'Kafladidristemarmaris',
};

describe('rosterOrder', () => {
  it('lists unlocked then locked, each alphabetical, with Kafladidristemarmaris last', () => {
    const unlocked = new Set(['maris', 'kafladidristemarmaris', 'bia']);
    const ids = ['kafladidristemarmaris', 'kavis', 'maris', 'astephanie', 'bia'];
    expect(
      rosterOrder(
        ids,
        (id) => NAMES[id],
        (id) => unlocked.has(id),
      ),
    ).toEqual(['bia', 'maris', 'astephanie', 'kavis', 'kafladidristemarmaris']);
  });
});
