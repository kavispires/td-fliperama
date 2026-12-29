import { describe, expect, it } from 'vitest';
import type { DayResult } from '../engine/types';
import { useSessionStore } from './useSessionStore';

describe('useSessionStore', () => {
  it('routes Day 3 straight to the unlock screen with no bonus round', () => {
    const session = useSessionStore.getState();
    session.startCity(4);
    for (const day of [1, 2, 3]) {
      expect(useSessionStore.getState().dayNumber).toBe(day);
      useSessionStore.getState().startDay();
      useSessionStore.getState().finishDay({ total: 100 * day } as DayResult, 'complete');
      expect(useSessionStore.getState().screen).toBe('report');
      useSessionStore.getState().nextDay();
      expect(useSessionStore.getState().screen).toBe(day < 3 ? 'kitchen_setup' : 'unlock');
    }
    expect(useSessionStore.getState().dayResults.map((r) => r.total)).toEqual([100, 200, 300]);
  });
});
