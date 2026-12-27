import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RosterGuard } from './RosterGuard';
import { RosterToggle } from './RosterToggle';
import {
  extendedRoster,
  getRosterMode,
  isExtendedCharacter,
  ROSTER_STORAGE_KEY,
  rosterFilter,
  savedRosterMode,
  setRosterMode,
} from './rosterMode';

beforeEach(() => {
  extendedRoster.available = true;
});
afterEach(() => {
  extendedRoster.available = false;
  localStorage.clear();
});

describe('roster mode', () => {
  it('defaults to classic and remembers the hub switch', () => {
    expect(getRosterMode()).toBe('classic');
    setRosterMode('extended');
    expect(localStorage.getItem(ROSTER_STORAGE_KEY)).toBe('true');
    expect(getRosterMode()).toBe('extended');
  });

  it('treats old saves without a mode as classic', () => {
    expect(savedRosterMode(undefined)).toBe('classic');
    expect(savedRosterMode('junk')).toBe('classic');
    expect(savedRosterMode('extended')).toBe('extended');
  });

  it('hides the extended friends in classic', () => {
    const ids = ['bia', 'alessia', 'kavis', 'liana', 'mateus'] as const;
    expect(rosterFilter(ids, 'classic')).toEqual(['bia', 'kavis']);
    expect(rosterFilter(ids, 'extended')).toEqual([...ids]);
    expect(isExtendedCharacter('mateus')).toBe(true);
    expect(isExtendedCharacter('bia')).toBe(false);
  });

  it('flips from the hub toggle', () => {
    render(<RosterToggle />);
    const toggle = screen.getByRole('switch');
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);
    expect(getRosterMode()).toBe('extended');
    expect(toggle.getAttribute('aria-checked')).toBe('true');
  });

  it('locks the switch while unavailable, leaving each player in the mode they had', () => {
    extendedRoster.available = false;
    const { unmount } = render(<RosterToggle />);
    let toggle = screen.getByRole('switch') as HTMLButtonElement;
    expect(toggle.disabled).toBe(true);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    unmount();

    localStorage.setItem(ROSTER_STORAGE_KEY, 'true');
    expect(getRosterMode()).toBe('extended');
    render(<RosterToggle />);
    toggle = screen.getByRole('switch') as HTMLButtonElement;
    expect(toggle.disabled).toBe(true);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
  });
});

describe('roster guard', () => {
  it('lets a matching save straight through', () => {
    const onReset = vi.fn();
    render(
      <RosterGuard savedMode={undefined} hasProgress onReset={onReset}>
        <p>game</p>
      </RosterGuard>,
    );
    expect(screen.getByText('game')).toBeTruthy();
    expect(onReset).not.toHaveBeenCalled();
  });

  it('just retags a save from the other mode that has no progress', () => {
    setRosterMode('extended');
    const onReset = vi.fn();
    render(
      <RosterGuard savedMode="classic" hasProgress={false} onReset={onReset}>
        <p>game</p>
      </RosterGuard>,
    );
    expect(screen.getByText('game')).toBeTruthy();
    expect(onReset).toHaveBeenCalledWith('extended');
  });

  it('asks before resetting progress made in the other mode', async () => {
    setRosterMode('extended');
    const onReset = vi.fn();
    vi.useFakeTimers();
    render(
      <RosterGuard savedMode={undefined} hasProgress onReset={onReset}>
        <p>game</p>
      </RosterGuard>,
    );
    expect(screen.queryByText('game')).toBeNull();
    act(() => vi.advanceTimersByTime(500));
    vi.useRealTimers();
    fireEvent.click(screen.getByText('Continue and reset'));
    expect(onReset).toHaveBeenCalledWith('extended');
  });
});
