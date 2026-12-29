import { useControls } from '@shared/controls';
import { useLanguage, useTranslation } from '@shared/i18n';
import { Bindings, ControlBadge } from '@shared/ui/controls';
import clsx from 'clsx';
import { Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { PortraitIcon } from '../art/Portrait';
import { ToppingIcon } from '../art/ToppingIcon';
import { FRENZY_THRESHOLD } from '../engine/constants';
import type { HudSnapshot } from '../engine/types';
import { MODE_TEXT } from '../i18n/content';
import { text } from '../i18n/text';

export const money = (value: number) => `$${Math.round(value).toLocaleString('en-US')}`;

function Star({ fill }: { fill: number }) {
  const id = `star-${Math.round(fill * 100)}`;
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          <stop offset={fill} stopColor="#FACC15" />
          <stop offset={fill} stopColor="#4B3B2A" />
        </linearGradient>
      </defs>
      <path
        d="M12 2 L14.9 8.6 L22 9.3 L16.6 14 L18.2 21 L12 17.3 L5.8 21 L7.4 14 L2 9.3 L9.1 8.6 Z"
        fill={`url(#${id})`}
        stroke="#7C5A16"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StarMeter({ stars, size = 'md' }: { stars: number; size?: 'md' | 'lg' }) {
  const t = useTranslation(text).hud;
  const shown = Math.floor(stars * 2) / 2;
  return (
    <div className={clsx('flex', size === 'lg' && 'scale-150')} role="img" aria-label={t.approvalAria(shown)}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Star key={i} fill={Math.max(0, Math.min(1, shown - i))} />
      ))}
    </div>
  );
}

const BAR = 'from-[#92400e] to-[#78350f]';

