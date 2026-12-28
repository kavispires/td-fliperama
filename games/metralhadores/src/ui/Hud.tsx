import { useControls } from '@shared/controls';
import { useLanguage, useTranslation } from '@shared/i18n';
import { ControlBadge } from '@shared/ui/controls';
import clsx from 'clsx';
import { Bomb, Heart, Lock, Skull, Swords } from 'lucide-react';
import { useMemo } from 'react';
import { CHARACTERS } from '../engine/characters';
import { formatHearts, QUARTERS } from '../engine/damage';
import { STAGES, stageMarkers } from '../engine/stages';
import type { HudSnapshot } from '../engine/types';
import { foeInfo, foeName } from '../i18n/content';
import { metralhadoresText } from '../i18n/text';
import { foeArt } from './foes';
import { BOMB_BINDING, DASH_BINDING } from './Menus';
import { SheetCell } from './SheetCell';

export type Banner = { id: number; text: string; tone: 'stage' | 'alarm' | 'boss' | 'good' | 'bad' };

const TONES: Record<Banner['tone'], string> = {
  stage: 'text-white',
  alarm: 'text-amber-300',
  boss: 'text-rose-400',
  good: 'text-accent-bright',
  bad: 'text-red-500',
};

export function BannerCallout({ banner, onDone }: { banner: Banner | null; onDone: () => void }) {
  if (!banner) return null;
  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-[28%] z-10 flex justify-center"
      aria-live="polite"
    >
      <p
        key={banner.id}
        onAnimationEnd={onDone}
        className={clsx(
          'mt-banner px-2 text-center font-display text-[clamp(16px,5.5cqw,42px)] font-black tracking-wide',
          TONES[banner.tone],
        )}
      >
        {banner.text}
      </p>
    </div>
  );
}

const format = (n: number) => n.toLocaleString('en-US');

/** The stage tracker under the pause button: distance walked, the ambush locks and the boss at the end. */
function ProgressTracker({ hud }: { hud: HudSnapshot }) {
  const t = useTranslation(metralhadoresText).hud;
  const markers = useMemo(() => stageMarkers(STAGES[hud.stageIndex]), [hud.stageIndex]);
  const percent = hud.progress * 100;
  return (
    <div
      className="absolute inset-x-[30%] top-[7.5%]"
      role="progressbar"
      aria-label={t.progress}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
    >
      <div className="relative h-[1cqw] rounded-full border border-white/40 bg-black/55">
        <div className="h-full rounded-full bg-accent/80" style={{ width: `${percent}%` }} />
        {markers.map((marker, i) => {
          const passed = hud.progress >= marker.at && marker.kind === 'lock';
          const Icon = marker.kind === 'boss' ? Skull : marker.kind === 'horde' ? Swords : Lock;
          return (
            <Icon
              key={i}
              aria-hidden="true"
              className={clsx(
                'absolute top-1/2 size-[2.4cqw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink p-[0.3cqw]',
                marker.kind !== 'lock' ? 'text-rose-400' : passed ? 'text-white/40' : 'text-amber-300',
              )}
              style={{ left: `${marker.at * 100}%` }}
            />
          );
        })}
        <span
          aria-hidden="true"
          className="absolute top-1/2 size-[1.9cqw] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_0_#000] transition-[left] duration-200"
          style={{ left: `${percent}%`, backgroundColor: CHARACTERS[hud.characterId].color }}
        />
      </div>
    </div>
  );
}

/** Each quadrant's outer corner path, clockwise from the bottom-left. */
const QUADRANTS = [
  '50% 100%, 0% 100%, 0% 50%',
  '0% 50%, 0% 0%, 50% 0%',
  '50% 0%, 100% 0%, 100% 50%',
  '100% 50%, 100% 100%, 50% 100%',
];

/** The heart's filled quadrants (0–4), clockwise from the bottom-left, as a wedge out of the centre. */
function quadrantClip(quarters: number): string {
  if (quarters >= QUARTERS) return 'none';
  return `polygon(50% 50%, ${QUADRANTS.slice(0, quarters).join(', ')})`;
}

/** One HUD heart split into four quadrants, `quarters` (0–4) of them filled. */
function HeartGauge({ quarters }: { quarters: number }) {
  return (
    <span className="relative inline-block size-[3.4cqw]" data-quarters={quarters}>
      <Heart className="absolute inset-0 size-full fill-black/40 text-white/30" aria-hidden="true" />
      {quarters > 0 && (
        <Heart
          className="absolute inset-0 size-full fill-rose-500 text-rose-200"
          style={{ clipPath: quadrantClip(quarters) }}
          aria-hidden="true"
        />
      )}
    </span>
  );
}

