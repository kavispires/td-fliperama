import { type Language, useLanguage, useTranslation } from '@shared/i18n';
import type { RosterMode } from '@shared/rosterMode';
import { rosterOrder } from '@shared/rosterOrder';
import { ButtonPrompt, ControlsLine } from '@shared/ui/controls';
import { MenuButton, Overlay, Screen, TitleBackdrop, TitleExtras } from '@shared/ui/kit';
import clsx from 'clsx';
import {
  BarChart3,
  Check,
  Coins,
  Dice5,
  Infinity as InfinityIcon,
  Lock,
  Map as MapIcon,
  Trophy,
} from 'lucide-react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { CHARACTERS, friendIds, RIDERS, ROLE_IDS, SECRET_RIDER } from '../engine/characters';
import { GOLDEN_CAR_STAMPS, LETTERS, STAMPS_PER_RIDE } from '../engine/constants';
import { getLevel, LEVEL_IDS, LEVELS } from '../engine/levels';
import { THEME_IDS, THEMES } from '../engine/themes';
import type {
  EndlessResult,
  EnemyKind,
  FailCause,
  FriendId,
  LevelId,
  PowerUpId,
  RideResult,
  RiderId,
  ThemeId,
} from '../engine/types';
import { availableFriends, playablePair } from '../engine/unlocks';
import {
  gimmickText,
  parkName,
  rideName,
  riderPerkText,
  rolePerkText,
  roleText,
  twistText,
} from '../i18n/content';
import { TEXT } from '../i18n/text';
import { ENEMY_COLORS } from '../renderer/enemies';
import { LETTER_COLORS } from '../renderer/gameRenderer';
import { POWER_LOOK } from '../renderer/setPieces';
import {
  clearedRideCount,
  goldenCarUnlocked,
  isRideUnlocked,
  type RideRecord,
  rideStamps,
  type SaveData,
  stampCount,
  TOTAL_STAMPS,
} from '../state/useSaveStore';
import { ControlsCard, useRolimaControls } from './controls';
import { formatTime, type Outcome } from './hudState';
import { type PairTile, pairTiles } from './pairRoster';
import { CarPreview, ParkScene, RiderPortrait } from './RiderPortrait';

export const HEADING = 'font-display text-3xl font-black italic text-white sm:text-4xl';

export function formatNumber(value: number, language: Language): string {
  return value.toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US');
}

