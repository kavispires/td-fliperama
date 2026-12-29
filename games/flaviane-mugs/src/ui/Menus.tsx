import { useControls } from '@shared/controls';
import { connectedGamepad, padPressed } from '@shared/gamepad';
import { type Language, useLanguage, useTranslation } from '@shared/i18n';
import { loadedImage } from '@shared/preload';
import { Bindings } from '@shared/ui/controls';
import { Logo, MenuButton, Overlay, Screen, TitleBackdrop, TitleExtras } from '@shared/ui/kit';
import clsx from 'clsx';
import { Brain, Crown, Lock, Music, Star, Trophy, Zap } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PortraitIcon } from '../art/Portrait';
import { ToppingIcon } from '../art/ToppingIcon';
import { CITIES } from '../engine/cities';
import { MASTER_CHEF_BONUS } from '../engine/constants';
import { ARCHETYPES } from '../engine/customers';
import { generateDayDefinition } from '../engine/days';
import { ELECTORAL_MUGS_GOAL, electoralMugs } from '../engine/progression';
import { levelStats, productMaxStack, TOPPINGS } from '../engine/toppings';
import type { CustomerArchetype, DayResult, GameMode } from '../engine/types';
import {
  ARCHETYPE_TEXT,
  type Friend,
  MODE_TEXT,
  PRODUCT_TEXT,
  productName,
  STOP_TEXT,
  stopName,
  TAGLINES,
  tierName,
} from '../i18n/content';
import { text } from '../i18n/text';
import { ControlsCard } from './controlBindings';
import { money, StarMeter } from './GameHud';

const CARD = 'rounded-2xl border border-white/10 bg-ink-soft/90 shadow-xl shadow-black/30';
const HEADING = 'font-display text-3xl font-black italic sm:text-4xl';
/** Gold keyboard / pad focus ring for buttons outside the kit. */
const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
/** Results pop up right after play: ignore presses still being mashed for this long. */
export const RESULT_INPUT_DELAY = 1000;

export const MODES: Array<{ id: GameMode; icon: typeof Zap }> = [
  { id: 'speed', icon: Zap },
  { id: 'memory', icon: Brain },
  { id: 'simon_says', icon: Music },
];

const CUSTOMER_ORDER: CustomerArchetype[] = [
  'regular_a',
  'regular_b',
  'movie_star',
  'banker',
  'monk',
  'gossip',
  'clown',
  'policeman',
  'crank_caller',
  'thief',
  'graffiti_artist',
];

/** Cycles the tagline variations every few seconds, starting with the main one. */
function useRotatingTagline(language: Language): string {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setIndex((i) => i + 1), 3200);
    return () => window.clearInterval(timer);
  }, []);
  const taglines = TAGLINES[language];
  return taglines[index % taglines.length];
}

/** The title-screen poster, used once someone drops `public/flaviane-mugs/poster.jpg` in; preloaded in `main.tsx`. */
export const POSTER_URL = `${import.meta.env.BASE_URL}flaviane-mugs/poster.jpg`;

/** Localized game name: Flaviane Mugs / Xícaras Flaviane. */
export function gameTitle(language: Language): string {
  return language === 'pt' ? 'Xícaras Flaviane' : 'Flaviane Mugs';
}

function MugMark() {
  return (
    <svg width="104" height="90" viewBox="-60 -52 120 104" aria-hidden="true" className="drop-shadow-xl">
      <g className="fm-wobble">
        <path
          d="M26 -18 q26 0 26 22 q0 22 -26 22"
          fill="none"
          stroke="#78350F"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M26 -18 q26 0 26 22 q0 22 -26 22"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M-40 -34 h70 v64 q0 12 -12 12 h-46 q-12 0 -12 -12 Z"
          fill="#FFFFFF"
          stroke="#78350F"
          strokeWidth="4"
        />
        <ellipse cx="-5" cy="-34" rx="35" ry="6" fill="#FEF9C3" stroke="#78350F" strokeWidth="3" />
        <rect x="-34" y="-14" width="58" height="30" rx="6" fill="#FACC15" />
        <text x="-5" y="7" textAnchor="middle" fontSize="18" fontWeight="900" fill="#78350F">
          FLAV
        </text>
      </g>
      {[
        [-50, -40],
        [50, -44],
        [-54, 30],
      ].map(([x, y]) => (
        <path
          key={`${x}${y}`}
          transform={`translate(${x} ${y})`}
          d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z"
          fill="#FACC15"
        />
      ))}
    </svg>
  );
}

