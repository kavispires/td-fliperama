import { useControls } from '@shared/controls';
import { useTranslation } from '@shared/i18n';
import { ControlBadge } from '@shared/ui/controls';
import clsx from 'clsx';
import { Bomb, Heart, Lock, Skull } from 'lucide-react';
import { useMemo } from 'react';
import { BOSS_NAMES } from '../engine/bosses';
import { CHARACTERS } from '../engine/characters';
import { STAGES, stageMarkers } from '../engine/stages';
import type { HudSnapshot } from '../engine/types';
import { metralhadoresText } from '../i18n/text';
import { BOMB_BINDING } from './Menus';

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
          const Icon = marker.kind === 'boss' ? Skull : Lock;
          return (
            <Icon
              key={i}
              aria-hidden="true"
              className={clsx(
                'absolute top-1/2 size-[2.4cqw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink p-[0.3cqw]',
                marker.kind === 'boss' ? 'text-rose-400' : passed ? 'text-white/40' : 'text-amber-300',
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

/** HP pips, bombs, score, combo, the boss bar and the flashing VAI → arrow (spec §10). */
export function HudOverlay({ hud }: { hud: HudSnapshot | null }) {
  const t = useTranslation(metralhadoresText).hud;
  const scheme = useControls();
  if (!hud) return null;
  // Touch already has an on-screen BOMB button.
  const bombKey = scheme === 'touch' ? undefined : BOMB_BINDING[scheme][0];
  return (
    <div className="pointer-events-none absolute inset-0 z-10 font-display text-[clamp(9px,2.6cqw,18px)] font-black text-white [text-shadow:0_2px_0_#000]">
      <div className="absolute top-[2%] left-[2%] flex flex-col gap-[0.6cqw]">
        <div className="flex gap-[0.5cqw]" role="img" aria-label={t.hp(hud.hp, hud.maxHp)}>
          {Array.from({ length: hud.maxHp }, (_, i) => (
            <Heart
              key={i}
              className={clsx(
                'size-[3.4cqw]',
                i < hud.hp ? 'fill-rose-500 text-rose-200' : 'fill-black/40 text-white/30',
              )}
              aria-hidden="true"
            />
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
            <span>{BOSS_NAMES[hud.bossId]}</span>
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
      {hud.showGoArrow && (
        <p className="mt-go absolute top-[42%] right-[4%] text-[1.8em] text-accent-bright">{t.go}</p>
      )}
    </div>
  );
}
