// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { newSave } from '../engine/progress';
import { StatsScreen } from './Stats';

afterEach(cleanup);

describe('StatsScreen', () => {
  it('lists only open friends and counts the caged ones', () => {
    const save = { ...newSave('kavis', 1), stats: { kavis: { kills: 42 }, bia: { kills: 7 } } };
    render(<StatsScreen save={save} onBack={vi.fn()} />);
    expect(screen.getByRole('rowheader', { name: /Kavis/ })).toBeTruthy();
    expect(screen.queryByRole('rowheader', { name: /Bia/ })).toBeNull();
    expect(screen.getAllByText('42')).toHaveLength(2);
    expect(screen.getByText('8 friends still caged')).toBeTruthy();
  });
});
