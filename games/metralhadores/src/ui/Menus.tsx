import { DogPicture, rosterDogs } from '@shared/dogs';
import { useLanguage, useTranslation } from '@shared/i18n';
import { useRosterMode } from '@shared/rosterMode';
import { rosterOrder as sharedRosterOrder } from '@shared/rosterOrder';
import type { Binding, ControlRow } from '@shared/ui/controls';
import { ControlsLine, ControlsTable } from '@shared/ui/controls';
import { Logo, MenuButton, Overlay, PauseMenu, Screen, TitleBackdrop, TitleExtras } from '@shared/ui/kit';
import { kitText } from '@shared/ui/text';
import clsx from 'clsx';
import { Bandage, BarChart3, Droplets, Lock, Map as MapIcon, Star, Trophy } from 'lucide-react';
import { useRef, useState } from 'react';
import { ALL_CHARACTER_IDS, CHARACTERS, charactersFor } from '../engine/characters';
import { TONIC_CHECKPOINTS, TONIC_GIFT_KILLS, TONIC_MAX } from '../engine/constants';
import { formatHearts } from '../engine/damage';
import type { ClearOutcome, Foe } from '../engine/progress';
import {
  playableCharacters,
  rescueStageOf,
  restingCharacter,
  rosterOrder,
  runCharacter,
  tonicLevel,
  tonicProgress,
} from '../engine/progress';
import { STAGE_COUNT } from '../engine/stages';
import type { CharacterId, SaveData } from '../engine/types';
import { playerWeapon, TONIC_UPGRADES, tonicTotal, WEAPONS } from '../engine/weapons';
import { foeName, gunInfo } from '../i18n/content';
import { type MetralhadoresText, metralhadoresText } from '../i18n/text';
import { foeArt } from './foes';
import { SheetCell } from './SheetCell';
import { perkText } from './tonicPerks';

const format = (n: number) => n.toLocaleString('en-US');

/** The title-screen poster (also the hub card), preloaded in `main.tsx`. */
export const POSTER_URL = `${import.meta.env.BASE_URL}metralhadores/poster.jpg`;

/** Emergency Bomb: also shown beside the bombs in the run HUD. */
export const BOMB_BINDING: Binding = { keyboard: ['E', 'K'], xbox: ['X', 'RB'], touch: ['BOMB'] };

/** Fire: only in a Trophy Room horde set to hold-to-fire. */
export const FIRE_BINDING: Binding = { keyboard: ['J'], xbox: ['RT'], touch: ['FIRE'] };

/** Dash: also skips the boss's introduction card. */
export const DASH_BINDING: Binding = { keyboard: ['Space', 'Shift'], xbox: ['A', 'B'], touch: ['DASH'] };

export function controlRows(t: MetralhadoresText['controls']): ControlRow[] {
  return [
    { label: t.dash, binding: DASH_BINDING },
    { label: t.bomb, binding: BOMB_BINDING },
    { label: t.fire, binding: FIRE_BINDING },
    { label: t.pause, binding: { keyboard: ['Esc', 'P'], xbox: ['Menu'], touch: ['II'] } },
    { label: t.mute, binding: { keyboard: ['M'], xbox: [], touch: [] } },
  ];
}

