// @vitest-environment jsdom
import { PAD_BACK_EVENT } from '@shared/useGamepadMenu';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newSave } from '../engine/progress';
import { TrophyRoom } from './TrophyRoom';

afterEach(cleanup);
beforeEach(() => {
  window.matchMedia ??= vi.fn().mockReturnValue({ matches: true }) as never;
  Element.prototype.scrollIntoView ??= vi.fn();
});

describe('TrophyRoom', () => {
  it('opening a card focuses Add to horde, and B there returns to the card', () => {
    const save = { ...newSave('kavis', 1), kills: { cervejego: 3 } };
    const onBack = vi.fn();
    render(<TrophyRoom save={save} picked={[]} onPick={vi.fn()} onFight={vi.fn()} onBack={onBack} />);
    const card = screen.getByRole('button', { name: 'Brewbat' });
    fireEvent.click(card);
    const add = screen.getByRole('button', { name: /add to horde/i });
    expect(document.activeElement).toBe(add);

    const back = new Event(PAD_BACK_EVENT, { bubbles: true, cancelable: true });
    add.dispatchEvent(back);
    expect(back.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(card);

    const elsewhere = new Event(PAD_BACK_EVENT, { bubbles: true, cancelable: true });
    card.dispatchEvent(elsewhere);
    expect(elsewhere.defaultPrevented).toBe(false);
  });
});