const TEXT_SHADOW = '[text-shadow:0_1px_4px_#000]';

export function TitleScreen({
  mode,
  ownedCount,
  unlockedCity,
  stopsCleared,
  onMode,
  onHowTo,
  onDemo,
  onSettings,
  onReset,
}: {
  /** The last mode played, highlighted as the main action. */
  mode: GameMode;
  ownedCount: number;
  unlockedCity: number;
  stopsCleared: number;
  onMode: (mode: GameMode) => void;
  onHowTo: () => void;
  onDemo: () => void;
  onSettings: () => void;
  onReset: () => void;
}) {
  const language = useLanguage();
  const t = useTranslation(text).title;
  const tagline = useRotatingTagline(language);
  const [confirmReset, setConfirmReset] = useState(false);
  const poster = !!loadedImage(POSTER_URL);
  const stats: [string, string][] = [
    [t.stopsOpen, `${unlockedCity + 1}/${CITIES.length}`],
    [t.products, `${ownedCount}/${TOPPINGS.length}`],
    [
      t.electoralMugs,
      `${electoralMugs(stopsCleared).toLocaleString('en-US')}/${ELECTORAL_MUGS_GOAL.toLocaleString('en-US')}`,
    ],
  ];
  return (
    <Screen className={clsx('relative isolate', poster ? 'justify-end pb-14' : 'justify-center')}>
      {poster ? (
        <>
          <TitleBackdrop src={POSTER_URL} />
          <h1 className="sr-only">{gameTitle(language)}</h1>
        </>
      ) : (
        <>
          <MugMark />
          <Logo>{gameTitle(language)}</Logo>
        </>
      )}
      <p
        className={clsx(
          'min-h-7 text-center font-display text-xl font-bold text-white/85 italic',
          TEXT_SHADOW,
        )}
        aria-live="polite"
      >
        {tagline}
      </p>
      <div className="flex w-full max-w-sm flex-col gap-3">
        {MODES.map(({ id, icon: Icon }) => (
          <MenuButton
            key={id}
            primary={id === mode}
            autoFocus={id === mode}
            onClick={() => onMode(id)}
            describedBy={`fm-mode-${id}`}
          >
            <span className="flex flex-col items-center leading-tight">
              <span className="inline-flex items-center gap-1.5">
                <Icon className="size-4" aria-hidden="true" /> {MODE_TEXT[language][id].name}
              </span>
              <span
                id={`fm-mode-${id}`}
                className="text-[0.6875rem] font-bold tracking-normal normal-case opacity-80"
              >
                {MODE_TEXT[language][id].blurb}
              </span>
            </span>
          </MenuButton>
        ))}
        <TitleExtras onHowTo={onHowTo} onDemo={onDemo} onSettings={onSettings} />
      </div>
      <dl className="flex flex-wrap justify-center gap-x-5 gap-y-1 rounded-2xl border border-white/10 bg-ink/70 px-4 py-2 text-sm backdrop-blur-sm">
        {stats.map(([label, value]) => (
          <div key={label} className="flex items-center gap-1.5">
            <dt className="text-white/60">{label}</dt>
            <dd className="font-mono text-accent-bright">{value}</dd>
          </div>
        ))}
      </dl>
      <p className={clsx('max-w-xl text-center text-sm text-white/60', TEXT_SHADOW)}>{t.pitch}</p>
      <div
        className={clsx(
          'flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-white/60',
          TEXT_SHADOW,
        )}
      >
        {confirmReset ? (
          <span className="inline-flex flex-wrap items-center justify-center gap-2">
            {t.erase}
            <button
              type="button"
              className={clsx('font-bold text-rose-300 hover:text-rose-200', FOCUS)}
              onClick={() => {
                onReset();
                setConfirmReset(false);
              }}
            >
              {t.confirmReset}
            </button>
            <button
              type="button"
              className={clsx('hover:text-white', FOCUS)}
              onClick={() => setConfirmReset(false)}
            >
              {t.keep}
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className={clsx('hover:text-white', FOCUS)}
          >
            {t.reset}
          </button>
        )}
      </div>
    </Screen>
  );
}