export function ControlsHelp() {
  const t = useTranslation(metralhadoresText).controls;
  return (
    <ControlsTable
      headings={{ action: t.action, scheme: { keyboard: t.keyboard, xbox: t.xbox, touch: t.touch } }}
      move={{ label: t.move, touch: t.moveTouch }}
      rows={controlRows(t)}
    />
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const t = useTranslation(metralhadoresText).howTo;
  return (
    <Overlay wide>
      <h2 className="font-display text-3xl font-black text-accent-bright">{t.title}</h2>
      <ul className="grid list-disc gap-1 pl-5 text-left text-sm text-white/85">
        {t.rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <ControlsHelp />
      <MenuButton primary autoFocus back onClick={onClose} icon="done">
        {t.gotIt}
      </MenuButton>
    </Overlay>
  );
}

// --- Portraits ----------------------------------------------------------------------------------------

/** A friend's portrait cell (the head-and-shoulders bust); `dim` shows a locked silhouette. */
export function FriendPortrait({
  id,
  className,
  dim,
}: {
  id: CharacterId;
  className?: string;
  dim?: boolean;
}) {
  return <SheetCell art={{ kind: 'friend', id, frame: 'portrait' }} className={className} dim={dim} />;
}

// --- Title --------------------------------------------------------------------------------------------

export function Title({
  save,
  debugTools,
  onCampaign,
  onTrophies,
  onStats,
  onDemo,
  onSettings,
  onHowTo,
  onInspector,
  onUnlockAll,
  onReset,
}: {
  save: SaveData;
  debugTools: boolean;
  onCampaign: () => void;
  onTrophies: () => void;
  onStats: () => void;
  onDemo: () => void;
  onSettings: () => void;
  onHowTo: () => void;
  onInspector: () => void;
  onUnlockAll: (on: boolean) => void;
  onReset: () => void;
}) {
  const t = useTranslation(metralhadoresText).title;
  const controls = useTranslation(metralhadoresText).controls;
  const kit = useTranslation(kitText).title;
  const [confirm, setConfirm] = useState(false);
  return (
    <Screen className="relative isolate justify-end pb-10 [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:pb-4">
      {/* The square poster's logo sits mid-image: crop low so it lands above the menu. */}
      <TitleBackdrop src={POSTER_URL} crop="object-[50%_90%] [@media(max-height:520px)]:object-[50%_82%]" />
      <h1 className="sr-only">Metralhadores Turbo</h1>
      <p className="sr-only">{t.tagline}</p>
      {save.who && (
        <p className="text-sm text-white/85 [text-shadow:0_2px_6px_#000] [@media(max-height:520px)]:hidden">
          {t.hello(CHARACTERS[save.who].name)}
        </p>
      )}
      <p className="text-sm text-white/85 [text-shadow:0_2px_6px_#000] [@media(max-height:520px)]:hidden">
        {t.progress(
          save.clearedStages.length,
          STAGE_COUNT,
          Math.max(0, save.unlockedCharacters.length - 1),
          charactersFor(save.rosterMode).length - 1,
        )}
      </p>
      {save.unlockAllPartyMode && <p className="text-xs text-amber-300">{t.party}</p>}
      <nav className="grid w-full max-w-sm gap-2">
        <MenuButton primary autoFocus onClick={onCampaign}>
          <span className="inline-flex items-center gap-2">
            <MapIcon className="size-5" aria-hidden="true" /> {t.campaign}
          </span>
        </MenuButton>
        <MenuButton onClick={onTrophies}>
          <span className="inline-flex items-center gap-2">
            <Trophy className="size-5" aria-hidden="true" /> {t.trophies}
          </span>
        </MenuButton>
        <MenuButton onClick={onStats}>
          <span className="inline-flex items-center gap-2">
            <BarChart3 className="size-5" aria-hidden="true" /> {kit.stats}
          </span>
        </MenuButton>
        <TitleExtras
          onHowTo={onHowTo}
          onDemo={onDemo}
          onSettings={onSettings}
          onSprites={debugTools ? onInspector : undefined}
        />
      </nav>
      <ControlsLine
        move={{ label: controls.move, touch: controls.moveTouch }}
        rows={controlRows(controls).slice(0, 2)}
        className="max-w-xl text-white/80 [@media(max-height:520px)]:hidden"
      />
      {confirm ? (
        <div className="flex flex-wrap items-center justify-center gap-2 text-sm" data-pad-modal>
          <span>{t.eraseProgress}</span>
          <MenuButton
            className="text-sm"
            onClick={() => {
              setConfirm(false);
              onReset();
            }}
          >
            {t.confirmReset}
          </MenuButton>
          <MenuButton className="text-sm" back autoFocus onClick={() => setConfirm(false)}>
            {t.cancel}
          </MenuButton>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-white/75">
          {debugTools && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 hover:text-white">
              <input
                type="checkbox"
                checked={save.unlockAllPartyMode}
                onChange={(event) => onUnlockAll(event.currentTarget.checked)}
                className="accent-accent"
              />
              {t.unlockAll}
            </label>
          )}
          <button type="button" onClick={() => setConfirm(true)} className="underline hover:text-white">
            {t.reset}
          </button>
        </div>
      )}
    </Screen>
  );
}

// --- Who are you? -------------------------------------------------------------------------------------

export function WhoAreYou({ onPick }: { onPick: (id: CharacterId) => void }) {
  const t = useTranslation(metralhadoresText).who;
  const mode = useRosterMode();
  const roster = charactersFor(mode);
  return (
    <Screen className="justify-center">
      <Logo small>METRALHADORES</Logo>
      <h2 className="font-display text-3xl font-black text-white">{t.heading}</h2>
      <p className="max-w-md text-center text-sm text-white/75">{t.intro}</p>
      <div className="grid w-full max-w-md grid-cols-3 gap-2">
        {sharedRosterOrder(roster, (id) => CHARACTERS[id].name).map((id, i) => (
          <MenuButton
            key={id}
            primary={i === 0}
            autoFocus={i === 0}
            onClick={() => onPick(id)}
            className="min-w-0 px-2! normal-case sm:px-5!"
          >
            {CHARACTERS[id].name}
          </MenuButton>
        ))}
      </div>
    </Screen>
  );
}

// --- Character select ---------------------------------------------------------------------------------

const MAX_STATS = (() => {
  const all = ALL_CHARACTER_IDS.map((id) => WEAPONS[id]);
  return {
    damage: Math.max(...all.map((w) => w.damage * w.pellets * (w.burstCount ?? 1))),
    rate: Math.max(...all.map((w) => w.fireRate)),
    range: Math.max(...all.map((w) => w.range)),
    speed: Math.max(...all.map((w) => w.moveSpeedMult)),
  };
})();

function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] items-center gap-2 text-xs">
      <span className="text-white/70">{label}</span>
      <div className="h-2 overflow-hidden rounded-full bg-black/50">
        <div
          className="h-full bg-accent-bright"
          style={{ width: `${Math.max(8, Math.min(1, value) * 100)}%` }}
        />
      </div>
    </div>
  );
}

