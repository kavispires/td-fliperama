import { useLanguage, useTranslation } from '@shared/i18n';
import { ButtonPrompt } from '@shared/ui/controls';
import clsx from 'clsx';
import { Coins, Pause, Ruler, Shield, Volume2, VolumeX } from 'lucide-react';
import { RIDERS } from '../engine/characters';
import { LETTERS } from '../engine/constants';
import type { CalloutId } from '../engine/types';
import { roleText, villainName } from '../i18n/content';
import { TEXT } from '../i18n/text';
import { BEAT_COLORS, LETTER_COLORS } from '../renderer/gameRenderer';
import { POWER_LOOK } from '../renderer/setPieces';
import { useRolimaControls } from './controls';
import { type HudSnapshot, hudLetters } from './hudState';
import { RiderPortrait } from './RiderPortrait';

export type Callout = { id: number; text: string; tone: 'good' | 'bad' | 'info' };

const TONES: Record<Callout['tone'], string> = {
  good: 'text-accent-bright',
  bad: 'text-rose-400',
  info: 'text-white',
};

/** A big pop-in line over the track (checkpoint, letters, buddies, fails). Pauses with the game. */
export function CalloutBanner({ callout, onDone }: { callout: Callout | null; onDone: () => void }) {
  if (!callout) return null;
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-[30%] z-10 flex justify-center"
      aria-live="polite"
    >
      <p
        key={callout.id}
        onAnimationEnd={onDone}
        className={clsx(
          'rx-callout px-2 text-center font-display text-[clamp(16px,6cqw,44px)] font-black tracking-wide italic',
          TONES[callout.tone],
        )}
      >
        {callout.text}
      </p>
    </div>
  );
}

/** The lift-hill countdown: a big 3, 2, 1, GO! in the middle of the track. `value` 0 is GO. */
export type Countdown = { id: number; value: 0 | 1 | 2 | 3 };

export function CountdownBanner({ countdown, onDone }: { countdown: Countdown | null; onDone: () => void }) {
  const go = useTranslation(TEXT).callouts.go;
  if (!countdown) return null;
  const isGo = countdown.value === 0;
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
      aria-live="assertive"
    >
      <p
        key={countdown.id}
        onAnimationEnd={onDone}
        className={clsx(
          'rx-count font-display font-black italic',
          isGo
            ? 'text-[clamp(40px,17cqw,140px)] text-accent-bright'
            : 'text-[clamp(48px,22cqw,180px)] text-white',
        )}
      >
        {isGo ? go : countdown.value}
      </p>
    </div>
  );
}

/** A tutorial prompt: the action's button for the current controller, then the hint. */
export type TutorialPrompt = { id: number; callout: CalloutId };

const PROMPT_ACTION: Partial<Record<CalloutId, 'jump' | 'lean'>> = { jump: 'jump', lean: 'lean' };

export function TutorialPromptBanner({
  prompt,
  onDone,
}: {
  prompt: TutorialPrompt | null;
  onDone: () => void;
}) {
  const t = useTranslation(TEXT).tutorial;
  const { bindings } = useRolimaControls();
  if (!prompt) return null;
  const action = PROMPT_ACTION[prompt.callout];
  // Leaning forward is the "right" half of the lean binding.
  const binding =
    action === 'lean'
      ? { ...bindings.lean, keyboard: ['→'], xbox: ['LS'], touch: ['▶'] }
      : action
        ? bindings[action]
        : null;
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-[17%] z-10 flex justify-center"
      aria-live="polite"
    >
      <p
        key={prompt.id}
        onAnimationEnd={onDone}
        className="rx-prompt rounded-2xl border-2 border-accent-bright/80 bg-black/70 px-[2.4cqw] py-[1cqw] font-display text-[clamp(14px,4.2cqw,32px)] font-black text-white [text-shadow:0_2px_3px_#000]"
      >
        {binding ? <ButtonPrompt binding={binding}>{t[prompt.callout]}</ButtonPrompt> : t[prompt.callout]}
      </p>
    </div>
  );
}

const PILL =
  'flex items-center gap-[0.8cqw] rounded-full border border-white/20 bg-black/55 px-[1.4cqw] py-[0.4cqw]';

/**
 * The ride HUD over the stage (sized in container units): coins, golden mug and the T-A-R-D-E tracker on the
 * left; ride progress (or Endless distance), chase timer and race place in the middle; pause and mute on the
 * right; the pair with the driver's role and the swap hint along the bottom.
 */
