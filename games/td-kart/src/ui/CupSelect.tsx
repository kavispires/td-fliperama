import { useLanguage, useTranslation } from '@shared/i18n';
import { Logo, MenuButton, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { Lock, Trophy as TrophyIcon } from 'lucide-react';
import { useState } from 'react';
import {
  bestTime,
  isCcUnlocked,
  isCupOpen,
  isRacerUnlocked,
  isTrackUnlocked,
  type Progress,
  playableCc,
  type Trophy,
  trackOwner,
} from '../engine/progression';
import { BOSS_ID, RACERS } from '../engine/racers';
import { CUP_IDS, CUP_TRACKS, TRACK_IDS } from '../engine/tracks';
import type { CupId, GameMode, RacerId } from '../engine/types';
import { cupName, trackName } from '../i18n/content';
import { tdKartText } from '../i18n/text';
import { CC_CLASSES, type RaceSetup } from '../state/useSaveStore';
import { RacerPicker, StatBars } from './ChooseRacer';
import { formatTime } from './Hud';
import { SheetCell } from './SheetCell';
import { TrackIcon } from './TrackIcon';

const TROPHY_COLORS: Record<Trophy, string> = { gold: '#facc15', silver: '#e2e8f0', bronze: '#d97706' };

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  locked,
  hintId,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
  /** Options shown with a lock and disabled. */
  locked?: (option: T) => boolean;
  hintId?: string;
}) {
  return (
    <fieldset className="flex flex-wrap items-center justify-center gap-2">
      <legend className="sr-only">{label}</legend>
      <span aria-hidden="true" className="text-sm text-white/70">
        {label}
      </span>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          disabled={locked?.(option)}
          aria-describedby={locked?.(option) ? hintId : undefined}
          onClick={() => onChange(option)}
          className={clsx(
            'inline-flex items-center gap-1 rounded-lg border px-3 py-1 font-display text-sm font-black focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-45',
            option === value
              ? 'border-accent bg-accent text-ink'
              : 'border-white/20 bg-white/10 text-white hover:bg-white/20',
          )}
        >
          {locked?.(option) && <Lock className="size-3.5" aria-hidden="true" />}
          {option}
        </button>
      ))}
    </fieldset>
  );
}

function CupCard({
  cup,
  progress,
  selected,
  onPick,
}: {
  cup: CupId;
  progress: Progress;
  selected: boolean;
  onPick: () => void;
}) {
  const language = useLanguage();
  const t = useTranslation(tdKartText).setup;
  const open = isCupOpen(progress, cup);
  return (
    <button
      type="button"
      disabled={!open}
      aria-pressed={selected}
      onClick={onPick}
      className={clsx(
        'flex flex-col gap-1 rounded-2xl border p-3 text-left text-white transition focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-50',
        selected ? 'border-accent bg-accent/20' : 'border-white/10 bg-white/5 enabled:hover:border-accent/70',
        cup === 'rainbow' && 'bg-[linear-gradient(120deg,#ef444433,#f59e0b33,#22c55e33,#3b82f633,#a855f733)]',
      )}
    >
      <span className="flex items-center justify-between gap-2 font-display text-lg font-black">
        {cupName(cup, language)}
        {!open && <Lock className="size-4" aria-hidden="true" />}
      </span>
      <ul className="flex flex-col gap-1 text-xs text-white/75">
        {CUP_TRACKS[cup].map((id) => (
          <li key={id} className="flex items-center gap-1.5">
            <TrackIcon id={id} className="size-7 rounded-md" />
            {trackName(id, language)}
          </li>
        ))}
      </ul>
      {cup !== 'rainbow' && (
        <span className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
          {CC_CLASSES.map((cc) => {
            const trophy = progress.cupTrophies[`${cup}_${cc}`];
            return (
              <span key={cc} className="flex items-center gap-0.5 text-[0.625rem] text-white/60">
                <TrophyIcon
                  className="size-3.5"
                  aria-label={trophy ? `${cc}: ${t.trophy[trophy]}` : undefined}
                  aria-hidden={trophy ? undefined : true}
                  style={{ color: trophy ? TROPHY_COLORS[trophy] : 'rgb(255 255 255 / 0.2)' }}
                />
                {cc}
              </span>
            );
          })}
        </span>
      )}
    </button>
  );
}