export function CharacterSelect({
  save,
  horde,
  onPick,
  onNext,
  onBack,
  modal,
}: {
  save: SaveData;
  /** Picking for a Trophy Room horde (the button says fight). */
  horde?: boolean;
  /** Over a finished run (after a clear, before the next stage) instead of a full screen. */
  modal?: boolean;
  onPick: (id: CharacterId) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const t = useTranslation(metralhadoresText).character;
  const perks = useTranslation(metralhadoresText).perks;
  const language = useLanguage();
  const open = playableCharacters(save);
  // Trophy Room hordes are practice: only campaign runs make a friend rest.
  const resting = horde ? null : restingCharacter(save);
  const selected = runCharacter(save, !horde);
  const tonic = tonicLevel(save, selected);
  const w = playerWeapon({ characterId: selected, tonic });
  const gun = gunInfo(language, selected);
  const actions = useRef<HTMLDivElement>(null);
  const body = (
    <>
      <h2 className="font-display text-3xl font-black text-accent-bright">{t.heading}</h2>
      {resting && (
        <p className="inline-flex items-center gap-2 text-sm font-bold text-orange-300">
          <Bandage className="size-4 shrink-0" aria-hidden="true" /> {t.needsRest(CHARACTERS[resting].name)}
        </p>
      )}
      <div className="grid w-full max-w-3xl gap-4 md:grid-cols-[1fr_16rem]">
        <div className="grid grid-cols-3 gap-2">
          {rosterOrder(save).map((id) => {
            const unlocked = open.includes(id);
            const recovering = id === resting;
            return (
              <button
                key={id}
                type="button"
                disabled={!unlocked || recovering}
                aria-pressed={id === selected}
                // biome-ignore lint/a11y/noAutofocus: pad players start on the current pick
                autoFocus={id === selected}
                onClick={() => {
                  onPick(id);
                  // Picking a friend moves on to Go!, so A, A starts the run.
                  actions.current?.querySelector<HTMLElement>('[data-pad-default]')?.focus();
                }}
                className={clsx(
                  'flex flex-col items-center rounded-xl border p-1.5 transition focus-visible:outline-2 focus-visible:outline-accent-bright',
                  id === selected
                    ? 'border-accent-bright bg-accent/25'
                    : 'border-white/10 bg-white/5 enabled:hover:bg-white/10',
                  (!unlocked || recovering) && 'cursor-not-allowed',
                )}
              >
                <FriendPortrait
                  id={id}
                  dim={!unlocked}
                  className={clsx('w-16 sm:w-20', recovering && 'opacity-50 grayscale')}
                />
                <span className="inline-flex flex-wrap items-center justify-center gap-x-1 font-display text-sm font-black">
                  {unlocked ? CHARACTERS[id].name : '???'}
                  {unlocked && (
                    <TonicStars
                      level={tonicLevel(save, id)}
                      label={t.tonic(tonicLevel(save, id), TONIC_MAX)}
                    />
                  )}
                </span>
                {!unlocked && (
                  <span className="inline-flex items-center gap-1 text-[0.625rem] text-white/60">
                    <Lock className="size-3" aria-hidden="true" /> {t.locked(rescueStageOf(save, id))}
                  </span>
                )}
                {recovering && (
                  <span className="inline-flex items-center gap-1 text-[0.625rem] text-orange-300">
                    <Bandage className="size-3" aria-hidden="true" /> {t.recovering}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-ink-soft/80 p-4">
          <p className="font-display text-2xl font-black" style={{ color: CHARACTERS[selected].color }}>
            {CHARACTERS[selected].name}
          </p>
          <p className="font-display text-lg font-black text-white">{gun.name}</p>
          <p className="text-sm text-white/75">{gun.quirk}</p>
          <StatBar label={t.damage} value={(w.damage * w.pellets * (w.burstCount ?? 1)) / MAX_STATS.damage} />
          <StatBar label={t.rate} value={w.fireRate / MAX_STATS.rate} />
          <StatBar label={t.range} value={w.range / MAX_STATS.range} />
          <StatBar label={t.speed} value={w.moveSpeedMult / MAX_STATS.speed} />
          <p className="mt-1 font-display text-sm font-black text-orange-300">{t.tonic(tonic, TONIC_MAX)}</p>
          {tonic > 0 && (
            <p className="text-left text-xs font-bold text-orange-200">
              {perkText(tonicTotal(selected, tonic), perks, tonic)}
            </p>
          )}
          {tonic < TONIC_MAX && <TonicNext save={save} id={selected} />}
          {tonic === 0 && <p className="text-xs text-white/70">{t.tonicHint}</p>}
          <p className="mt-1 text-xs text-white/70 tabular-nums">
            {t.record(save.stats[selected]?.kills ?? 0, formatHearts(save.stats[selected]?.damageTaken ?? 0))}
          </p>
        </div>
      </div>
      <div ref={actions} className="flex flex-wrap justify-center gap-2">
        <MenuButton back onClick={onBack} icon="back">
          {t.back}
        </MenuButton>
        <MenuButton primary onClick={onNext} icon={horde ? 'fight' : 'play'}>
          {horde ? t.fight : t.go}
        </MenuButton>
      </div>
    </>
  );
  return modal ? <Overlay wide>{body}</Overlay> : <Screen className="gap-4">{body}</Screen>;
}

// --- In-run overlays ----------------------------------------------------------------------------------

export function PauseOverlay({
  subtitle,
  goo,
  onToggleGoo,
  onResume,
  onRetry,
  onSettings,
  onQuit,
}: {
  /** The stage being played (number and name). */
  subtitle: string;
  goo: boolean;
  onToggleGoo: () => void;
  onResume: () => void;
  onRetry: () => void;
  onSettings: () => void;
  onQuit: () => void;
}) {
  const t = useTranslation(metralhadoresText).pause;
  return (
    <PauseMenu
      onResume={onResume}
      onRestart={onRetry}
      onSettings={onSettings}
      onQuit={onQuit}
      actions={[
        {
          label: goo ? t.gooOn : t.gooOff,
          icon: <Droplets className="size-4" aria-hidden="true" />,
          onClick: onToggleGoo,
        },
      ]}
    >
      <p className="-mt-2 font-display text-lg font-black text-white/85">{subtitle}</p>
      <ControlsHelp />
    </PauseMenu>
  );
}

export type RunStats = { time: number; kills: number; bestCombo: number; hits: number; score: number };

/** This run's splats, most first: a trophy portrait and a count for each mutant or boss. */
function KillTally({ kills }: { kills: Partial<Record<Foe, number>> }) {
  const t = useTranslation(metralhadoresText).results;
  const language = useLanguage();
  const rows = (Object.entries(kills) as [Foe, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  if (!rows.length) return null;
  return (
    <div className="w-full max-w-md">
      <p className="mb-1 text-xs font-black tracking-widest text-white/60 uppercase">{t.tally}</p>
      <ul className="flex flex-wrap justify-center gap-1.5">
        {rows.map(([foe, n]) => (
          <li
            key={foe}
            title={foeName(language, foe)}
            className="flex items-center gap-0.5 rounded-lg bg-black/35 py-0.5 pr-1.5 pl-0.5 text-xs font-black tabular-nums"
          >
            <SheetCell art={foeArt(foe)} className="w-7" />
            <span className="sr-only">{foeName(language, foe)}</span>×{n}
          </li>
        ))}
      </ul>
    </div>
  );
}

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Three stars per friend, one lit per Biotônico level they have. */
function TonicStars({ level, label }: { level: number; label: string }) {
  return (
    <span className="inline-flex" role="img" aria-label={label} title={label}>
      {Array.from({ length: TONIC_MAX }, (_, i) => (
        <Star
          key={i}
          className={clsx('size-3', i < level ? 'fill-orange-300 text-orange-300' : 'text-white/30')}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

/** How close a friend is to their next bottle: ambushes toward a drop, kills toward a free one. */
function TonicNext({ save, id }: { save: SaveData; id: CharacterId }) {
  const t = useTranslation(metralhadoresText).character;
  const { due, campaignKills, kills } = tonicProgress(save, id);
  const [first, second] = TONIC_GIFT_KILLS;
  const gift =
    campaignKills < first
      ? ([campaignKills, first] as const)
      : kills < second
        ? ([kills, second] as const)
        : null;
  return (
    <p className="text-left text-xs text-white/70 tabular-nums">
      {t.tonicDue(due, TONIC_CHECKPOINTS)}
      {gift && (
        <>
          <br />
          {t.tonicGift(gift[0], gift[1])}
        </>
      )}
    </p>
  );
}

/** A free Biotônico the run's kills just earned: who got it, and their new `level`. */
type TonicGift = { id: CharacterId; level: number };

function TonicGiftLine({ gift, megamix }: { gift: TonicGift; megamix?: boolean }) {
  const t = useTranslation(metralhadoresText);
  const name = CHARACTERS[gift.id].name;
  return (
    <div className="flex flex-col items-center">
      <p className="font-display font-black text-orange-300">
        {megamix ? t.results.megamixGift(name) : t.results.tonicGift(name)}
      </p>
      <p className="text-xs font-bold text-orange-200">
        {perkText(TONIC_UPGRADES[gift.id][gift.level - 1], t.perks)}
      </p>
    </div>
  );
}

export function StageClearOverlay({
  outcome,
  stats,
  hasNext,
  onNext,
  onReplay,
  onStages,
  horde,
  tonicKept,
  tonicGift,
  megamixGift,
  kills,
}: {
  outcome: ClearOutcome;
  stats: RunStats;
  kills: Partial<Record<Foe, number>>;
  /** The friend who drank this stage's Biotônico and kept it by clearing. */
  tonicKept?: string;
  tonicGift?: TonicGift;
  /** A Classic Megamix's first clear gifted the friend a Biotônico level. */
  megamixGift?: TonicGift;
  hasNext: boolean;
  onNext: () => void;
  onReplay: () => void;
  /** Back to the map (or the Trophy Room after a horde). */
  onStages: () => void;
  horde?: boolean;
}) {
  const t = useTranslation(metralhadoresText).results;
  const friend = outcome.rescued;
  return (
    <Overlay>
      <h2 className="font-display text-3xl font-black text-accent-bright">
        {horde ? t.hordeClear : t.clear}
      </h2>
      {friend && (
        <div className="flex items-center gap-3">
          <FriendPortrait id={friend} className="mt-pop w-20" />
          <p className="font-display text-lg font-black" style={{ color: CHARACTERS[friend].color }}>
            {outcome.newlyUnlocked ? t.joined(CHARACTERS[friend].name) : t.again(CHARACTERS[friend].name)}
          </p>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-0.5 text-sm">
        <dt className="text-white/70">{t.time}</dt>
        <dd className="text-right tabular-nums">{clock(stats.time)}</dd>
        <dt className="text-white/70">{t.kills}</dt>
        <dd className="text-right tabular-nums">{stats.kills}</dd>
        <dt className="text-white/70">{t.combo}</dt>
        <dd className="text-right tabular-nums">{stats.bestCombo}</dd>
        <dt className="text-white/70">{t.hits}</dt>
        <dd className="text-right tabular-nums">{stats.hits}</dd>
        <dt className="font-black">{t.score}</dt>
        <dd className="text-right font-black tabular-nums">{format(stats.score)}</dd>
      </dl>
      <KillTally kills={kills} />
      {tonicKept && <p className="font-display font-black text-orange-300">{t.tonicKept(tonicKept)}</p>}
      {tonicGift && <TonicGiftLine gift={tonicGift} />}
      {megamixGift && <TonicGiftLine gift={megamixGift} megamix />}
      {outcome.newBest && <p className="font-display font-black text-amber-300">{t.newBest}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {hasNext && (
          <MenuButton primary autoFocus onClick={onNext} icon="next">
            {t.next}
          </MenuButton>
        )}
        <MenuButton primary={!hasNext} autoFocus={!hasNext} onClick={onReplay} icon="retry">
          {t.replay}
        </MenuButton>
        <MenuButton back onClick={onStages} icon={horde ? 'trophies' : 'map'}>
          {horde ? t.trophies : t.stages}
        </MenuButton>
      </div>
    </Overlay>
  );
}

export function GameOverOverlay({
  kills,
  checkpoint,
  tonicGift,
  onRetry,
  onStages,
  horde,
}: {
  kills: Partial<Record<Foe, number>>;
  tonicGift?: TonicGift;
  /** Died past a NO ESCAPE!: Try again resumes right after the last one won. */
  checkpoint?: boolean;
  onRetry: () => void;
  onStages: () => void;
  horde?: boolean;
}) {
  const t = useTranslation(metralhadoresText).gameOver;
  return (
    <Overlay>
      <h2 className="font-display text-3xl font-black text-red-500">{t.heading}</h2>
      <p className="text-sm text-white/80">{t.body}</p>
      {checkpoint && <p className="text-sm font-bold text-accent-bright">{t.checkpoint}</p>}
      <KillTally kills={kills} />
      {tonicGift && <TonicGiftLine gift={tonicGift} />}
      <div className="flex flex-wrap justify-center gap-2">
        <MenuButton primary autoFocus onClick={onRetry} icon="retry">
          {t.retry}
        </MenuButton>
        <MenuButton back onClick={onStages} icon={horde ? 'trophies' : 'map'}>
          {horde ? t.trophies : t.stages}
        </MenuButton>
      </div>
    </Overlay>
  );
}

/** The whole gang plus the dogs, after Yvolanda goes splat. */
export function VictoryOverlay({ onContinue }: { onContinue: () => void }) {
  const t = useTranslation(metralhadoresText).victory;
  const mode = useRosterMode();
  const roster = charactersFor(mode);
  return (
    <Overlay wide>
      <h2 className="font-display text-4xl font-black text-accent-bright">{t.heading}</h2>
      <p className="max-w-md text-sm text-white/85">{t.body}</p>
      <div
        className={clsx('grid grid-cols-5 gap-1', roster.length > 9 ? 'sm:grid-cols-6' : 'sm:grid-cols-9')}
      >
        {roster.map((id) => (
          <FriendPortrait key={id} id={id} className="mt-bounce w-14" />
        ))}
      </div>
      <div className="flex justify-center gap-3">
        {rosterDogs(mode).map((dog, i) => (
          <div key={dog.id} className="w-14">
            <DogPicture dog={dog} flip={i % 2 === 1} />
          </div>
        ))}
      </div>
      <MenuButton primary autoFocus onClick={onContinue} icon="next">
        {t.continue}
      </MenuButton>
    </Overlay>
  );
}
