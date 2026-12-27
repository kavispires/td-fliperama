import { describe, expect, it } from 'vitest';
import { ALL_REGULAR_IDS, FINAL_BOSS_ID, REGULAR_IDS } from './characters';
import {
  applyClear,
  FINAL_NODE,
  hopNode,
  isNodeCleared,
  isNodeUnlocked,
  newSave,
  nextNode,
  nodeBoss,
  nodeCount,
  nodeLinks,
  playableIds,
  sanitizeSave,
  shuffledBossOrder,
} from './overworld';
import type { SaveData } from './types';

function clearAll(save: SaveData): SaveData {
  let next = save;
  for (const id of save.bossOrder) next = applyClear(next, id, false).save;
  return next;
}

describe('overworld', () => {
  it('shuffles the other eight friends, deterministically per seed', () => {
    const order = shuffledBossOrder('kavis', 7);
    expect(order).toHaveLength(8);
    expect(order).not.toContain('kavis');
    expect(new Set(order).size).toBe(8);
    expect(shuffledBossOrder('kavis', 7)).toEqual(order);
    const orders = new Set([1, 2, 3, 4, 5].map((seed) => shuffledBossOrder('kavis', seed).join()));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('unlocks nodes in order and the castle only after all eight', () => {
    let save = newSave('bia', 3);
    expect(isNodeUnlocked(save, 0)).toBe(true);
    expect(isNodeUnlocked(save, 1)).toBe(false);
    expect(nodeBoss(save, FINAL_NODE)).toBe(FINAL_BOSS_ID);
    save = applyClear(save, save.bossOrder[0], true).save;
    expect(isNodeUnlocked(save, 1)).toBe(true);
    expect(nextNode(save)).toBe(1);
    expect(hopNode(save, 1, 1)).toBe(1);
    expect(hopNode(save, 1, -1)).toBe(0);
    expect(isNodeUnlocked(save, FINAL_NODE)).toBe(false);
    save = clearAll(save);
    expect(isNodeUnlocked(save, FINAL_NODE)).toBe(true);
    expect(nextNode(save)).toBe(FINAL_NODE);
  });

  it('recruits beaten friends, awards No-Hit stars once and completes the game', () => {
    const save = newSave('bia', 3);
    const first = applyClear(save, save.bossOrder[0], true);
    expect(first.recruited).toBe(save.bossOrder[0]);
    expect(first.newStar).toBe(true);
    const again = applyClear(first.save, save.bossOrder[0], true);
    expect(again.recruited).toBeNull();
    expect(again.newStar).toBe(false);
    const all = clearAll(first.save);
    expect(playableIds(all)).toHaveLength(9);
    const done = applyClear({ ...all, finalBossCheckpointPhase4: true }, FINAL_BOSS_ID, false);
    expect(done.gameComplete).toBe(true);
    expect(done.recruited).toBe(FINAL_BOSS_ID);
    expect(done.save.finalBossCheckpointPhase4).toBe(false);
    expect(playableIds(done.save)).toContain(FINAL_BOSS_ID);
  });

  it('Party Mode unlocks every node and all regular heroes', () => {
    const save = newSave('drica', 1, true);
    for (let i = 0; i <= FINAL_NODE; i++) expect(isNodeUnlocked(save, i)).toBe(true);
    expect(playableIds(save)).toEqual(expect.arrayContaining([...REGULAR_IDS]));
    expect(playableIds(save)).not.toContain(FINAL_BOSS_ID);
  });
});

describe('extended overworld', () => {
  const clearNode = (save: SaveData, node: number) =>
    applyClear(save, nodeBoss(save, node) ?? FINAL_BOSS_ID, false).save;

  it('shuffles the other eleven friends onto 12 nodes', () => {
    const save = newSave('mateus', 5, false, 'extended');
    expect(nodeCount(save)).toBe(12);
    expect(save.bossOrder).toHaveLength(11);
    expect(new Set(save.bossOrder)).toEqual(new Set(ALL_REGULAR_IDS.filter((id) => id !== 'mateus')));
    expect(nodeBoss(save, FINAL_NODE)).toBe(FINAL_BOSS_ID);
    expect([9, 10, 11].map((n) => nodeBoss(save, n))).toEqual(save.bossOrder.slice(8));
    expect(nodeLinks(save)).toEqual(
      expect.arrayContaining([
        [1, 9],
        [9, 3],
        [3, 10],
        [10, 5],
        [5, 11],
        [11, 7],
      ]),
    );
  });

  it('either side of a fork opens the next node; the other side stays clearable', () => {
    let save = newSave('liana', 2, false, 'extended');
    save = clearNode(save, 0);
    expect(isNodeUnlocked(save, 9)).toBe(false);
    save = clearNode(save, 1);
    expect(isNodeUnlocked(save, 2)).toBe(true);
    expect(isNodeUnlocked(save, 9)).toBe(true);
    expect(isNodeUnlocked(save, 3)).toBe(false);
    save = clearNode(save, 9);
    expect(isNodeUnlocked(save, 3)).toBe(true);
    expect(isNodeUnlocked(save, 10)).toBe(false);
    expect(nextNode(save)).toBe(3);
    expect(hopNode(save, 9, -1)).toBe(2);
    expect(hopNode(save, 9, 1)).toBe(3);
    save = clearNode(save, 2);
    expect(isNodeCleared(save, 2) && isNodeCleared(save, 9)).toBe(true);
    expect(nextNode(save)).toBe(3);
  });

  it('opens the castle with one side of each fork, then leaves the rest to clear', () => {
    let save = newSave('bia', 8, false, 'extended');
    for (const node of [0, 1, 2, 3, 10, 5, 6]) save = clearNode(save, node);
    expect(isNodeUnlocked(save, FINAL_NODE)).toBe(false);
    save = clearNode(save, 7);
    expect(isNodeUnlocked(save, FINAL_NODE)).toBe(true);
    expect(nextNode(save)).toBe(FINAL_NODE);
    save = applyClear(save, FINAL_BOSS_ID, false).save;
    expect(nextNode(save)).toBe(9);
    for (const node of [9, 4]) expect(isNodeUnlocked(save, node)).toBe(true);
    expect(isNodeUnlocked(save, 11)).toBe(true);
    for (const node of [9, 4, 11]) save = clearNode(save, node);
    expect(playableIds(save)).toHaveLength(13);
  });

  it('keeps classic saves on the 9-node path', () => {
    const save = newSave('bia', 8);
    expect(save.rosterMode).toBe('classic');
    expect(nodeCount(save)).toBe(9);
    expect(isNodeUnlocked(save, 9)).toBe(false);
    expect(nodeLinks(save)).toHaveLength(8);
    expect(hopNode(save, 2, 1)).toBe(2);
  });

  it('Party Mode opens the active roster only', () => {
    expect(playableIds(newSave('drica', 1, true))).not.toContain('alessia');
    expect(playableIds(newSave('drica', 1, true, 'extended'))).toEqual(
      expect.arrayContaining([...ALL_REGULAR_IDS]),
    );
  });
});

describe('save merge', () => {
  it('round-trips a valid save', () => {
    const save = applyClear(newSave('maris', 9), shuffledBossOrder('maris', 9)[0], true).save;
    expect(sanitizeSave(JSON.parse(JSON.stringify(save)))).toEqual(save);
  });

  it('round-trips an Extended save and drops extended friends from a classic one', () => {
    const save = applyClear(
      newSave('alessia', 4, false, 'extended'),
      shuffledBossOrder('alessia', 4, 'extended')[0],
      true,
    ).save;
    const loaded = sanitizeSave(JSON.parse(JSON.stringify(save)));
    expect(loaded).toEqual({ ...save, unlockedIds: expect.arrayContaining(save.unlockedIds) });
    expect(loaded.unlockedIds).toHaveLength(2);
    expect(sanitizeSave({ ...save, rosterMode: undefined }).starterId).toBeNull();
  });

  it('falls back to an empty save for garbage', () => {
    for (const raw of [null, 3, 'x', [], { starterId: 'nobody' }]) {
      expect(sanitizeSave(raw).starterId).toBeNull();
      expect(sanitizeSave(raw).bossOrder).toEqual([]);
    }
  });

  it('repairs broken orders, unknown ids and impossible flags', () => {
    const fixed = sanitizeSave({
      starterId: 'kavis',
      bossOrder: ['bia', 'bia', 'kavis', 'ghost'],
      unlockedIds: ['kavis', 'bia', FINAL_BOSS_ID, 'ghost'],
      clearedBossIds: ['bia', 'kavis'],
      noHitBossIds: ['bia', 'drica'],
      activeHeroId: FINAL_BOSS_ID,
      bossDefeated: false,
    });
    expect(fixed.bossOrder).toHaveLength(8);
    expect(new Set(fixed.bossOrder).size).toBe(8);
    expect(fixed.bossOrder[0]).toBe('bia');
    expect(fixed.unlockedIds).toEqual(expect.arrayContaining(['kavis', 'bia']));
    expect(fixed.unlockedIds).not.toContain(FINAL_BOSS_ID);
    expect(fixed.clearedBossIds).toEqual(['bia']);
    expect(fixed.noHitBossIds).toEqual(['bia']);
    expect(fixed.activeHeroId).toBe('kavis');
  });
});