export function Hud({
  hud,
  muted,
  equalStats,
  showMeters = false,
  onPause,
  onToggleMute,
}: {
  hud: HudSnapshot;
  muted: boolean;
  equalStats: boolean;
  /** Settings > Display: the run's distance in meters, bottom left. */
  showMeters?: boolean;
  onPause: () => void;
  onToggleMute: () => void;
}) {
  const t = useTranslation(TEXT).hud;
  const language = useLanguage();
  const { bindings } = useRolimaControls();
  const letters = hudLetters(hud);
  const role = RIDERS[hud.front].role;
  const perksOff = equalStats;
  const chaseSeconds = hud.chase === null ? null : hud.chase / 10;
  const { beat, beatSolid } = hud;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 font-display text-[clamp(10px,2.6cqw,20px)] text-white select-none [text-shadow:0_1px_3px_#000]">
      <div className="absolute top-[2.5%] left-[2%] flex flex-col items-start gap-[0.8cqw]">
        <div className={PILL} role="img" aria-label={`${t.coins}: ${hud.coins}`}>
          <Coins className="size-[3.2cqw] text-amber-300" aria-hidden="true" />
          <span className="min-w-[4.5cqw] font-black tabular-nums">{hud.coins}</span>
          {hud.golden && (
            <span className="ml-[0.4cqw] text-[3cqw] leading-none" role="img" aria-label={t.golden}>
              🏆
            </span>
          )}
        </div>
        <div className={PILL} role="img" aria-label={`${t.letters}: ${letters.join(' ') || '—'}`}>
          {LETTERS.map((letter) => {
            const got = letters.includes(letter);
            return (
              <span
                key={letter}
                className={clsx(
                  'flex size-[3.6cqw] items-center justify-center rounded-full text-[2.2cqw] leading-none font-black',
                  got ? 'text-white' : 'border border-white/25 text-white/30',
                )}
                style={got ? { background: LETTER_COLORS[letter] } : undefined}
              >
                {letter}
              </span>
            );
          })}
        </div>
      </div>

      <div className="absolute top-[2.5%] left-1/2 flex w-[34%] -translate-x-1/2 flex-col items-center gap-[0.8cqw]">
        {hud.mode === 'ride' ? (
          <div
            className="relative h-[1.4cqw] w-full rounded-full border border-white/40 bg-black/55"
            role="progressbar"
            aria-label={t.progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(hud.progress / 10)}
          >
            <div className="h-full rounded-full bg-accent/85" style={{ width: `${hud.progress / 10}%` }} />
            <span
              className="absolute top-1/2 size-[2.6cqw] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-rose-600"
              style={{ left: `${hud.progress / 10}%` }}
              aria-hidden="true"
            />
            <span
              className="absolute top-1/2 left-1/2 h-[2.4cqw] w-[0.5cqw] -translate-x-1/2 -translate-y-1/2 rounded bg-sky-300"
              aria-hidden="true"
            />
            <span
              className="absolute top-1/2 -right-[1.6cqw] -translate-y-1/2 text-[2.6cqw]"
              aria-hidden="true"
            >
              🏁
            </span>
          </div>
        ) : (
          <div className={clsx(PILL, 'text-[3.4cqw] font-black tabular-nums')}>
            {t.distance(hud.meters.toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US'))}
          </div>
        )}
        {hud.power && (
          <div
            className={clsx(PILL, 'gap-[1cqw]', hud.powerLeft <= 20 && 'rx-pulse')}
            style={{ borderColor: POWER_LOOK[hud.power].color }}
            role="timer"
            aria-label={t.power(t.powers[hud.power], (hud.powerLeft / 10).toFixed(1))}
          >
            <span
              className="flex size-[3.4cqw] items-center justify-center rounded-full text-[2.2cqw] leading-none font-black text-black"
              style={{ background: POWER_LOOK[hud.power].color }}
              aria-hidden="true"
            >
              {POWER_LOOK[hud.power].glyph}
            </span>
            <span className="text-[2.2cqw] font-black">{t.powers[hud.power]}</span>
            <span
              className="relative h-[1cqw] w-[10cqw] overflow-hidden rounded-full bg-white/20"
              aria-hidden="true"
            >
              <span
                className="absolute inset-y-0 left-0 rounded-full"
                style={{
                  width: `${(100 * hud.powerLeft) / Math.max(1, hud.powerTotal)}%`,
                  background: POWER_LOOK[hud.power].color,
                }}
              />
            </span>
          </div>
        )}
        {beat !== null && beatSolid && (
          <div className={PILL} role="img" aria-label={t.beat(beat + 1, t.beatColors[beatSolid])}>
            {[0, 1, 2, 3].map((i) => {
              const lit = i <= beat;
              const warn = i === 3 && beat === 3;
              // The 4th dot warns in the colour about to turn solid.
              const color = BEAT_COLORS[warn ? (beatSolid === 'pink' ? 'cyan' : 'pink') : beatSolid];
              return (
                <span
                  key={i}
                  className={clsx('size-[2.2cqw] rounded-full border border-white/40', warn && 'scale-125')}
                  style={{ background: lit ? color : 'transparent' }}
                  aria-hidden="true"
                />
              );
            })}
          </div>
        )}
        {chaseSeconds !== null && hud.villain && (
          <div
            className={clsx(
              PILL,
              'border-rose-400/70 bg-rose-950/70',
              chaseSeconds <= 5 && 'rx-pulse border-rose-300 bg-rose-700/80',
            )}
            role="timer"
            aria-label={t.chase(villainName(hud.villain))}
          >
            <RiderPortrait id={hud.villain} size={22} className="-my-[0.6cqw] h-[4.4cqw]! w-auto!" />
            <span className="text-[3cqw] font-black tabular-nums">{chaseSeconds.toFixed(1)}</span>
          </div>
        )}
      </div>

      <div className="pointer-events-auto absolute top-[2.5%] right-[2%] flex gap-[1cqw]">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? t.unmute : t.mute}
          className="flex size-[6.5cqw] min-h-8 min-w-8 items-center justify-center rounded-full border border-white/25 bg-black/55 hover:bg-black/75"
        >
          {muted ? (
            <VolumeX className="size-1/2" aria-hidden="true" />
          ) : (
            <Volume2 className="size-1/2" aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={onPause}
          aria-label={t.pause}
          className="flex size-[6.5cqw] min-h-8 min-w-8 items-center justify-center rounded-full border border-white/25 bg-black/55 hover:bg-black/75"
        >
          <Pause className="size-1/2" aria-hidden="true" />
        </button>
      </div>
      {hud.combo > 1 && (
        <div
          key={hud.combo}
          className="rx-callout absolute top-[20%] left-[2%] text-[4cqw] font-black text-amber-300 italic"
          role="status"
          aria-label={t.combo(hud.combo)}
        >
          ×{hud.combo}
        </div>
      )}
      {hud.rank !== null && (
        <div
          className="absolute top-[13%] right-[2%] rounded-xl border border-white/25 bg-black/55 px-[1.6cqw] py-[0.2cqw] text-[4.4cqw] font-black italic"
          aria-live="polite"
        >
          <span
            className={hud.rank === 1 ? 'text-accent-bright' : hud.rank <= 3 ? 'text-white' : 'text-rose-400'}
          >
            {t.rank(hud.rank)}
          </span>
          <span className="text-[2.4cqw] text-white/60">/{hud.racers}</span>
        </div>
      )}

      {showMeters && (
        <div
          className={clsx(PILL, 'absolute bottom-[2.5%] left-[2%]')}
          role="img"
          aria-label={`${t.meters}: ${hud.meters} m`}
        >
          <Ruler className="size-[3cqw] text-sky-300" aria-hidden="true" />
          <span className="font-black tabular-nums">
            {t.distance(hud.meters.toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US'))}
          </span>
        </div>
      )}
      <div className="absolute right-[2%] bottom-[2.5%] flex items-end gap-[1cqw]">
        {hud.shield && (
          <div className={clsx(PILL, 'border-cyan-300/70')} role="img" aria-label={t.shield}>
            <Shield className="size-[3cqw] text-cyan-300" aria-hidden="true" />
          </div>
        )}
        <div className={clsx(PILL, 'rounded-2xl py-[0.6cqw]')}>
          <div
            className="flex flex-col items-center"
            role="img"
            aria-label={`${t.front}: ${RIDERS[hud.front].name}`}
          >
            <RiderPortrait id={hud.front} size={32} className="h-[6cqw]! w-auto!" />
            <span className="text-[1.9cqw] leading-tight font-black">{RIDERS[hud.front].name}</span>
            <span
              className={clsx(
                'text-[1.6cqw] leading-tight',
                perksOff ? 'text-white/45' : 'text-accent-bright',
              )}
            >
              {roleText(role, language).name}
            </span>
          </div>
          {hud.back ? (
            <div
              className="flex flex-col items-center opacity-80"
              role="img"
              aria-label={`${t.back}: ${RIDERS[hud.back].name}`}
            >
              <RiderPortrait id={hud.back} size={32} className="h-[5cqw]! w-auto!" />
              <span className="text-[1.7cqw] leading-tight">{RIDERS[hud.back].name}</span>
              <span className="text-[1.5cqw] leading-tight text-white/55">
                {roleText(RIDERS[hud.back].role, language).name}
              </span>
            </div>
          ) : (
            hud.lost && (
              <div className="flex max-w-[16cqw] flex-col items-center text-center text-[1.6cqw] leading-tight text-rose-300">
                <RiderPortrait
                  id={hud.lost}
                  size={32}
                  frame={2}
                  className="h-[4.4cqw]! w-auto! opacity-50 grayscale"
                />
                {t.lost(RIDERS[hud.lost].name)}
              </div>
            )
          )}
          {hud.back && (
            <span
              className={clsx(
                'self-center text-[1.8cqw] [&_kbd]:scale-90',
                hud.canSwap ? 'text-white' : 'text-white/35',
              )}
            >
              <ButtonPrompt binding={bindings.swap}>{t.swap}</ButtonPrompt>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