/** Course grid for Single Race and Time Trial; courses unlock with their owner. */
function CoursePicker({
  progress,
  value,
  onPick,
}: {
  progress: Progress;
  value: RaceSetup['trackId'];
  onPick: (id: RaceSetup['trackId']) => void;
}) {
  const language = useLanguage();
  const t = useTranslation(tdKartText).setup;
  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:grid-cols-5">
      {TRACK_IDS.map((id) => {
        const open = isTrackUnlocked(progress, id);
        const ownerId = trackOwner(id, progress.rosterMode);
        const owner = ownerId ? t.owner(RACERS[ownerId].name) : t.noOwner;
        const locked = ownerId ? t.lockedCourse : t.lockedUnowned;
        return (
          <button
            key={id}
            type="button"
            disabled={!open}
            aria-pressed={id === value}
            title={open ? undefined : locked}
            onClick={() => onPick(id)}
            className={clsx(
              'flex flex-col items-center gap-1 rounded-xl border p-2 text-center text-white focus-visible:outline-2 focus-visible:outline-accent-bright disabled:cursor-not-allowed disabled:opacity-60',
              id === value
                ? 'border-accent bg-accent/20'
                : 'border-white/10 bg-white/5 enabled:hover:border-accent/70',
            )}
          >
            <TrackIcon id={id} locked={!open} className="aspect-square w-full max-w-20" />
            <span className="flex items-center gap-1 font-display text-sm leading-tight font-black">
              {!open && <Lock className="size-3 shrink-0" aria-hidden="true" />}
              {open ? trackName(id, language) : '???'}
            </span>
            <span className="text-[0.6875rem] text-white/60">{open ? owner : locked}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The selected racer, large: portrait, name, home course and stats. */
function RacerProfile({ id }: { id: RacerId }) {
  const language = useLanguage();
  const t = useTranslation(tdKartText).setup;
  const racer = RACERS[id];
  return (
    <aside
      aria-live="polite"
      className="flex w-full flex-col items-center gap-3 rounded-2xl border border-white/10 bg-black/30 p-4 sm:sticky sm:top-4 sm:w-60 sm:shrink-0"
    >
      <span
        className="block aspect-square w-40 overflow-hidden rounded-2xl"
        style={{ background: `linear-gradient(160deg, ${racer.primaryColor}55, ${racer.secondaryColor}88)` }}
      >
        <SheetCell sheet={{ kind: 'racer', id }} frame="portrait_happy" className="size-full" />
      </span>
      <span className="font-display text-2xl font-black">{racer.name}</span>
      <span className="text-center text-xs text-white/65">
        {t.home(trackName(racer.homeTrack, language))}
      </span>
      <StatBars id={id} className="w-full text-xs" />
    </aside>
  );
}

/**
 * The pre-race screens for every mode. Step 1: the racer (3-wide profile grid, stats on the right). Step 2:
 * cup (Grand Prix, with the Rainbow Showdown as a 4th card), course (Single Race / Time Trial) or the boss
 * briefing, then engine class and options.
 */
export function CupSelect({
  mode,
  setup,
  progress,
  onChange,
  onMode,
  onStart,
  onBack,
}: {
  mode: GameMode;
  setup: RaceSetup & { racer: NonNullable<RaceSetup['racer']> };
  progress: Progress;
  onChange: (setup: Partial<RaceSetup>) => void;
  onMode: (mode: GameMode) => void;
  onStart: () => void;
  onBack: () => void;
}) {
  const t = useTranslation(tdKartText).setup;
  const best = mode === 'time_trial' ? bestTime(progress, setup.trackId, setup.cc) : null;
  const trackOpen = isTrackUnlocked(progress, setup.trackId);
  const canStart = mode === 'grand_prix' || mode === 'boss_showdown' || trackOpen;
  const [step, setStep] = useState<'racer' | 'race'>('racer');
  if (step === 'racer') {
    return (
      <Screen className="gap-4">
        <Logo small>{t.titles[mode]}</Logo>
        <h2 className="font-display text-xl font-black text-white">{t.chooseRacer}</h2>
        <section
          className="flex w-full max-w-4xl flex-col-reverse items-start gap-4 sm:flex-row"
          aria-label={t.racer}
        >
          <RacerPicker
            value={setup.racer}
            isUnlocked={(id) => isRacerUnlocked(progress, id)}
            onPick={(racer) => onChange({ racer })}
          />
          <RacerProfile id={setup.racer} />
        </section>
        <div className="flex gap-3">
          <MenuButton back onClick={onBack} icon="back">
            {t.back}
          </MenuButton>
          <MenuButton icon="next" primary autoFocus onClick={() => setStep('race')}>
            {t.next}
          </MenuButton>
        </div>
      </Screen>
    );
  }
  return (
    <Screen className="gap-4">
      <Logo small>{t.titles[mode]}</Logo>
      <div className="flex items-center gap-2 rounded-full bg-black/30 py-1 pr-4 pl-1">
        <span
          className="block size-9 overflow-hidden rounded-full"
          style={{
            background: `linear-gradient(160deg, ${RACERS[setup.racer].primaryColor}55, ${RACERS[setup.racer].secondaryColor}88)`,
          }}
        >
          <SheetCell
            sheet={{ kind: 'racer', id: setup.racer }}
            frame="portrait_happy"
            className="size-full"
          />
        </span>
        <span className="font-display font-black">{RACERS[setup.racer].name}</span>
      </div>

      {mode === 'grand_prix' && (
        <section className="grid w-full grid-cols-2 gap-2 sm:grid-cols-5" aria-label={t.cup}>
          {CUP_IDS.map((cup) => (
            <CupCard
              key={cup}
              cup={cup}
              progress={progress}
              selected={cup === setup.cup}
              onPick={() => (cup === 'rainbow' ? onMode('boss_showdown') : onChange({ cup }))}
            />
          ))}
        </section>
      )}

      {(mode === 'single_race' || mode === 'time_trial') && (
        <section className="w-full" aria-label={t.course}>
          <CoursePicker
            progress={progress}
            value={setup.trackId}
            onPick={(trackId) => onChange({ trackId })}
          />
        </section>
      )}

      {mode === 'boss_showdown' && (
        <section className="flex max-w-xl flex-col items-center gap-2 text-center text-white/80">
          <p>{t.bossIntro(RACERS[BOSS_ID].name)}</p>
          {progress.rainbow8KartUnlocked && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={setup.rainbow8}
                onChange={(event) => onChange({ rainbow8: event.currentTarget.checked })}
                aria-describedby="eight-kart-hint"
                className="accent-accent"
              />
              {t.eightKart}
            </label>
          )}
          {progress.rainbow8KartUnlocked && (
            <p id="eight-kart-hint" className="text-xs text-white/60">
              {t.eightKartHint}
            </p>
          )}
        </section>
      )}

      <Segmented
        label={t.engineClass}
        value={playableCc(progress, setup.cc)}
        options={CC_CLASSES}
        onChange={(cc) => onChange({ cc })}
        locked={(cc) => !isCcUnlocked(progress, cc)}
        hintId="cc-locked-hint"
      />
      {!isCcUnlocked(progress, '200cc') && (
        <p id="cc-locked-hint" className="-mt-2 text-xs text-white/60">
          {t.ccLocked}
        </p>
      )}

      {mode === 'single_race' && (
        <label
          className="flex cursor-pointer items-center gap-2 text-sm text-white/85"
          title={t.equalStatsHint}
        >
          <input
            type="checkbox"
            checked={setup.equalStats}
            onChange={(event) => onChange({ equalStats: event.currentTarget.checked })}
            className="accent-accent"
          />
          {t.equalStats}
        </label>
      )}
      {mode === 'time_trial' && (
        <div className="text-center text-sm text-white/75">
          <p>{best ? t.best(formatTime(best.lap), formatTime(best.total)) : t.noBest}</p>
          <p className="text-xs text-white/55">{t.trialHint}</p>
        </div>
      )}

      <div className="flex gap-3">
        <MenuButton icon="back" back onClick={() => setStep('racer')}>
          {t.back}
        </MenuButton>
        <MenuButton primary autoFocus disabled={!canStart} onClick={onStart} icon="play">
          {t.start}
        </MenuButton>
      </div>
    </Screen>
  );
}