export function TopBar({
  hud,
  stopName,
  muted,
  onToggleMute,
  onTogglePause,
}: {
  hud: HudSnapshot;
  stopName: string;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
}) {
  const language = useLanguage();
  const t = useTranslation(text).hud;
  const scheme = useControls();
  const goalFraction = Math.min(1, hud.cash / Math.max(1, hud.cashGoal));
  const frenzy = hud.frenzyTimer > 0;
  return (
    <div
      className={`absolute inset-x-0 top-0 flex h-[50px] items-center gap-4 bg-gradient-to-b ${BAR} px-3 text-amber-50 shadow-[0_2px_0_#facc15]`}
    >
      <div className="w-[170px] leading-tight">
        <div className="truncate font-display text-[15px] font-black tracking-wide">{stopName}</div>
        <div className="truncate text-[11px] font-semibold text-amber-200/80">
          {t.dayMode(hud.dayNumber, MODE_TEXT[language][hud.mode].name)}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="relative h-[34px] w-[26px] overflow-hidden rounded-b-lg rounded-t-sm border-2 border-sky-200/80 bg-sky-100/20">
          <div
            className="absolute inset-x-0 bottom-0 bg-emerald-400"
            style={{ height: `${goalFraction * 100}%` }}
          />
        </div>
        <div className="leading-tight">
          <div className="font-mono text-[18px] font-black tabular-nums">{money(hud.cash)}</div>
          <div
            className={clsx(
              'text-[11px] font-semibold',
              goalFraction >= 1 ? 'text-emerald-300' : 'text-amber-200/80',
            )}
          >
            {t.goal(money(hud.cashGoal))}
          </div>
        </div>
      </div>
      <div className="rounded-lg bg-black/25 px-3 py-1 text-center leading-tight">
        <div className="font-mono text-[18px] font-black tabular-nums">{hud.ordersRemaining}</div>
        <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/80">{t.toGo}</div>
      </div>
      <div
        className={clsx(
          'flex h-[38px] items-center gap-2 rounded-full px-3',
          frenzy ? 'animate-pulse bg-gradient-to-r from-amber-400 to-rose-500 text-white' : 'bg-black/25',
        )}
      >
        {frenzy ? (
          <span className="font-display text-[15px] font-black tracking-wide">
            {t.frenzy(Math.ceil(hud.frenzyTimer))}
          </span>
        ) : (
          <>
            {hud.comboToppingId ? (
              <ToppingIcon id={hud.comboToppingId} size={24} />
            ) : (
              <span className="text-[11px] font-bold text-amber-200/70">{t.combo}</span>
            )}
            <div className="flex gap-1" role="img" aria-label={t.comboAria(hud.comboCount, FRENZY_THRESHOLD)}>
              {Array.from({ length: FRENZY_THRESHOLD }, (_, i) => (
                <span
                  key={i}
                  className={clsx(
                    'h-3 w-3 rounded-full border border-amber-900/60',
                    i < hud.comboCount ? 'bg-amber-400' : 'bg-amber-50/15',
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>
      <div className="ml-auto flex flex-col items-center leading-none">
        <span className="text-[9px] font-black uppercase tracking-[0.18em] text-amber-200/80">
          {t.approval}
        </span>
        <StarMeter stars={hud.stars} />
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleMute}
          className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"
          aria-label={muted ? t.unmute : t.mute}
        >
          {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
        <button
          type="button"
          onClick={onTogglePause}
          className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"
          aria-label={hud.phase === 'paused' ? t.resume : t.pause}
        >
          {hud.phase === 'paused' ? <Play size={20} /> : <Pause size={20} />}
        </button>
        {scheme === 'xbox' && <ControlBadge scheme={scheme}>Menu</ControlBadge>}
      </div>
    </div>
  );
}

type HudText = (typeof text)['en']['hud'];

function waveLabel(hud: HudSnapshot, t: HudText): string | null {
  if (hud.mode === 'speed') return null;
  const wave = t.wave(Math.min(hud.waveIndex + 1, hud.waveCount), hud.waveCount);
  switch (hud.waveSubPhase) {
    case 'memorize':
      return `${wave} · ${t.memorize(Math.ceil(hud.waveTimer))}`;
    case 'reveal':
      return `${wave} · ${t.watch}`;
    case 'recall':
      return hud.mode === 'simon_says'
        ? `${wave} · ${t.next(hud.nextExpectedSequence + 1)}`
        : `${wave} · ${t.recall}`;
    case 'between':
      return t.waveCleared(wave);
    default:
      return wave;
  }
}

export function BottomTray({
  hud,
  onCancel,
  onCoupon,
}: {
  hud: HudSnapshot;
  onCancel: () => void;
  onCoupon: (index: number) => void;
}) {
  const t = useTranslation(text).hud;
  const scheme = useControls();
  const wave = waveLabel(hud, t);
  return (
    <div
      className={`absolute inset-x-0 bottom-0 flex h-[40px] items-center gap-3 bg-gradient-to-t ${BAR} px-3 text-amber-50 shadow-[0_-2px_0_#facc15]`}
    >
      <div
        className={clsx(
          'flex h-[32px] min-w-[190px] items-center gap-2 rounded-full pl-1 pr-1 text-[12px] font-bold',
          hud.heldCount > 0 ? 'bg-amber-50 text-[#78350f]' : 'bg-black/25 px-3 text-amber-200/70',
        )}
      >
        {hud.heldCount > 0 ? (
          <>
            <span className="grid h-[28px] w-[28px] place-items-center rounded-full bg-white">
              {hud.heldIsCriminal ? (
                <PortraitIcon archetype="thief" size={26} />
              ) : hud.heldIsHidden || !hud.heldToppingId ? (
                <span className="text-[16px] font-black text-indigo-500">?</span>
              ) : (
                <ToppingIcon id={hud.heldToppingId} size={24} />
              )}
            </span>
            <span>{hud.heldIsCriminal ? t.suspect : t.holding}</span>
            <span className="flex gap-1" role="img" aria-label={t.heldAria(hud.heldCount, hud.heldMaxStack)}>
              {Array.from({ length: hud.heldMaxStack }, (_, i) => (
                <span
                  key={i}
                  className={clsx(
                    'h-2.5 w-2.5 rounded-full',
                    i < hud.heldCount ? 'bg-rose-500' : 'bg-stone-300',
                  )}
                />
              ))}
            </span>
            {scheme === 'xbox' && !hud.heldIsCriminal && (
              <Bindings scheme={scheme} bindings={['LB', 'RB']} separator="" />
            )}
            <button
              type="button"
              onClick={onCancel}
              className="ml-auto grid h-[26px] w-[26px] place-items-center rounded-full bg-stone-800 text-white hover:bg-stone-700"
              aria-label={t.cancel}
            >
              <X size={15} />
            </button>
            {scheme !== 'touch' && (
              <span className="inline-flex rounded-md bg-stone-800 p-0.5">
                <ControlBadge scheme={scheme}>{scheme === 'xbox' ? 'B' : 'Esc'}</ControlBadge>
              </span>
            )}
          </>
        ) : (
          <span>{t.idle}</span>
        )}
      </div>
      {wave && <span className="rounded-full bg-indigo-500/80 px-3 py-1 text-[12px] font-bold">{wave}</span>}
      {hud.bankerTimer > 0 && (
        <span className="flex items-center gap-1 rounded-full bg-emerald-600/80 py-0.5 pl-0.5 pr-3 text-[12px] font-bold">
          <PortraitIcon archetype="banker" size={24} /> {t.autoTips(Math.ceil(hud.bankerTimer))}
        </span>
      )}
      {hud.monkTimer > 0 && hud.mode === 'speed' && (
        <span className="flex items-center gap-1 rounded-full bg-orange-600/80 py-0.5 pl-0.5 pr-3 text-[12px] font-bold">
          <PortraitIcon archetype="monk" size={24} /> {t.slowTime(Math.ceil(hud.monkTimer))}
        </span>
      )}
      {hud.calmNextWave && (
        <span className="flex items-center gap-1 rounded-full bg-orange-600/80 py-0.5 pl-0.5 pr-3 text-[12px] font-bold">
          <PortraitIcon archetype="monk" size={24} /> {t.longerPreview}
        </span>
      )}
      {hud.mode !== 'simon_says' && (
        <div className="ml-auto flex items-center gap-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-200/70">
            {t.coupons}
          </span>
          {hud.coupons.map((coupon, i) => (
            <button
              type="button"
              key={i}
              disabled={!coupon.affordable || hud.phase !== 'playing'}
              onClick={() => onCoupon(i)}
              className="flex h-[30px] items-center gap-1 rounded-lg border border-amber-200/30 bg-amber-50/10 pl-0.5 pr-2 text-[11px] font-black tabular-nums enabled:hover:bg-amber-50/25 disabled:opacity-40"
              aria-label={t.couponAria(i + 1, money(coupon.cost))}
            >
              <ToppingIcon id={coupon.toppingId} size={24} />
              {money(coupon.cost)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