export function ModeTabs({ mode, onMode }: { mode: GameMode; onMode: (mode: GameMode) => void }) {
  const language = useLanguage();
  return (
    <div className="flex flex-wrap justify-center gap-1 rounded-xl border border-white/10 bg-black/30 p-1">
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          aria-pressed={m.id === mode}
          onClick={() => onMode(m.id)}
          className={clsx(
            'font-display flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-black tracking-wide uppercase transition focus-visible:outline-2 focus-visible:outline-accent-bright',
            m.id === mode ? 'bg-accent text-ink' : 'text-white/70 hover:bg-white/10 hover:text-white',
          )}
        >
          <m.icon className="size-4" aria-hidden="true" /> {MODE_TEXT[language][m.id].name}
        </button>
      ))}
    </div>
  );
}

const THEME_BG: Record<string, string> = {
  suburb: 'from-emerald-500/40 to-lime-700/30',
  metro: 'from-slate-400/40 to-sky-700/30',
  beach: 'from-amber-300/40 to-cyan-600/30',
  arctic: 'from-sky-200/40 to-indigo-500/30',
  moon: 'from-slate-300/40 to-slate-700/30',
  mars: 'from-orange-500/40 to-red-800/30',
};

export function CityMap({
  mode,
  unlockedCity,
  bestScores,
  onMode,
  onCity,
  onBack,
}: {
  mode: GameMode;
  unlockedCity: number;
  bestScores: Record<string, number>;
  onMode: (mode: GameMode) => void;
  onCity: (index: number) => void;
  onBack: () => void;
}) {
  const language = useLanguage();
  const t = useTranslation(text).map;
  const next = Math.min(unlockedCity, CITIES.length - 1);
  return (
    <Screen className="max-w-6xl">
      <h2 className={HEADING}>{t.heading}</h2>
      <ModeTabs mode={mode} onMode={onMode} />
      <div className="grid w-full gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {CITIES.map((city) => {
          const locked = city.index > unlockedCity;
          const best = bestScores[city.id];
          const fresh = city.newArchetypes.filter((a) => a !== 'policeman');
          return (
            <button
              key={city.id}
              type="button"
              disabled={locked}
              // biome-ignore lint/a11y/noAutofocus: keyboard and pad players start on the newest stop
              autoFocus={city.index === next}
              data-pad-default={city.index === next ? '' : undefined}
              onClick={() => onCity(city.index)}
              className={clsx(
                CARD,
                'relative flex flex-col gap-2 overflow-hidden bg-gradient-to-br p-4 text-left transition',
                FOCUS,
                THEME_BG[city.theme],
                locked
                  ? 'cursor-not-allowed opacity-45 grayscale'
                  : 'hover:-translate-y-1 hover:border-accent-bright/60',
              )}
            >
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/40 font-mono text-sm font-black">
                  {city.index + 1}
                </span>
                <span className="font-display text-xl font-black leading-tight">
                  {stopName(city.id, language)}
                </span>
                {locked && <Lock size={18} className="ml-auto shrink-0" />}
              </div>
              <div className="text-xs font-semibold text-white/75">
                {t.bays(city.kitchenSlots.length)} · {t.houses(city.customerSlots.length)} ·{' '}
                {city.policeSlot ? t.fraudDesk : t.noFraudDesk}
              </div>
              <div className="flex min-h-8.5 items-center gap-1">
                {fresh.map((a) => (
                  <span
                    key={a}
                    title={ARCHETYPE_TEXT[language][a].name}
                    className="rounded-full bg-amber-50/90"
                  >
                    <PortraitIcon archetype={a} size={30} />
                  </span>
                ))}
                {fresh.length === 0 && <span className="text-xs text-white/60">{t.fullRoster}</span>}
              </div>
              <div className="flex items-center gap-1 text-sm font-bold text-accent-bright">
                <Trophy size={14} /> {best ? money(best) : '—'}
              </div>
            </button>
          );
        })}
      </div>
      <MenuButton icon="home" back onClick={onBack}>
        {t.home}
      </MenuButton>
    </Screen>
  );
}

