import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEMO_GRACE_MS } from '../demo';
import { CreditsRoll, GameEnding } from './Ending';

afterEach(() => vi.restoreAllMocks());

function mockClock() {
  const clock = { now: 1000 };
  vi.spyOn(performance, 'now').mockImplementation(() => clock.now);
  return clock;
}

describe('CreditsRoll', () => {
  it('rolls the credits, skips to the thanks card on a press, then finishes on the next press', () => {
    const clock = mockClock();
    const onDone = vi.fn();
    render(<CreditsRoll onDone={onDone} />);

    expect(screen.getByText('Directed by')).toBeTruthy();
    expect(screen.getByText('Kavis Pires', { selector: 'p' })).toBeTruthy();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Lola',
      'Louis',
      'Nicolas',
      'Nova',
      'Thor',
    ]);
    expect(screen.getByText('Yves')).toBeTruthy();
    expect(screen.getByText('Beatriz')).toBeTruthy();
    expect(screen.getByText('Eric')).toBeTruthy();

    // The press that opened the credits doesn't skip them.
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.queryByText('Thanks for playing!')).toBeNull();

    clock.now += DEMO_GRACE_MS;
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(screen.getByText('Thanks for playing!')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();

    clock.now += DEMO_GRACE_MS;
    fireEvent.pointerDown(window);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});

describe('GameEnding', () => {
  it('congratulates first, then rolls the credits', () => {
    mockClock();
    render(
      <GameEnding onDone={vi.fn()}>
        <p>You won the cup!</p>
      </GameEnding>,
    );
    expect(screen.getByText('Congratulations!')).toBeTruthy();
    expect(screen.getByText('You won the cup!')).toBeTruthy();
    expect(screen.queryByTestId('credits-roll')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Credits' }));
    expect(screen.getByTestId('credits-roll')).toBeTruthy();
  });
});
