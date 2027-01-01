// @vitest-environment jsdom
import { CONTROLS_STORAGE_KEY, setControls } from '@shared/controls';
import { LANGUAGE_STORAGE_KEY } from '@shared/i18n';
import { ROSTER_STORAGE_KEY, setRosterMode } from '@shared/rosterMode';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { activeLook } from '../engine/girls';
import type { HudSnapshot } from '../engine/types';
import { LEGACY_STORAGE_KEYS, STORAGE_KEY, useSaveStore } from '../state/useSaveStore';
import { HowToPlay, PhaseOverlay, TitleScreen } from './Menus';

afterEach(() => {
  cleanup();
  localStorage.removeItem(LANGUAGE_STORAGE_KEY);
  localStorage.removeItem(CONTROLS_STORAGE_KEY);
});

const readyHud: HudSnapshot = {
  mode: 'tour',
  phase: 'ready',
  score: 0,
  lives: 3,
  weapon: 'single',
  hasShield: false,
  stageIndex: 0,
  tourId: 'classic',
  stageCode: '1-01',
  stageName: '',
  timeRemaining: 99,
  comboMultiplier: 1,
  panicLevel: 1,
  panicGauge: 0,
  inDanger: false,
  freezeTimer: 0,
  slowTimer: 0,
};

function renderReady(hud: HudSnapshot = readyHud) {
  render(
    <PhaseOverlay
      hud={hud}
      stageBonus={0}
      newRecord={false}
      onResume={vi.fn()}
      onRetry={vi.fn()}
      onSettings={vi.fn()}
      onMenu={vi.fn()}
    />,
  );
}

describe('ready banner', () => {
  it('calls READY! in English and PREPARE-SE! in Portuguese', () => {
    renderReady();
    expect(screen.getByText('READY!')).toBeTruthy();
    cleanup();

    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'pt');
    renderReady();
    expect(screen.getByText('PREPARE-SE!')).toBeTruthy();
    expect(screen.queryByText('READY!')).toBeNull();
  });
});

describe('pause screen', () => {
  it('lists only the selected controller', () => {
    renderReady({ ...readyHud, phase: 'paused' });
    const fireRow = () => screen.getByText('Fire').closest('tr')?.textContent;
    expect(screen.getByRole('columnheader', { name: 'Keyboard' })).toBeTruthy();
    expect(fireRow()).toBe('FireSpace/Z/J');

    act(() => setControls('xbox'));
    expect(fireRow()).toBe('FireA/X');
    expect(screen.getByRole('img', { name: 'Xbox D-pad' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Xbox left stick' })).toBeTruthy();
    expect(screen.queryByText('Mute')).toBeNull();

    act(() => setControls('touch'));
    expect(fireRow()).toBe('FireFIRE');
    expect(screen.getByText('On-screen arrows')).toBeTruthy();
  });
});

describe('how to play', () => {
  it('explains the selected controller in Portuguese', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'pt');
    setControls('touch');
    // jsdom has no modal dialogs yet.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    render(<HowToPlay onClose={vi.fn()} />);
    expect(screen.getByText('Setas na tela')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Tela de toque' })).toBeTruthy();
    expect(screen.queryByText(/Espaço/)).toBeNull();
  });
});

describe('reset progress', () => {
  it('asks first, then erases scores and stages but keeps sound settings and the outfit', () => {
    for (const key of LEGACY_STORAGE_KEYS)
      localStorage.setItem(key, '{"state":{"furthestStage":4},"version":1}');
    const store = useSaveStore.getState();
    store.reachStage('classic', 4);
    store.recordRun('tour', 12000, undefined, 'classic');
    store.setVolume('musicVolume', 40);
    store.setSkin('shorts');
    const onReset = vi.fn(() => useSaveStore.getState().resetSave());
    render(
      <TitleScreen
        save={useSaveStore.getState()}
        onStart={vi.fn()}
        onDemo={vi.fn()}
        onStats={vi.fn()}
        onHowTo={vi.fn()}
        onSettings={vi.fn()}
        onReset={onReset}
        onGirl={vi.fn()}
        onOutfit={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reset progress' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onReset).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Reset progress' }));
    expect(screen.getByText('Erase scores, unlocked stages and stats?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, reset' }));

    const save = useSaveStore.getState();
    expect(save.furthestStageByTour.classic).toBe(0);
    expect(save.highScores.tour).toBe(0);
    expect(save.highScoresByTour.classic).toBe(0);
    expect(save.musicVolume).toBe(40);
    expect(save.skin).toBe('shorts');
    for (const key of LEGACY_STORAGE_KEYS) expect(localStorage.getItem(key)).toBeNull();
  });
});