/** The 1-line perk tag shown under a product; day-wide perks say “today”. */
export function PerkTag({ id, className }: { id: string; className?: string }) {
  const language = useLanguage();
  const product = PRODUCT_TEXT[language][id];
  if (!product) return null;
  return (
    <span className={clsx('text-center text-[0.6875rem] font-bold leading-tight', className)}>
      {product.perk}
    </span>
  );
}

/** Q / E on the keyboard and LB / RB on a pad step the selected bay slot, wrapping around. */
function useSlotFlipping(slots: number, setSelected: (update: (slot: number) => number) => void) {
  useEffect(() => {
    if (slots === 0) return;
    const flip = (step: number) => setSelected((slot) => (slot + step + slots) % slots);
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector('dialog[open]')) return;
      if (event.code === 'KeyQ') flip(-1);
      else if (event.code === 'KeyE') flip(1);
    };
    let raf = 0;
    let held = { lb: true, rb: true };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const pad = connectedGamepad();
      const lb = padPressed(pad, 4);
      const rb = padPressed(pad, 5);
      // Both bumpers together belong to the hub link, so only a lone bumper flips.
      if (lb && !held.lb && !rb) flip(-1);
      else if (rb && !held.rb && !lb) flip(1);
      held = { lb, rb };
    };
    raf = requestAnimationFrame(loop);
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [slots, setSelected]);
}