/** HP pips, bombs, score, combo, the boss bar and the flashing VAI → arrow (spec §10). */
export function HudOverlay({ hud }: { hud: HudSnapshot | null }) {
  const t = useTranslation(metralhadoresText).hud;
  const language = useLanguage();
  const scheme = useControls();
  if (!hud) return null;
  // Touch already has an on-screen BOMB button.
  const bombKey = scheme === 'touch' ? undefined : BOMB_BINDING[scheme][0];
  return (
    <div className="pointer-events-none absolute inset-0 z-10 font-display text-[clamp(9px,2.6cqw,18px)] font-black text-white [text-shadow:0_2px_0_#000]">
      <div className="absolute top-[2%] left-[2%] flex flex-col gap-[0.6cqw]">
        <div
          className="flex gap-[0.5cqw]"
          role="img"
          aria-label={t.hp(formatHearts(hud.hp), formatHearts(hud.maxHp))}
        >
          {Array.from({ length: Math.ceil(hud.maxHp / QUARTERS) }, (_, i) => (
            <HeartGauge key={i} quarters={Math.max(0, Math.min(QUARTERS, hud.hp - i * QUARTERS))} />
          ))}
        </div>
        <div className="flex items-center gap-[0.5cqw]" role="img" aria-label={`${t.bombs} ${hud.bombs}`}>
          {Array.from({ length: hud.bombs }, (_, i) => (
            <Bomb key={i} className="size-[3cqw] fill-zinc-800 text-amber-300" aria-hidden="true" />
          ))}
          {hud.bombs > 0 && bombKey && (
            <span className="ml-[0.4cqw] inline-flex [text-shadow:none]">
              <ControlBadge scheme={scheme}>{bombKey}</ControlBadge>
            </span>
          )}
        </div>
        <div
          className="h-[0.7cqw] w-[10cqw] overflow-hidden rounded-full bg-black/50"
          role="img"
          aria-label={`${Math.round(hud.dashReadyRatio * 100)}%`}
        >
          <div
            className={clsx('h-full', hud.dashReadyRatio >= 1 ? 'bg-accent-bright' : 'bg-white/40')}
            style={{ width: `${hud.dashReadyRatio * 100}%` }}
          />
        </div>
      </div>
      <ProgressTracker hud={hud} />
      <div className="absolute top-[2%] right-[2%] text-right">
        <p className="text-[1.5em] leading-none text-white/70">{t.score}</p>
        <p className="text-[2em] leading-tight tabular-nums">{format(hud.score)}</p>
        {hud.combo >= 3 && (
          <p className="text-[1.2em] text-accent-bright tabular-nums">{t.combo(hud.combo)}</p>
        )}
        {hud.overchargeSec > 0 && (
          <p className="text-[1.1em] text-amber-300">TURBO {Math.ceil(hud.overchargeSec)}</p>
        )}
      </div>
      {hud.bossId && hud.bossHpRatio > 0 && (
        <div className="absolute inset-x-[18%] bottom-[3%]">
          <div className="flex items-baseline justify-between text-[0.8em]">
            <span>{foeName(language, hud.bossId)}</span>
            {hud.bossId === 'yvolanda' && (
              <span className="text-[0.85em] text-fuchsia-300">{t.phase(hud.bossPhase)}</span>
            )}
          </div>
          <div className="h-[1.6cqw] overflow-hidden rounded-full border border-white/40 bg-black/60">
            <div
              className={clsx(
                'h-full transition-[width] duration-150',
                hud.bossId === 'yvolanda' ? 'bg-fuchsia-500' : 'bg-rose-500',
              )}
              style={{ width: `${hud.bossHpRatio * 100}%` }}
            />
          </div>
        </div>
      )}
      {hud.horde && (
        <div className="absolute inset-x-[18%] bottom-[3%]">
          <div className="flex items-baseline justify-between text-[0.8em]">
            <span>{t.finalHorde}</span>
            <span className="text-[0.85em] text-amber-300">{t.wave(hud.horde.wave, hud.horde.waves)}</span>
          </div>
          <div className="h-[1.6cqw] overflow-hidden rounded-full border border-white/40 bg-black/60">
            <div
              className="h-full bg-amber-500 transition-[width] duration-150"
              style={{ width: `${hud.horde.remaining * 100}%` }}
            />
          </div>
        </div>
      )}
      {hud.showGoArrow && (
        <p className="mt-go absolute top-[42%] right-[4%] text-[1.8em] text-accent-bright">{t.go}</p>
      )}
    </div>
  );
}

/** While the action holds for a boss's entrance: who it is, what it's made of and how it fights. */
export function BossIntroCard({ hud }: { hud: HudSnapshot | null }) {
  const t = useTranslation(metralhadoresText).hud;
  const language = useLanguage();
  const scheme = useControls();
  if (hud?.phase !== 'boss_intro' || !hud.bossId) return null;
  const info = foeInfo(language, hud.bossId);
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-[3cqw]">
      <section
        aria-live="polite"
        aria-label={foeName(language, hud.bossId)}
        className="mt-boss-card flex max-h-full w-[min(92%,44rem)] items-center gap-[3cqw] overflow-hidden rounded-2xl border-2 border-rose-500/70 bg-ink-soft/95 p-[2.5cqw] text-left shadow-2xl"
      >
        <SheetCell art={foeArt(hud.bossId)} className="w-[24cqw] max-w-48 shrink-0" />
        <div className="flex min-w-0 flex-col gap-[0.8cqw]">
          <p className="text-[clamp(9px,1.8cqw,14px)] font-bold tracking-[0.25em] text-rose-300 uppercase">
            {hud.bossId === 'yvolanda' ? t.finalBoss : t.bossIntro}
          </p>
          <h2 className="font-display text-[clamp(18px,5cqw,44px)] leading-none font-black text-white">
            {foeName(language, hud.bossId)}
          </h2>
          <p className="text-[clamp(9px,1.9cqw,15px)] text-amber-200 italic">{info.combo}</p>
          <p className="text-[clamp(9px,2cqw,16px)] text-white/85">{info.role}</p>
          <p className="mt-[0.5cqw] inline-flex items-center gap-2 text-[clamp(9px,1.7cqw,13px)] text-white/60">
            <ControlBadge scheme={scheme}>{DASH_BINDING[scheme][0]}</ControlBadge> {t.skip}
          </p>
        </div>
      </section>
    </div>
  );
}