describe('save migration', () => {
  it('reads a Bia Pop! save, ahead of an older Pop Rush one, when there is no Girls Pop! save', async () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.setItem('bia-pop:v1', '{"state":{"furthestStage":6},"version":1}');
    localStorage.setItem('pop-rush:v1', '{"state":{"furthestStage":2},"version":1}');
    await useSaveStore.persist.rehydrate();
    expect(useSaveStore.getState().furthestStageByTour.classic).toBe(6);
    useSaveStore.getState().resetSave();
  });
});

describe('outfit picker', () => {
  it('marks the saved outfit and picks the other one', () => {
    const onOutfit = vi.fn();
    render(
      <TitleScreen
        save={{ ...useSaveStore.getState(), skin: 'dress' }}
        onStart={vi.fn()}
        onDemo={vi.fn()}
        onStats={vi.fn()}
        onHowTo={vi.fn()}
        onSettings={vi.fn()}
        onReset={vi.fn()}
        onGirl={vi.fn()}
        onOutfit={onOutfit}
      />,
    );
    expect(screen.queryByRole('group', { name: 'Player' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Dress' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Shorts' }));
    expect(onOutfit).toHaveBeenCalledWith('bia', 'shorts');
  });
});

describe('Extended Roster girls', () => {
  afterEach(() => localStorage.removeItem(ROSTER_STORAGE_KEY));

  it('lets Alessia or Liana play, each with her own outfits', () => {
    setRosterMode('extended');
    const onGirl = vi.fn();
    const onOutfit = vi.fn();
    render(
      <TitleScreen
        save={{ ...useSaveStore.getState(), girl: 'liana', outfits: { alessia: 'jersey', liana: 'dress' } }}
        onStart={vi.fn()}
        onDemo={vi.fn()}
        onStats={vi.fn()}
        onHowTo={vi.fn()}
        onSettings={vi.fn()}
        onReset={vi.fn()}
        onGirl={onGirl}
        onOutfit={onOutfit}
      />,
    );
    expect(screen.getByText('Pop every balloon with Liana')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Liana' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Overalls' }));
    expect(onOutfit).toHaveBeenCalledWith('liana', 'shorts');
    fireEvent.click(screen.getByRole('button', { name: 'Alessia' }));
    expect(onGirl).toHaveBeenCalledWith('alessia');
  });

  it('quietly plays Bia when the Extended Roster is off', () => {
    const save = { girl: 'alessia', skin: 'shorts', outfits: { alessia: 'dress', liana: 'dress' } } as const;
    expect(activeLook(save, 'classic')).toEqual({ girl: 'bia', outfit: 'shorts' });
    expect(activeLook(save, 'extended')).toEqual({ girl: 'alessia', outfit: 'dress' });
  });
});

describe('tours', () => {
  const title = (save: ReturnType<typeof useSaveStore.getState>, onStart = vi.fn()) =>
    render(
      <TitleScreen
        save={save}
        onStart={onStart}
        onDemo={vi.fn()}
        onStats={vi.fn()}
        onHowTo={vi.fn()}
        onSettings={vi.fn()}
        onReset={vi.fn()}
        onGirl={vi.fn()}
        onOutfit={vi.fn()}
      />,
    );

  it('locks the Encore and Superstar Tours until the one before is beaten', () => {
    title({ ...useSaveStore.getState(), completedTours: [] });
    const encore = screen.getByRole('button', { name: /Encore Tour/ }) as HTMLButtonElement;
    expect(encore.disabled).toBe(true);
    expect(screen.getByText('Clear 1-10 to unlock')).toBeTruthy();
    expect(screen.getByText('Clear 2-10 to unlock')).toBeTruthy();
  });

  it('starts the newest unlocked Tour, and its stage buttons jump into it', () => {
    const onStart = vi.fn();
    title(
      {
        ...useSaveStore.getState(),
        completedTours: ['classic'],
        furthestStageByTour: { classic: 9, encore: 2, superstar: 0 },
      },
      onStart,
    );
    expect(screen.getAllByRole('button', { name: 'Encore Tour' })[0].getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Stage 2-03: Wishing Star' }));
    expect(onStart).toHaveBeenCalledWith('tour', 12);
    fireEvent.click(screen.getByRole('button', { name: /^Classic Tour$/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /Classic Tour/ })[1]);
    expect(onStart).toHaveBeenLastCalledWith('tour', 0);
  });

  it('offers the next Tour after a win, with a banner when it was just unlocked', () => {
    const onNextTour = vi.fn();
    render(
      <PhaseOverlay
        hud={{ ...readyHud, phase: 'victory', stageIndex: 9, stageCode: '1-10' }}
        stageBonus={0}
        newRecord={false}
        nextTour="encore"
        justUnlocked
        onNextTour={onNextTour}
        onResume={vi.fn()}
        onRetry={vi.fn()}
        onSettings={vi.fn()}
        onMenu={vi.fn()}
      />,
    );
    expect(screen.getByText('Classic Tour complete!')).toBeTruthy();
    expect(screen.getByText('Next Tour Unlocked!')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Play the Encore Tour' }));
    expect(onNextTour).toHaveBeenCalled();
  });
});