export function KitchenSetup({
  mode,
  cityIndex,
  dayNumber,
  assignment,
  options,
  levels,
  onAssign,
  onStart,
  onBack,
}: {
  mode: GameMode;
  cityIndex: number;
  dayNumber: 1 | 2 | 3;
  assignment: string[];
  options: string[];
  levels: Record<string, number>;
  onAssign: (slot: number, toppingId: string) => void;
  onStart: () => void;
  onBack: () => void;
}) {
  const language = useLanguage();
  const t = useTranslation(text).setup;
  const [selected, setSelected] = useState(0);
  const scheme = useControls();
  const slots = assignment.length;
  useSlotFlipping(slots, setSelected);
  const city = CITIES[cityIndex];
  const day = generateDayDefinition(city, dayNumber, mode);
  const ready = assignment.length === city.kitchenSlots.length;
  const fresh = dayNumber === 1 ? city.newArchetypes : [];
  return (
    <Screen className="items-stretch">
      <header className="flex flex-wrap items-center gap-4">
        <div>
          <div className="text-sm font-bold uppercase tracking-[0.2em] text-accent-bright">
            {t.dayOf(MODE_TEXT[language][mode].name, dayNumber)}
          </div>
          <h2 className="font-display text-4xl font-black italic leading-none">
            {stopName(city.id, language)}
          </h2>
        </div>
        <div className="ml-auto flex gap-6 text-center">
          <div>
            <div className="font-mono text-2xl font-black">{day.totalOrders}</div>
            <div className="text-xs uppercase tracking-wider text-white/60">{t.orders}</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-black">{money(day.cashGoal)}</div>
            <div className="text-xs uppercase tracking-wider text-white/60">{t.goal}</div>
          </div>
        </div>
      </header>

      {fresh.length > 0 && (
        <section className={clsx(CARD, 'p-4')}>
          <h3 className="mb-3 font-display text-xl font-black">{t.newCallers}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {fresh.map((a) => (
              <div key={a} className="flex items-center gap-3">
                <span className="shrink-0 rounded-full bg-amber-50/90">
                  <PortraitIcon archetype={a} size={44} />
                </span>
                <div>
                  <div className="font-bold">{ARCHETYPE_TEXT[language][a].name}</div>
                  <div className="text-sm text-white/70">{ARCHETYPE_TEXT[language][a].description}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className={clsx(CARD, 'p-4')}>
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-display text-xl font-black">{t.heading}</h3>
          {scheme !== 'touch' && slots > 1 && (
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-white/70">
              <Bindings scheme={scheme} bindings={scheme === 'xbox' ? ['LB', 'RB'] : ['Q', 'E']} />
              {t.switchBay}
            </span>
          )}
        </div>
        <p className="mb-3 text-sm text-white/70">{t.intro}</p>
        <div className="flex flex-wrap gap-3">
          {assignment.map((id, slot) => {
            const level = levels[id] ?? 1;
            return (
              <button
                key={slot}
                type="button"
                onClick={() => setSelected(slot)}
                className={clsx(
                  'flex w-40 flex-col items-center gap-1 rounded-xl border-2 bg-amber-50 p-3 text-ink transition',
                  FOCUS,
                  slot === selected
                    ? 'border-accent ring-4 ring-accent/40'
                    : 'border-transparent opacity-90 hover:opacity-100',
                )}
              >
                <span className="text-xs font-black uppercase tracking-wider text-[#a16207]">
                  {t.bay(slot + 1)}
                </span>
                <ToppingIcon id={id} size={46} />
                <span className="text-center text-sm font-bold leading-tight">
                  {productName(id, language)}
                </span>
                <span className="text-xs font-semibold text-ink/70">
                  {t.stats(
                    tierName(level, language),
                    money(levelStats(level).baseValue),
                    productMaxStack(id, level),
                  )}
                </span>
                <PerkTag id={id} className="rounded-md bg-[#78350f] px-1.5 py-0.5 text-[#fde68a]" />
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {options.map((id) => {
            const used = assignment.indexOf(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => onAssign(selected, id)}
                title={`${productName(id, language)} — ${PRODUCT_TEXT[language][id]?.perk ?? ''}`}
                aria-label={`${productName(id, language)} — ${PRODUCT_TEXT[language][id]?.perk ?? ''}`}
                className={clsx(
                  'relative grid h-14 w-14 place-items-center rounded-xl border-2 transition',
                  FOCUS,
                  used === selected
                    ? 'border-accent bg-amber-50'
                    : used >= 0
                      ? 'border-accent-bright/60 bg-amber-50/70'
                      : 'border-transparent bg-white/15 hover:bg-white/30',
                )}
              >
                <ToppingIcon id={id} size={38} />
                {used >= 0 && (
                  <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-accent text-[0.6875rem] font-black text-ink">
                    {used + 1}
                  </span>
                )}
                <span className="absolute bottom-0.5 right-1 text-[0.5625rem] font-black text-ink/80">
                  {levels[id] && levels[id] > 1 ? `L${levels[id]}` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <MenuButton icon="map" back onClick={onBack}>
          {t.back}
        </MenuButton>
        {/* Remount once ready: the slots arrive a render late, and a disabled button drops autoFocus. */}
        <MenuButton key={String(ready)} icon="play" primary autoFocus disabled={!ready} onClick={onStart}>
          {t.start}
        </MenuButton>
      </div>
    </Screen>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div
      className={clsx(
        'flex justify-between gap-6 py-1.5',
        strong ? 'border-t border-white/20 pt-3 text-xl font-black' : 'text-white/85',
      )}
    >
      <span>{label}</span>
      <span className="font-mono tabular-nums">{value}</span>
    </div>
  );
}

export function DailyReport({ result, onNext }: { result: DayResult; onNext: () => void }) {
  const language = useLanguage();
  const t = useTranslation(text).report;
  return (
    <Overlay wide inputDelay={RESULT_INPUT_DELAY}>
      <div className="w-full max-w-lg">
        <div className="text-center">
          <div className="text-sm font-bold uppercase tracking-[0.2em] text-accent-bright">
            {stopName(CITIES[result.cityIndex].id, language)}
          </div>
          <h2 className={clsx(HEADING, 'text-accent-bright')}>{t.heading(result.dayNumber)}</h2>
          <div className="mt-3 flex justify-center">
            <StarMeter stars={result.stars} size="lg" />
          </div>
          {result.perfect && (
            <div className="mx-auto mt-4 w-fit rounded-full bg-gradient-to-r from-amber-300 to-orange-500 px-4 py-1 text-sm font-black text-ink">
              <Star size={14} className="mr-1 inline" /> {t.perfect}
            </div>
          )}
        </div>
        <div className="mt-5">
          <Row label={t.delivered} value={`${result.delivered}/${result.totalOrders}`} />
          <Row label={t.accuracy} value={`${Math.round(result.accuracy * 100)}%`} />
          {result.criminalsReported > 0 && (
            <Row label={t.reported} value={String(result.criminalsReported)} />
          )}
          <Row label={t.cash} value={money(result.cash)} />
          {result.blimpCash > 0 && <Row label={t.bags} value={money(result.blimpCash)} />}
          <Row
            label={result.salesBonus > 0 ? t.salesBonusMet : t.salesBonus(money(result.cashGoal))}
            value={money(result.salesBonus)}
          />
          <Row label={t.approvalBonus} value={money(result.satisfactionBonus)} />
          <Row label={t.total} value={money(result.total)} strong />
        </div>
        {result.levelUps.length > 0 && (
          <div className="mt-4 rounded-xl bg-black/25 p-3">
            <div className="mb-2 text-sm font-bold text-accent-bright">{t.leveledUp}</div>
            <div className="flex flex-wrap gap-3">
              {[...new Set(result.levelUps)].map((id) => (
                <span key={id} className="flex items-center gap-1.5 text-sm font-semibold">
                  <ToppingIcon id={id} size={26} /> {productName(id, language)} ·{' '}
                  {tierName(result.toppingLevels[id] ?? 1, language)}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
      <MenuButton icon="next" primary autoFocus onClick={onNext}>
        {result.dayNumber < 3 ? t.nextDay(result.dayNumber + 1) : t.commercialBreak}
      </MenuButton>
    </Overlay>
  );
}

export function DayFailed({
  result,
  onRetry,
  onTowns,
}: {
  result: DayResult;
  onRetry: () => void;
  onTowns: () => void;
}) {
  const t = useTranslation(text).failed;
  return (
    <Overlay wide inputDelay={RESULT_INPUT_DELAY}>
      <div className="w-full max-w-lg text-center">
        <h2 className={clsx(HEADING, 'text-rose-400')}>{t.heading}</h2>
        <p className="mt-2 text-white/75">{t.body}</p>
        <div className="mt-4 text-left">
          <Row label={t.delivered} value={`${result.delivered}/${result.totalOrders}`} />
          <Row label={t.wrong} value={String(result.wrong + result.outOfOrder)} />
          <Row label={t.hangups} value={String(result.hangups)} />
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <MenuButton icon="retry" primary autoFocus onClick={onRetry}>
          {t.retry(result.dayNumber)}
        </MenuButton>
        <MenuButton icon="map" back onClick={onTowns}>
          {t.stops}
        </MenuButton>
      </div>
    </Overlay>
  );
}

export function UnlockScreen({
  cityIndex,
  dayTotals,
  landslide,
  cityTotal,
  isRecord,
  options,
  endorser,
  stopsCleared,
  onPick,
}: {
  cityIndex: number;
  dayTotals: number[];
  landslide: boolean;
  cityTotal: number;
  isRecord: boolean;
  options: string[];
  endorser: Friend | null;
  stopsCleared: number;
  onPick: (id: string | null) => void;
}) {
  const language = useLanguage();
  const t = useTranslation(text).unlock;
  const [choice, setChoice] = useState<string | null>(null);
  const stop = STOP_TEXT[language][CITIES[cityIndex].id];
  return (
    <Screen className="max-w-3xl">
      <div
        data-commercial-break=""
        className="w-full -rotate-1 rounded-2xl border-4 border-ink bg-accent px-4 py-3 text-center shadow-[0_6px_0_#78350f]"
      >
        <div className="font-display text-4xl font-black italic tracking-tight text-ink sm:text-5xl">
          {t.butWait}
        </div>
      </div>
      <div className="text-center">
        <div className="text-sm font-bold uppercase tracking-[0.2em] text-accent-bright">{t.cleared}</div>
        <h2 className="font-display text-5xl font-black italic">{stop.name}</h2>
        <p className="mx-auto mt-2 max-w-xl text-white/85 italic">{stop.blurb}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {endorser && (
          <span className="flex items-center gap-1.5 rounded-full bg-amber-50 px-4 py-1.5 font-display text-lg font-black text-ink">
            <Star size={16} className="fill-accent text-[#a16207]" />{' '}
            {t.endorsed(endorser.name, endorser.gender)}
          </span>
        )}
        <span className="flex items-center gap-1.5 rounded-full bg-ink-soft px-4 py-1.5 font-bold">
          <Crown size={16} className="text-accent" /> {t.electoralMugs}:{' '}
          <b className="font-mono">
            {electoralMugs(stopsCleared).toLocaleString('en-US')}/
            {ELECTORAL_MUGS_GOAL.toLocaleString('en-US')}
          </b>
        </span>
      </div>
      <div className={clsx(CARD, 'w-full max-w-md p-5')}>
        {dayTotals.map((total, i) => (
          <Row key={i} label={t.day(i + 1)} value={money(total)} />
        ))}
        {landslide && <Row label={t.landslide} value={money(MASTER_CHEF_BONUS)} />}
        <Row label={t.stopTotal} value={money(cityTotal)} strong />
        {isRecord && <div className="mt-2 text-center text-sm font-black text-accent-bright">{t.record}</div>}
      </div>
      {options.length > 0 ? (
        <>
          <h3 className="font-display text-2xl font-black">{t.pick}</h3>
          <div className="grid w-full gap-4 sm:grid-cols-3">
            {options.map((id) => {
              const product = PRODUCT_TEXT[language][id];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setChoice(id)}
                  className={clsx(
                    'flex flex-col items-center gap-2 rounded-2xl border-4 bg-amber-50 p-4 text-ink transition',
                    FOCUS,
                    choice === id
                      ? 'border-accent ring-4 ring-accent/40'
                      : 'border-transparent hover:-translate-y-1',
                  )}
                >
                  <ToppingIcon id={id} size={64} />
                  <span className="text-center font-display text-xl font-black leading-tight">
                    {product.name}
                  </span>
                  <PerkTag id={id} className="rounded-md bg-[#78350f] px-2 py-0.5 text-[#fde68a]" />
                  <span className="text-center text-sm text-ink/70">{product.funFact}</span>
                </button>
              );
            })}
          </div>
          <MenuButton icon="done" primary disabled={!choice} onClick={() => onPick(choice)}>
            {t.add}
          </MenuButton>
        </>
      ) : (
        <>
          <p className="max-w-md text-center text-white/80">{t.allOwned(TOPPINGS.length)}</p>
          <MenuButton icon="map" primary autoFocus back onClick={() => onPick(null)}>
            {t.back}
          </MenuButton>
        </>
      )}
    </Screen>
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  const language = useLanguage();
  const t = useTranslation(text).howTo;
  const modes = MODE_TEXT[language];
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    // Got it is autofocused at the bottom; start reading from the top.
    dialog.scrollTop = 0;
    return () => dialog.close();
  }, []);
  const sections: Array<[string, string]> = [
    [t.taking, t.takingBody],
    [t.frenzy, t.frenzyBody],
    [t.perks, t.perksBody],
    [t.approval, t.approvalBody],
    [t.coupons, t.couponsBody],
    [t.modes, t.modesBody(modes.speed.name, modes.memory.name, modes.simon_says.name)],
  ];
  const h3 = 'font-display text-lg font-bold text-white';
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
        {t.heading}
      </h2>
      <div className="mt-4 grid gap-4 text-sm text-white/80 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          {sections.map(([heading, body]) => (
            <section key={heading}>
              <h3 className={h3}>{heading}</h3>
              <p>{body}</p>
            </section>
          ))}
          <section>
            <h3 className={h3}>{t.controls}</h3>
            <ControlsCard />
          </section>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className={h3}>{t.callers}</h3>
          <ul className="flex flex-col gap-2">
            {CUSTOMER_ORDER.map((a) => (
              <li key={a} className="flex items-center gap-3">
                <span
                  className={clsx(
                    'shrink-0 rounded-full',
                    ARCHETYPES[a].isCriminal ? 'bg-rose-200' : 'bg-amber-50/90',
                  )}
                >
                  <PortraitIcon archetype={a} size={36} />
                </span>
                <span>
                  <b className="text-white">{ARCHETYPE_TEXT[language][a].name}.</b>{' '}
                  {ARCHETYPE_TEXT[language][a].description}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-white/60">{t.scammers}</p>
        </div>
      </div>
      <div className="mt-5 text-right">
        <MenuButton icon="done" primary autoFocus back onClick={onClose}>
          {t.gotIt}
        </MenuButton>
      </div>
    </dialog>
  );
}