/** A park's backdrop behind a whole screen, dimmed so menus stay readable. */
export function SceneBackdrop({ theme, drift }: { theme: ThemeId; drift?: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <ParkScene theme={theme} drift={drift} className="size-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-ink/30 via-ink/45 to-ink/85" />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Who are you?
// ---------------------------------------------------------------------------------------------------------

export function NameSelect({ roster, onPick }: { roster: RosterMode; onPick: (id: FriendId) => void }) {
  const t = useTranslation(TEXT).nameSelect;
  return (
    <Screen className="justify-center">
      <SceneBackdrop theme="boardwalk" />
      <div className="text-center [text-shadow:0_2px_6px_#000]">
        <h2 className="font-display text-3xl font-black text-white">{t.heading}</h2>
        <p className="mt-1 text-white/80">{t.intro}</p>
      </div>
      <div className="grid w-full max-w-3xl grid-cols-3 gap-3">
        {rosterOrder(friendIds(roster), (id) => CHARACTERS[id].name).map((id, index) => (
          <button
            key={id}
            type="button"
            // biome-ignore lint/a11y/noAutofocus: keyboard and pad players start on the first name
            autoFocus={index === 0}
            onClick={() => onPick(id)}
            className="min-w-0 rounded-2xl border border-white/10 bg-ink/70 px-2 py-5 font-display text-lg font-black text-white backdrop-blur-sm transition hover:-translate-y-1 hover:border-accent-bright/70 hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-accent-bright sm:px-3 sm:text-xl"
          >
            {CHARACTERS[id].name}
          </button>
        ))}
      </div>
    </Screen>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Title
// ---------------------------------------------------------------------------------------------------------

interface TitleProps {
  save: SaveData;
  player: FriendId;
  onTutorial: () => void;
  onRides: () => void;
  onEndless: () => void;
  onHowTo: () => void;
  onStats: () => void;
  onDemo: () => void;
  onSettings: () => void;
  onReset: () => void;
  /** Debug builds only: the "unlock every ride" switch. */
  onUnlockAll?: (on: boolean) => void;
}

function LockedHint({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span
      id={id}
      className="inline-flex items-center gap-1 text-[0.6875rem] font-bold tracking-normal normal-case opacity-90"
    >
      <Lock className="size-3" aria-hidden="true" /> {children}
    </span>
  );
}

/** The title poster (also the hub card). */
export const POSTER_URL = `${import.meta.env.BASE_URL}rolima-express/poster.jpg`;

export function TitleScreen(props: TitleProps) {
  const { save, player, onHowTo, onSettings, onReset } = props;
  const text = useTranslation(TEXT);
  const t = text.menu;
  const language = useLanguage();
  const controls = useRolimaControls();
  const [confirmReset, setConfirmReset] = useState(false);
  const cleared = clearedRideCount(save.rides);
  const tutorialDone = save.tutorialDone || save.unlockAll;
  const stats: [string, string][] = [
    [t.stamps, `${stampCount(save.rides)}/${TOTAL_STAMPS}`],
    [t.cleared, `${cleared}/${LEVEL_IDS.length}`],
    [t.best, `${formatNumber(save.endless.bestDistanceM, language)} m`],
  ];
  return (
    <Screen className="relative isolate justify-end pb-6">
      {/* The poster carries the logo mid-image: crop low so it lands above the menu. */}
      <TitleBackdrop src={POSTER_URL} crop="object-[50%_88%] [@media(max-height:520px)]:object-[50%_60%]" />
      <h1 className="sr-only">{text.title}</h1>
      <p className="sr-only">{text.tagline}</p>
      <div className="flex w-full max-w-sm flex-col gap-3">
        {!tutorialDone && (
          <MenuButton primary autoFocus icon="next" onClick={props.onTutorial}>
            {t.startTutorial}
          </MenuButton>
        )}
        <MenuButton
          primary={tutorialDone}
          autoFocus={tutorialDone}
          onClick={props.onRides}
          disabled={!tutorialDone}
          describedBy={tutorialDone ? undefined : 'rx-rides-locked'}
        >
          <span className="flex flex-col items-center leading-tight">
            <span className="inline-flex items-center gap-2">
              <MapIcon className="size-5" aria-hidden="true" /> {t.rides}
              {tutorialDone && (
                <span className="text-sm font-bold tracking-normal normal-case opacity-80">
                  {t.ridesProgress(cleared, LEVEL_IDS.length)}
                </span>
              )}
            </span>
            {!tutorialDone && <LockedHint id="rx-rides-locked">{t.tutorialFirst}</LockedHint>}
          </span>
        </MenuButton>
        <MenuButton
          onClick={props.onEndless}
          disabled={!tutorialDone}
          describedBy={tutorialDone ? undefined : 'rx-endless-locked'}
        >
          <span className="flex flex-col items-center leading-tight">
            <span className="inline-flex items-center gap-1.5">
              <InfinityIcon className="size-4" aria-hidden="true" /> {t.endless}
            </span>
            {!tutorialDone ? (
              <LockedHint id="rx-endless-locked">{t.tutorialFirst}</LockedHint>
            ) : (
              save.endless.bestDistanceM > 0 && (
                <span className="text-[0.6875rem] font-bold tracking-normal normal-case opacity-90">
                  {t.bestDistance(formatNumber(save.endless.bestDistanceM, language))}
                </span>
              )
            )}
          </span>
        </MenuButton>
        <MenuButton onClick={props.onStats}>
          <span className="inline-flex items-center gap-1.5">
            <BarChart3 className="size-4" aria-hidden="true" /> {t.stats}
          </span>
        </MenuButton>
        <TitleExtras onHowTo={onHowTo} onDemo={props.onDemo} onSettings={onSettings} />
      </div>
      <dl className="flex flex-wrap justify-center gap-x-5 gap-y-1 rounded-2xl border border-white/10 bg-ink/70 px-4 py-2 text-sm backdrop-blur-sm">
        {stats.map(([label, value]) => (
          <div key={label} className="flex items-center gap-1.5">
            <dt className="text-white/60">{label}</dt>
            <dd className="font-mono text-accent-bright">{value}</dd>
          </div>
        ))}
      </dl>
      <ControlsLine rows={controls.summary} className="text-white/70 [text-shadow:0_1px_4px_#000]" />
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-white/70 [text-shadow:0_1px_4px_#000]">
        <span>{t.playingAs(CHARACTERS[player].name)}</span>
        {confirmReset ? (
          <span className="inline-flex flex-wrap items-center justify-center gap-2">
            {t.eraseProgress}
            <button
              type="button"
              className="font-bold text-rose-300 hover:text-rose-200"
              onClick={() => {
                onReset();
                setConfirmReset(false);
              }}
            >
              {t.confirmReset}
            </button>
            <button type="button" className="hover:text-white" onClick={() => setConfirmReset(false)}>
              {t.cancel}
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} className="hover:text-white">
            {t.resetProgress}
          </button>
        )}
      </div>
    </Screen>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Pair select
// ---------------------------------------------------------------------------------------------------------

interface PairProps {
  mode: 'ride' | 'endless';
  roster: RosterMode;
  save: SaveData;
  onPair: (pair: [RiderId, RiderId]) => void;
  onEqualStats: (on: boolean) => void;
  onGoldenCar: (on: boolean) => void;
  onConfirm: () => void;
  onBack: () => void;
  /** The ride about to start (Rides mode). */
  levelId?: LevelId;
  /** Riders the last ride brought into the crew, announced above the picker. */
  newcomers?: readonly RiderId[];
}

/**
 * Pick the front (driver) and back (co-pilot) riders. Only the driver's perks are live, so each roster card
 * shows its role, and the summary shows the driver's role, personal twist and numbers (unless Pure Skins is on).
 */
export function PairSelect({
  mode,
  roster,
  save,
  onPair,
  onEqualStats,
  onGoldenCar,
  onConfirm,
  onBack,
  levelId,
  newcomers = [],
}: PairProps) {
  const text = useTranslation(TEXT);
  const t = text.pair;
  const language = useLanguage();
  const ids = friendIds(roster);
  const tiles = pairTiles(save, ids);
  const tutorialDone = save.tutorialDone || save.unlockAll;
  const open = tutorialDone
    ? availableFriends(save, ids)
    : tiles.filter((tile) => tile.open).map((tile) => tile.id);
  const [front, back] = tutorialDone
    ? playablePair(save, ids, save.selectedPair)
    : ([save.playerId ?? open[0], null] as const);
  const [seat, setSeat] = useState<0 | 1>(0);
  const goldenOpen = goldenCarUnlocked(save.rides);
  const stamps = stampCount(save.rides);
  const pick = (id: RiderId) => {
    if (!back) return;
    const other = seat === 0 ? back : front;
    if (id === other) onPair([back, front]);
    else onPair(seat === 0 ? [id, back] : [front, id]);
    setSeat(seat === 0 ? 1 : 0);
  };
  const random = () => {
    const pool = [...open];
    const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const b = pool[Math.floor(Math.random() * pool.length)];
    onPair([a, b]);
  };
  const role = roleText(RIDERS[front].role, language);
  const seatName = [t.front, t.back];
  const tileHint = (tile: PairTile) =>
    tile.afterTutorial ? t.afterTutorial : tile.foundIn !== null ? t.foundIn(tile.foundIn) : t.locked;
  return (
    <Screen className="gap-4">
      <SceneBackdrop theme={mode === 'endless' ? 'neon_park' : 'boardwalk'} />
      <h2 className={clsx(HEADING, '[text-shadow:0_2px_8px_#000]')}>
        {mode === 'endless'
          ? t.endlessHeading
          : levelId
            ? t.rideHeading(rideName(levelId, language))
            : t.heading}
      </h2>
      {newcomers.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2">
          {newcomers.map((id) => (
            <NewRiderCard
              key={id}
              id={id}
              title={text.results.joins(RIDERS[id].name)}
              text={t.newcomerText}
            />
          ))}
        </div>
      )}
      <div className="flex w-full max-w-4xl flex-col gap-4 md:flex-row">
        <section className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-ink/80 p-4 backdrop-blur-sm md:w-80">
          <CarPreview
            front={front}
            back={back}
            golden={goldenOpen && save.goldenCar}
            width={200}
            className="drop-shadow-[0_6px_8px_rgba(0,0,0,0.6)]"
          />
          <div className="grid w-full grid-cols-2 gap-2" role="radiogroup" aria-label={t.heading}>
            {([front, back] as const).map((id, index) => (
              // biome-ignore lint/a11y/useSemanticElements: a seat toggle styled as a card
              <button
                key={seatName[index]}
                type="button"
                role="radio"
                aria-checked={seat === index}
                disabled={id === null}
                onClick={() => setSeat(index as 0 | 1)}
                className={clsx(
                  'flex flex-col items-center rounded-xl border px-2 py-2 transition',
                  seat === index
                    ? 'border-accent-bright bg-accent/20'
                    : 'border-white/10 bg-white/5 hover:bg-white/10',
                )}
              >
                <span className="text-[0.6875rem] tracking-wider text-white/60 uppercase">
                  {seatName[index]}
                </span>
                <span className="font-display text-lg font-black">{id ? RIDERS[id].name : t.solo}</span>
                <span className="text-xs text-white/70">
                  {id ? roleText(RIDERS[id].role, language).name : '—'}
                </span>
              </button>
            ))}
          </div>
          <div
            className={clsx(
              'w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm',
              save.equalStats && 'opacity-60',
            )}
          >
            {save.equalStats ? (
              <p>{t.pureSkinsOn}</p>
            ) : (
              <>
                <p className="font-display font-black text-accent-bright">{role.name}</p>
                {twistText(front, language) && (
                  <p className="text-xs font-bold text-amber-200">★ {twistText(front, language)}</p>
                )}
                <p>{riderPerkText(front, language)}</p>
                <p className="mt-1 text-xs text-white/60">
                  {t.bestFor}: {role.best}
                </p>
              </>
            )}
            <p className="mt-2 text-xs text-white/60">{back ? t.frontHint : t.soloHint}</p>
          </div>
          {open.length >= 2 && (
            <div className="flex w-full flex-wrap justify-center gap-2">
              {back && (
                <button
                  type="button"
                  onClick={() => onPair([back, front])}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm hover:bg-white/15"
                >
                  ⇄ {t.swapSeats}
                </button>
              )}
              <button
                type="button"
                onClick={random}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-sm hover:bg-white/15"
              >
                <Dice5 className="size-4" aria-hidden="true" /> {t.random}
              </button>
            </div>
          )}
          <label className="flex w-full cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={save.equalStats}
              onChange={(event) => onEqualStats(event.target.checked)}
              className="accent-orange-500"
            />
            {t.pureSkins}
          </label>
          <label
            className={clsx(
              'flex w-full items-center gap-2 text-sm',
              goldenOpen ? 'cursor-pointer' : 'opacity-60',
            )}
          >
            <input
              type="checkbox"
              disabled={!goldenOpen}
              checked={goldenOpen && save.goldenCar}
              onChange={(event) => onGoldenCar(event.target.checked)}
              className="accent-amber-400"
            />
            {goldenOpen ? `✨ ${t.goldenCar}` : t.goldenLocked(stamps, GOLDEN_CAR_STAMPS)}
          </label>
        </section>
        <section className="flex-1 rounded-2xl border border-white/10 bg-ink/80 p-3 backdrop-blur-sm">
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {tiles.map((tile) => {
              const { id } = tile;
              if (!tile.open) {
                const hint = tileHint(tile);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      disabled
                      aria-label={`${t.locked}: ${hint}`}
                      className="relative flex w-full cursor-not-allowed flex-col items-center rounded-xl border border-white/5 bg-black/30 px-1 pt-1 pb-1.5"
                    >
                      <span className="relative">
                        <RiderPortrait id={id} size={60} silhouette />
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 flex items-center justify-center pt-2 font-display text-2xl font-black text-white/70"
                        >
                          ?
                        </span>
                      </span>
                      <span className="font-display text-sm leading-tight font-black text-white/40">?</span>
                      <span className="text-center text-[0.625rem] leading-tight text-amber-200/80">
                        {hint}
                      </span>
                    </button>
                  </li>
                );
              }
              const at = id === front ? 0 : id === back ? 1 : -1;
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => pick(id)}
                    aria-pressed={at >= 0}
                    aria-label={at >= 0 ? t.seatOf(RIDERS[id].name, seatName[at]) : RIDERS[id].name}
                    className={clsx(
                      'relative flex w-full flex-col items-center rounded-xl border px-1 pt-1 pb-1.5 transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-accent-bright',
                      at === 0
                        ? 'border-accent-bright bg-accent/25'
                        : at === 1
                          ? 'border-sky-300 bg-sky-500/20'
                          : 'border-white/10 bg-white/5 hover:bg-white/10',
                    )}
                  >
                    <RiderPortrait id={id} size={60} />
                    <span className="font-display text-sm leading-tight font-black">{RIDERS[id].name}</span>
                    <span className="text-[0.6875rem] leading-tight text-white/60">
                      {roleText(RIDERS[id].role, language).name}
                    </span>
                    {at >= 0 && (
                      <span
                        className={clsx(
                          'absolute top-1 right-1 rounded-full px-1.5 text-[0.625rem] font-black',
                          at === 0 ? 'bg-accent-bright text-ink' : 'bg-sky-300 text-ink',
                        )}
                        aria-hidden="true"
                      >
                        {at === 0 ? '1' : '2'}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <MenuButton icon="back" back onClick={onBack}>
          {t.leave}
        </MenuButton>
        <MenuButton icon="next" primary autoFocus onClick={onConfirm}>
          {t.go}
        </MenuButton>
      </div>
    </Screen>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Park map
// ---------------------------------------------------------------------------------------------------------

const PARK_TINT: Record<ThemeId, string> = {
  boardwalk: 'from-sky-500/30',
  jungle: 'from-emerald-500/30',
  midway: 'from-fuchsia-600/30',
  canyon: 'from-orange-500/30',
  alpine: 'from-cyan-400/30',
  volcano: 'from-red-600/30',
  neon_park: 'from-pink-500/30',
};

function StampRow({ record, race }: { record: RideRecord | undefined; race: boolean }) {
  const t = useTranslation(TEXT).map;
  const stamps: [string, boolean, ReactNode][] = [
    [
      race && record?.firstPlace ? t.stamp.gold : t.stamp.clear,
      record?.cleared === true,
      race && record?.firstPlace ? (
        <Trophy key="g" className="size-3.5" />
      ) : (
        <Check key="c" className="size-3.5" />
      ),
    ],
    [t.stamp.coins, record?.coins === true, <Coins key="c" className="size-3.5" />],
    [t.stamp.tarde, record?.tarde === true, <span key="t">T</span>],
    [t.stamp.golden, record?.golden === true, <span key="g">🏆</span>],
  ];
  return (
    <ul className="flex gap-1">
      {stamps.map(([label, got, icon]) => (
        <li
          key={label}
          title={label}
          aria-label={`${label}: ${got ? t.got : t.missing}`}
          className={clsx(
            'flex size-6 items-center justify-center rounded-full border text-[0.6875rem] font-black',
            got ? 'border-amber-200 bg-amber-400 text-ink' : 'border-white/20 bg-black/30 text-white/30',
          )}
        >
          <span aria-hidden="true" className="flex">
            {icon}
          </span>
        </li>
      ))}
    </ul>
  );
}

interface MapProps {
  save: SaveData;
  onPlay: (id: LevelId) => void;
  onBack: () => void;
  /** Debug builds only. */
  onUnlockAll?: (on: boolean) => void;
}

/**
 * The 21 ride cards in 7 park rows of 3, each row badged with the park's exclusive mechanic and its stamp
 * count, plus the 4 stamps per ride, locks and the Golden Car meter.
 */
export function ParkMap({ save, onPlay, onBack, onUnlockAll }: MapProps) {
  const t = useTranslation(TEXT).map;
  const language = useLanguage();
  const stamps = stampCount(save.rides);
  const golden = goldenCarUnlocked(save.rides);
  const firstOpen = LEVEL_IDS.findLast((id) => isRideUnlocked(save, id)) ?? LEVEL_IDS[0];
  const tutorialDone = save.tutorialDone;
  return (
    <Screen className="max-w-6xl gap-4">
      <SceneBackdrop theme={getLevel(firstOpen).theme} />
      <div className="flex w-full flex-wrap items-center justify-between gap-3">
        <h2 className={clsx(HEADING, '[text-shadow:0_2px_8px_#000]')}>{t.heading}</h2>
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-ink/80 px-4 py-2 text-sm backdrop-blur-sm">
          <span className="font-mono text-accent-bright">{t.stamps(stamps, TOTAL_STAMPS)}</span>
          <span className="flex items-center gap-2">
            <span
              className="relative h-2 w-28 overflow-hidden rounded-full bg-white/15"
              role="progressbar"
              aria-label={golden ? t.goldenCar : t.goldenAt(GOLDEN_CAR_STAMPS)}
              aria-valuemin={0}
              aria-valuemax={GOLDEN_CAR_STAMPS}
              aria-valuenow={Math.min(stamps, GOLDEN_CAR_STAMPS)}
            >
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-amber-400"
                style={{ width: `${Math.min(100, (stamps / GOLDEN_CAR_STAMPS) * 100)}%` }}
              />
            </span>
            <span className={golden ? 'font-bold text-amber-300' : 'text-white/70'}>
              {golden ? `✨ ${t.goldenCar}` : t.goldenAt(GOLDEN_CAR_STAMPS)}
            </span>
          </span>
          {onUnlockAll && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-white/70">
              <input
                type="checkbox"
                checked={save.unlockAll}
                onChange={(event) => onUnlockAll(event.target.checked)}
                className="accent-orange-500"
              />
              {t.unlockAll}
            </label>
          )}
        </div>
      </div>
      <div className="flex w-full flex-col gap-3">
        <button
          type="button"
          // biome-ignore lint/a11y/noAutofocus: a new player starts on the tutorial
          autoFocus={!tutorialDone}
          onClick={() => onPlay('tutorial')}
          className={clsx(
            'group flex w-full items-stretch overflow-hidden rounded-2xl border text-left backdrop-blur-sm transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-accent-bright',
            tutorialDone
              ? 'border-white/15 bg-ink/75 hover:border-accent-bright/70'
              : 'border-accent-bright bg-accent/25 shadow-[0_0_24px_rgba(251,146,60,0.35)]',
          )}
        >
          <span className="relative block w-32 shrink-0 overflow-hidden sm:w-48">
            <ParkScene theme="boardwalk" cameraX={120} className="size-full object-cover" />
          </span>
          <span className="flex flex-1 flex-col justify-center gap-1 p-3">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-display text-lg leading-tight font-black text-white">{t.tutorial}</span>
              {tutorialDone ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/80 px-2 text-[0.6875rem] font-black text-ink">
                  <Check className="size-3" aria-hidden="true" /> {t.tutorialDone}
                </span>
              ) : (
                <span className="rx-pulse rounded-full bg-accent-bright px-2 text-[0.6875rem] font-black text-ink uppercase">
                  {t.tutorialStart}
                </span>
              )}
            </span>
            <span className="text-xs text-white/75">{t.tutorialText}</span>
          </span>
        </button>
        {THEME_IDS.map((theme) => {
          const rides = LEVELS.filter((level) => level.theme === theme);
          const parkStamps = rides.reduce((sum, level) => sum + rideStamps(save.rides[level.id]), 0);
          return (
            <section
              key={theme}
              className={clsx(
                'rounded-2xl border border-white/10 bg-gradient-to-br to-ink/90 p-3 backdrop-blur-sm',
                PARK_TINT[theme],
              )}
              aria-labelledby={`rx-park-${theme}`}
            >
              <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <h3 id={`rx-park-${theme}`} className="font-display text-lg font-black text-white">
                  {parkName(theme, language)}
                </h3>
                <span className="rounded-full border border-amber-300/50 bg-black/45 px-2 py-0.5 text-[0.6875rem] font-bold text-amber-200">
                  {t.exclusive(gimmickText(THEMES[theme].exclusive, language).name)}
                </span>
                <span className="ml-auto font-mono text-xs text-white/70">
                  {t.stamps(parkStamps, rides.length * STAMPS_PER_RIDE)}
                </span>
              </div>
              <ul className="grid grid-cols-3 gap-2">
                {rides.map((level) => {
                  const open = isRideUnlocked(save, level.id);
                  const record = save.rides[level.id];
                  const race = level.gimmick === 'race' || level.gimmick === 'switch_race';
                  const name = rideName(level.id, language);
                  const lockId = `rx-lock-${level.id}`;
                  return (
                    <li key={level.id} className="h-full">
                      <button
                        type="button"
                        disabled={!open}
                        // biome-ignore lint/a11y/noAutofocus: the newest open ride starts focused
                        autoFocus={tutorialDone && level.id === firstOpen}
                        onClick={() => onPlay(level.id)}
                        aria-describedby={open ? undefined : lockId}
                        className={clsx(
                          'group relative flex h-full w-full flex-col overflow-hidden rounded-xl border text-left transition focus-visible:outline-2 focus-visible:outline-accent-bright',
                          open
                            ? 'border-white/15 bg-ink/70 hover:-translate-y-0.5 hover:border-accent-bright/70'
                            : 'cursor-not-allowed border-white/5 bg-ink/60',
                        )}
                      >
                        <span className="relative block aspect-[16/6] overflow-hidden">
                          <ParkScene
                            theme={theme}
                            billboards={level.billboards}
                            cameraX={level.index * 410}
                            className={clsx('size-full object-cover', !open && 'opacity-40 grayscale')}
                          />
                          <span className="absolute top-1 left-1.5 rounded bg-black/60 px-1.5 text-[0.6875rem] font-black text-white">
                            {t.ride(level.index + 1)}
                          </span>
                          {!open && (
                            <Lock
                              className="absolute top-1/2 left-1/2 size-6 -translate-1/2 text-white/80"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                        <span className="flex flex-col gap-1 p-2">
                          <span className="font-display text-sm leading-tight font-black text-white">
                            {name}
                          </span>
                          <span className="text-[0.6875rem] leading-tight text-white/60">
                            {gimmickText(level.gimmick, language).name}
                          </span>
                          {open ? (
                            <StampRow record={record} race={race} />
                          ) : (
                            <span id={lockId} className="text-[0.6875rem] text-white/50">
                              {level.index === 0 && !tutorialDone ? t.tutorialFirst : t.lockedHint}
                            </span>
                          )}
                          {record?.bestTimeSec != null && (
                            <span className="text-[0.625rem] text-white/50 tabular-nums">
                              {t.best(formatTime(record.bestTimeSec))}
                              {record.bestRank !== null && ` · ${t.rank(record.bestRank)}`}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      <MenuButton icon="back" back onClick={onBack}>
        {t.back}
      </MenuButton>
    </Screen>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------------------------------------

function StatTable({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid w-full max-w-xs grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-white/60">{label}</dt>
          <dd className="text-right font-display font-black text-white tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A rider joining the crew, announced on the results card. */
function NewRiderCard({ id, title, text }: { id: RiderId; title: string; text?: string }) {
  return (
    <div className="rx-pop flex items-center gap-3 rounded-2xl border-2 border-amber-300/80 bg-gradient-to-r from-amber-400/25 to-fuchsia-500/20 px-4 py-2 shadow-[0_0_24px_rgba(252,211,77,0.35)]">
      <RiderPortrait id={id} size={56} frame={1} />
      <div className="text-left">
        <p className="font-display text-lg leading-tight font-black text-amber-200">🎉 {title}</p>
        {text && <p className="text-xs text-white/75">{text}</p>}
      </div>
    </div>
  );
}

/** The first partner's welcome: who joined, how the two seats share one power, and how to swap. */
function CrewIntro({ crew, actions }: { crew: readonly [FriendId, FriendId]; actions: ReactNode }) {
  const t = useTranslation(TEXT).results;
  const language = useLanguage();
  const { bindings } = useRolimaControls();
  const [player, partner] = crew;
  return (
    <Overlay wide inputDelay={400}>
      <RiderPortrait id={partner} size={104} frame={1} className="rx-pop" />
      <p className={clsx(HEADING, 'text-accent-bright')}>🎉 {t.joins(RIDERS[partner].name)}</p>
      <CarPreview front={player} back={partner} golden={false} width={170} />
      <div className="flex w-full max-w-md flex-col gap-2 rounded-2xl border border-white/15 bg-white/5 p-3 text-left text-sm">
        <p className="font-bold text-white">{t.crewShare}</p>
        <p className="text-white/80">{t.crewDriver}</p>
        {crew.map((id, seat) => {
          const role = roleText(RIDERS[id].role, language);
          return (
            <div
              key={id}
              className={clsx(
                'flex items-center gap-2 rounded-xl px-2 py-1',
                seat === 0 ? 'bg-amber-400/20 ring-1 ring-amber-300/70' : 'opacity-60',
              )}
            >
              <RiderPortrait id={id} size={32} />
              <span className="flex-1">
                <span className="font-bold text-white">{RIDERS[id].name}</span>
                <span className="text-white/60"> · </span>
                <span className="font-bold text-amber-200">{role.name}</span>
                <span className="block text-xs text-white/75">{riderPerkText(id, language)}</span>
              </span>
              <span
                className={clsx(
                  'rounded-full px-2 text-[0.6875rem] font-black uppercase',
                  seat === 0 ? 'bg-amber-300 text-ink' : 'bg-white/15 text-white/80',
                )}
              >
                {seat === 0 ? t.driver : t.passenger}
              </span>
            </div>
          );
        })}
        <p className="pt-1 text-white">
          <ButtonPrompt binding={bindings.swap}>{t.crewSwap}</ButtonPrompt>
        </p>
      </div>
      {actions}
    </Overlay>
  );
}

interface RideResultsProps {
  result: RideResult;
  outcome: Extract<Outcome, { kind: 'ride' }> | null;
  onRetry: () => void;
  onNext: (() => void) | null;
  onMap: () => void;
  onHome: () => void;
  /** The player, for the first partner's welcome after the Tutorial. */
  playerId: FriendId | null;
}

/** The pause card's "where am I": the ride (number and name, park below), the Tutorial, or Endless and its park. */
export function PauseWhere({ levelId, theme }: { levelId: LevelId | null; theme: ThemeId }) {
  const text = useTranslation(TEXT);
  const language = useLanguage();
  const title =
    levelId === null
      ? text.menu.endless
      : levelId === 'tutorial'
        ? rideName(levelId, language)
        : `${text.map.ride(getLevel(levelId).index + 1)} · ${rideName(levelId, language)}`;
  return (
    <div className="-mt-2 flex flex-col items-center">
      <p className="font-display text-lg font-black text-white/85">{title}</p>
      {levelId !== 'tutorial' && (
        <p className="text-xs tracking-widest text-white/60 uppercase">{parkName(theme, language)}</p>
      )}
    </div>
  );
}

/** After a ride crash: Try again (from the checkpoint, or the start) or quit to the Park Map. */
export function DownMenu({
  cause,
  checkpoint,
  onRetry,
  onQuit,
}: {
  cause: FailCause | null;
  checkpoint: boolean;
  onRetry: () => void;
  onQuit: () => void;
}) {
  const t = useTranslation(TEXT).down;
  return (
    <Overlay wide inputDelay={250}>
      <h2 className="font-display text-3xl font-black text-rose-300">{t[cause ?? 'crash']}</h2>
      <div className="flex w-full max-w-xs flex-col gap-3">
        <MenuButton primary autoFocus icon="next" onClick={onRetry}>
          <span className="flex flex-col items-center leading-tight">
            {t.tryAgain}
            <span className="text-[0.6875rem] font-bold tracking-normal normal-case opacity-80">
              {checkpoint ? t.fromCheckpoint : t.fromStart}
            </span>
          </span>
        </MenuButton>
        <MenuButton onClick={onQuit}>{t.quit}</MenuButton>
      </div>
    </Overlay>
  );
}

export function RideResults({ result, outcome, onRetry, onNext, onMap, onHome, playerId }: RideResultsProps) {
  const t = useTranslation(TEXT).results;
  const [showCrew, setShowCrew] = useState(false);
  const partner = result.levelId === 'tutorial' ? outcome?.update.newFriend : null;
  const crew = partner && playerId ? ([playerId, partner] as const) : null;
  const language = useLanguage();
  const level = getLevel(result.levelId);
  const race = result.rank !== null;
  const complete = result.cleared && result.levelId === LEVEL_IDS[LEVEL_IDS.length - 1];
  const rows: [string, ReactNode][] = [
    [t.time, formatTime(result.timeSec)],
    [t.coins, formatNumber(result.coins, language)],
    [
      t.letters,
      <span key="l" className="inline-flex gap-0.5">
        {LETTERS.map((letter) => (
          <span
            key={letter}
            className={clsx(
              'flex size-5 items-center justify-center rounded-full text-[0.6875rem]',
              result.letters.includes(letter) ? 'text-white' : 'border border-white/20 text-white/25',
            )}
            style={result.letters.includes(letter) ? { background: LETTER_COLORS[letter] } : undefined}
          >
            {letter}
          </span>
        ))}
      </span>,
    ],
    [t.golden, result.golden ? `🏆 ${t.yes}` : t.no],
    [t.falls, result.deaths],
  ];
  if (race) rows.splice(1, 0, [t.rank, `#${result.rank}`]);
  const actions = (
    <div className="flex flex-wrap justify-center gap-2">
      {result.cleared && onNext ? (
        <MenuButton icon="next" primary autoFocus onClick={onNext}>
          {t.next}
        </MenuButton>
      ) : null}
      <MenuButton
        icon="retry"
        primary={!(result.cleared && onNext)}
        autoFocus={!(result.cleared && onNext)}
        onClick={onRetry}
      >
        {t.retry}
      </MenuButton>
      <MenuButton icon="map" onClick={onMap}>
        {t.map}
      </MenuButton>
      <MenuButton icon="home" back onClick={onHome}>
        {t.home}
      </MenuButton>
    </div>
  );
  if (crew && showCrew) return <CrewIntro crew={crew} actions={actions} />;
  return (
    <Overlay wide inputDelay={1000}>
      <p className="text-xs tracking-widest text-white/60 uppercase">
        {parkName(level.theme, language)} · {rideName(level.id, language)}
      </p>
      <p className={clsx(HEADING, result.cleared ? 'text-accent-bright' : 'text-white')}>
        {!result.cleared
          ? t.notCleared
          : result.levelId === 'tutorial'
            ? t.tutorialDone
            : result.firstPlace
              ? t.gold
              : t.cleared}
      </p>
      {!result.cleared && race && <p className="text-sm text-white/70">{t.notClearedText}</p>}
      {complete && <p className="text-sm text-white/85">{t.complete}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {outcome && outcome.update.newStamps > 0 && (
          <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-black tracking-widest text-ink uppercase">
            {t.newStamps(outcome.update.newStamps)}
          </span>
        )}
        {outcome?.update.newBestTime && (
          <span className="rounded-full bg-accent px-3 py-1 text-xs font-black tracking-widest text-ink uppercase">
            {t.newBest}
          </span>
        )}
      </div>
      {outcome?.goldenUnlocked && <p className="font-bold text-amber-300">✨ {t.goldenUnlocked}</p>}
      {outcome?.update.newFriend && !crew && (
        <NewRiderCard
          id={outcome.update.newFriend}
          title={t.joins(RIDERS[outcome.update.newFriend].name)}
          text={t.joinsText}
        />
      )}
      {outcome?.secretUnlocked && <NewRiderCard id={SECRET_RIDER} title={t.secret} text={t.joinsText} />}
      <StatTable rows={rows} />
      {crew ? (
        <div className="flex flex-wrap justify-center gap-2">
          <MenuButton icon="next" primary autoFocus onClick={() => setShowCrew(true)}>
            {t.continue}
          </MenuButton>
        </div>
      ) : (
        actions
      )}
    </Overlay>
  );
}

interface EndlessResultsProps {
  result: EndlessResult;
  outcome: Extract<Outcome, { kind: 'endless' }> | null;
  bestDistanceM: number;
  onRetry: () => void;
  onHome: () => void;
}

export function EndlessResults({ result, outcome, bestDistanceM, onRetry, onHome }: EndlessResultsProps) {
  const t = useTranslation(TEXT).endless;
  const language = useLanguage();
  const best = outcome?.bestDistanceM ?? bestDistanceM;
  return (
    <Overlay wide inputDelay={1000}>
      <p className={HEADING}>{t.over}</p>
      <p className="font-display text-5xl font-black text-accent-bright tabular-nums">
        {formatNumber(result.distanceM, language)} m
      </p>
      {outcome?.newBest && (
        <span className="rounded-full bg-accent px-3 py-1 text-xs font-black tracking-widest text-ink uppercase">
          {t.newBest}
        </span>
      )}
      <StatTable
        rows={[
          [t.coins, formatNumber(result.coins, language)],
          [t.time, formatTime(result.timeSec)],
          [t.best, `${formatNumber(best, language)} m`],
        ]}
      />
      <div className="flex flex-wrap justify-center gap-2">
        <MenuButton icon="retry" primary autoFocus onClick={onRetry}>
          {t.again}
        </MenuButton>
        <MenuButton icon="home" back onClick={onHome}>
          {t.home}
        </MenuButton>
      </div>
    </Overlay>
  );
}

// ---------------------------------------------------------------------------------------------------------
// How to play
// ---------------------------------------------------------------------------------------------------------

const ENEMY_KINDS: readonly EnemyKind[] = ['cruiser', 'spring_cruiser', 'drifter', 'tosser', 'spiky'];
const POWER_IDS: readonly PowerUpId[] = ['glitter_mug', 'magnet', 'nitro', 'slow_mo', 'balloon'];

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const t = useTranslation(TEXT).howTo;
  const language = useLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    // Done is autofocused at the bottom; start reading from the top.
    dialog.scrollTop = 0;
    return () => dialog.close();
  }, []);
  const h3 = 'font-display text-lg font-bold text-white';
  const gimmicks = [...new Set(LEVELS.map((level) => level.gimmick))];
  return (
    <dialog
      data-pad-modal
      ref={dialogRef}
      aria-labelledby="howto-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-auto rounded-2xl border border-white/10 bg-ink-soft p-5 text-white shadow-2xl backdrop:bg-black/70 sm:p-6"
    >
      <h2 id="howto-title" className="font-display text-3xl font-black text-accent-bright">
        {t.title}
      </h2>
      <div className="mt-4 grid gap-4 text-sm text-white/80 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className={h3}>{t.controls}</h3>
          <ControlsCard />
          <h3 className={h3}>{t.goal}</h3>
          <p>{t.goalText}</p>
          <h3 className={h3}>{t.pair}</h3>
          <p>{t.pairText}</p>
          <h3 className={h3}>{t.friends}</h3>
          <p>{t.friendsText}</p>
          <h3 className={h3}>{t.card}</h3>
          <p>{t.cardText}</p>
          <h3 className={h3}>{t.enemies}</h3>
          <p>{t.enemiesText}</p>
          <ul className="flex flex-col gap-1">
            {ENEMY_KINDS.map((kind) => (
              <li key={kind} className="flex items-start gap-2">
                <span
                  className="mt-1 size-3 shrink-0 rounded-t-full"
                  style={{ background: ENEMY_COLORS[kind] }}
                  aria-hidden="true"
                />
                <span>{t.enemyList[kind]}</span>
              </li>
            ))}
          </ul>
          <h3 className={h3}>{t.powers}</h3>
          <p>{t.powersText}</p>
          <ul className="flex flex-col gap-1">
            {POWER_IDS.map((id) => (
              <li key={id} className="flex items-start gap-2">
                <span
                  className="flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-black text-black"
                  style={{ background: POWER_LOOK[id].color }}
                  aria-hidden="true"
                >
                  {POWER_LOOK[id].glyph}
                </span>
                <span>{t.powerList[id]}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className={h3}>{t.roles}</h3>
          <p>{t.rolesNote}</p>
          <ul className="flex flex-col gap-1">
            {ROLE_IDS.map((id) => {
              const role = roleText(id, language);
              return (
                <li key={id}>
                  <b className="text-white">{role.name}.</b> {rolePerkText(id, language)}
                </li>
              );
            })}
          </ul>
          <h3 className={h3}>{t.gimmicks}</h3>
          <ul className="flex flex-col gap-1">
            {gimmicks.map((id) => {
              const gimmick = gimmickText(id, language);
              return (
                <li key={id}>
                  <b className="text-white">{gimmick.name}.</b> {gimmick.summary}
                </li>
              );
            })}
          </ul>
          <h3 className={h3}>{t.endless}</h3>
          <p>{t.endlessText}</p>
        </div>
      </div>
      <div className="mt-5 text-right">
        <MenuButton primary autoFocus back onClick={onClose} icon="done">
          {t.done}
        </MenuButton>
      </div>
    </dialog>
  );
}

/** The game's own Settings section: the distance readout used to describe level fixes. */
export function DisplaySettings({
  showMeters,
  onShowMeters,
}: {
  showMeters: boolean;
  onShowMeters: (on: boolean) => void;
}) {
  const t = useTranslation(TEXT).display;
  return (
    <section className="mt-4 grid gap-2" aria-labelledby="settings-display">
      <h3 id="settings-display" className="font-display text-lg font-bold">
        {t.heading}
      </h3>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={showMeters}
          onChange={(event) => onShowMeters(event.target.checked)}
          className="mt-0.5 size-4 accent-accent-bright"
        />
        <span>
          <span className="font-bold">{t.showMeters}</span>
          <span className="block text-xs text-white/60">{t.showMetersHint}</span>
        </span>
      </label>
    </section>
  );
}
