import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { CONTROLS_STORAGE_KEY } from '@shared/controls';
import { LANGUAGE_STORAGE_KEY } from '@shared/i18n';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import packageJson from '../package.json';
import { games, gameTitle } from './games';
import { Hub } from './Hub';

vi.mock('@shared/hardRefresh', () => ({ hardRefresh: vi.fn(() => Promise.resolve()) }));

afterEach(() => localStorage.clear());

describe('Hub', () => {
  it('switches every card to Portuguese with the flag and remembers it', () => {
    const { unmount } = render(<Hub />);
    expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Português (Brasil)' }));

    const tdFight = screen.getByRole('link', { name: /^TD Fight\b/ });
    expect(within(tdFight).getByText('Um jogador')).toBeVisible();
    expect(within(tdFight).getByText('Jogar')).toBeVisible();
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('pt');
    expect(document.documentElement.lang).toBe('pt-BR');

    unmount();
    render(<Hub />);
    expect(screen.getByRole('button', { name: 'Português (Brasil)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('Inspirado em Super Pang')).toBeVisible();
  });

  it('distinguishes the remakes from their inspirations', () => {
    render(<Hub />);

    const biaPop = screen.getByRole('link', { name: /^Girls Pop!/ });
    expect(within(biaPop).getByText('Inspired by Super Pang')).toBeVisible();
    expect(biaPop).toHaveAttribute('href', '/games/girls-pop/');
  });

  it('shows the TD Fight poster on a single-player card', () => {
    const { container } = render(<Hub />);

    const tdFight = screen.getByRole('link', { name: /^TD Fight\b/ });
    expect(container.querySelector('img[src="/td-fight/poster.jpg"]')).not.toBeNull();
    expect(tdFight).toContainElement(container.querySelector('img[src="/td-fight/poster.jpg"]'));
    expect(within(tdFight).getByText('Single player')).toBeVisible();
    expect(within(tdFight).getByText(/^A single-player fighting ladder:/)).toBeVisible();
    expect(within(tdFight).queryByText('Local 2P')).toBeNull();
  });

  it('lists every visible game in a random order on each visit', () => {
    const visible = [
      'Boss Battles',
      'Escravos de Jó National League',
      'Girls Pop!',
      'Kabum!',
      'Metralhadores Turbo',
      'Rolimã Express',
      'TD Fight',
      'TD Kart',
    ];
    const random = vi.spyOn(Math, 'random');
    random.mockReturnValue(0);
    const first = render(<Hub />);
    const titlesA = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    first.unmount();
    random.mockReturnValue(0.99);
    render(<Hub />);
    const titlesB = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    random.mockRestore();
    expect([...titlesA].sort()).toEqual(visible);
    expect([...titlesB].sort()).toEqual(visible);
    expect(titlesA).not.toEqual(titlesB);
  });

  it('registers every game folder and links each visible one', () => {
    const folders = readdirSync(resolve(import.meta.dirname, '../games'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(games.map((game) => game.id).sort()).toEqual(folders);

    render(<Hub />);
    for (const game of games) {
      const link = screen.queryByRole('link', { name: new RegExp(gameTitle(game, 'en')) });
      if (game.hidden) expect(link).toBeNull();
      else expect(link).toHaveAttribute('href', `/games/${game.id}/`);
    }
  });

  it('names a translated game in each language', () => {
    const flaviane = games.find((game) => game.id === 'flaviane-mugs');
    if (!flaviane) throw new Error('flaviane-mugs is not registered');
    expect(gameTitle(flaviane, 'en')).toBe('Flaviane Mugs');
    expect(gameTitle(flaviane, 'pt')).toBe('Xícaras Flaviane');
  });
});

describe('campaign progress', () => {
  const persist = (key: string, state: unknown) =>
    localStorage.setItem(key, JSON.stringify({ state, version: 1 }));

  it('shows a progress bar only for games with progress, and a check once beaten', () => {
    persist('kabum:v1', { campaign: { cleared: 5 } });
    persist('metralhadores:v1', { save: { clearedStages: [11] } });
    render(<Hub />);
    const bars = screen.getAllByRole('progressbar');
    expect(bars).toHaveLength(2);
    const partial = screen.getByRole('progressbar', { name: 'Campaign progress' });
    expect(partial.getAttribute('aria-valuenow')).toBe('25');
    expect(within(partial.closest('a') as HTMLElement).getByText('25%')).toBeTruthy();
    const done = screen.getByRole('progressbar', { name: 'Campaign complete' });
    expect(done.getAttribute('aria-valuenow')).toBe('100');
  });

  it('refreshes when the player comes back from a game', () => {
    render(<Hub />);
    expect(screen.queryByRole('progressbar')).toBeNull();
    persist('kabum:v1', { campaign: { cleared: 10 } });
    act(() => {
      window.dispatchEvent(new Event('pageshow'));
    });
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('50');
  });
});

describe('install button', () => {
  it('hands over the browser install prompt', async () => {
    render(<Hub />);
    expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();

    const prompt = vi.fn(async () => {});
    const event = Object.assign(new Event('beforeinstallprompt'), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });
    act(() => {
      window.dispatchEvent(event);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Install app' }));
    });

    expect(prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: 'Install app' })).toBeNull();
  });

  it('shows Add to Home Screen steps on iPhone, in Portuguese too', () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    );
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'pt');
    render(<Hub />);

    fireEvent.click(screen.getByRole('button', { name: 'Instalar app' }));
    const steps = screen.getByRole('dialog', { name: 'Instale no seu iPhone ou iPad' });
    expect(within(steps).getByText('Escolha “Adicionar à Tela de Início”.')).toBeVisible();
  });
});

describe('controls picker', () => {
  it('picks the controller next to the flags and remembers it, in both languages', () => {
    const { unmount } = render(<Hub />);
    expect(screen.getByRole('button', { name: 'Keyboard' })).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Xbox controller' }));
    expect(screen.getByRole('button', { name: 'Xbox controller' })).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem(CONTROLS_STORAGE_KEY)).toBe('xbox');

    unmount();
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'pt');
    render(<Hub />);
    expect(screen.getByRole('button', { name: 'Controle de Xbox' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Tela de toque' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows the build version and hard-refreshes on demand', async () => {
    const { hardRefresh } = await import('@shared/hardRefresh');
    render(<Hub />);
    expect(screen.getByText(`Version ${packageJson.version}`)).toBeVisible();
    const button = screen.getByRole('button', { name: 'Force refresh' });
    fireEvent.click(button);
    expect(hardRefresh).toHaveBeenCalledTimes(1);
    expect(button).toBeDisabled();
  });

  it('bumps the minor version at least once per game on the hub', () => {
    // 2.0.0 (the Extended Roster) shipped with 7 games on the hub; adding (or unhiding) one bumps the minor
    // version, and so can a big relaunch (2.1.0: Metralhadores Turbo).
    const [major, minor] = packageJson.version.split('.').map(Number);
    expect(major).toBe(2);
    expect(minor).toBeGreaterThanOrEqual(games.filter((game) => !game.hidden).length - 7);
  });
});
