import { useLanguage, useTranslation } from '@shared/i18n';
import { MenuButton, Screen } from '@shared/ui/kit';
import { PAD_BACK_EVENT } from '@shared/useGamepadMenu';
import clsx from 'clsx';
import { Check, CheckCheck, Minus, Plus, Swords } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BOSSES, bossMoves } from '../engine/bosses';
import { BOSS_CONTACT_DAMAGE, BOSS_MOVE_DAMAGE, formatHearts, QUARTERS } from '../engine/damage';
import { ENEMIES } from '../engine/enemies';
import {
  type Foe,
  hordeBossChoices,
  hordeChoices,
  TROPHY_BOSSES,
  TROPHY_MUTANTS,
  trophyKnown,
} from '../engine/progress';
import type { BossId, EnemyKind, EnemySpec, SaveData } from '../engine/types';
import { foeInfo, foeName } from '../i18n/content';
import { type MetralhadoresText, metralhadoresText } from '../i18n/text';
import { foeArt } from './foes';
import { SheetCell } from './SheetCell';

const isBoss = (foe: Foe): foe is BossId => foe in BOSSES;

/** Bars compare a mutant with the other mutants and a boss with the other bosses. */
/** A mutant's tier (unless standard), how it moves, its role and its traits, as tags. */
function mutantBadges(spec: EnemySpec, t: MetralhadoresText['trophies']['badges']): string[] {
  return [
    ...(spec.tier === 'standard' ? [] : [t.tier[spec.tier]]),
    t.movement[spec.movement],
    t.role[spec.role],
    ...spec.traits.map((trait) => t.trait[trait]),
  ];
}

const MAX = {
  mutant: {
    hp: Math.max(...TROPHY_MUTANTS.map((k) => ENEMIES[k].hp)),
    speed: Math.max(...TROPHY_MUTANTS.map((k) => ENEMIES[k].speed)),
    attack: Math.max(...TROPHY_MUTANTS.map((k) => ENEMIES[k].attack)),
  },
  boss: {
    hp: Math.max(...TROPHY_BOSSES.map((id) => BOSSES[id].hp)),
    speed: Math.max(...TROPHY_BOSSES.map((id) => BOSSES[id].speed)),
  },
};

function StatRow({
  label,
  value,
  max,
  shown = value.toLocaleString('en-US'),
}: {
  label: string;
  value: number;
  max?: number;
  shown?: string;
}) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-2 text-xs">
      <span className="text-white/70">{label}</span>
      {max ? (
        <div className="h-2 overflow-hidden rounded-full bg-black/50">
          <div
            className="h-full bg-accent-bright"
            style={{ width: `${Math.max(4, Math.min(1, value / max) * 100)}%` }}
          />
        </div>
      ) : (
        <span />
      )}
      <span className="text-right font-bold tabular-nums">{shown}</span>
    </div>
  );
}

/** Each boss move with the hearts one hit takes; summons and the pull deal nothing themselves. */
function BossAttacks({ id }: { id: BossId }) {
  const t = useTranslation(metralhadoresText).trophies;
  const rows = [
    ...bossMoves(id).map((move) => ({
      key: move,
      label: t.moves[move],
      damage: BOSS_MOVE_DAMAGE[move],
      note: move === 'suction' ? t.pull : t.minions,
    })),
    { key: 'contact', label: t.contact, damage: BOSS_CONTACT_DAMAGE, note: '' },
  ];
  return (
    <div className="flex flex-col gap-1">
      <h4 className="text-xs font-bold text-white/70 uppercase">{t.attacks}</h4>
      <ul className="flex flex-col gap-1">
        {rows.map((row) => (
          <li key={row.key} className="grid grid-cols-[1fr_3.5rem_2.5rem] items-center gap-2 text-xs">
            <span className="text-white/85">{row.label}</span>
            {row.damage === null ? (
              <span className="col-span-2 text-right text-white/50 italic">{row.note}</span>
            ) : (
              <>
                <div className="h-2 overflow-hidden rounded-full bg-black/50">
                  <div
                    className="h-full bg-rose-500"
                    style={{ width: `${(row.damage / QUARTERS) * 100}%` }}
                  />
                </div>
                <span className="text-right font-bold tabular-nums">{formatHearts(row.damage)} ♥</span>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FoeDetails({
  foe,
  count,
  known,
  picked,
  pickable,
  onToggle,
}: {
  foe: Foe;
  count: number;
  known: boolean;
  picked: boolean;
  pickable: boolean;
  onToggle: () => void;
}) {
  const t = useTranslation(metralhadoresText).trophies;
  const language = useLanguage();
  if (!known) {
    return (
      <aside className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-black/40 p-4 text-center">
        <SheetCell art={foeArt(foe)} dim className="w-24" />
        <h3 className="font-display text-2xl font-black">???</h3>
        <p className="text-sm text-white/65">{t.secret}</p>
      </aside>
    );
  }
  const info = foeInfo(language, foe);
  const boss = isBoss(foe);
  const spec = boss ? BOSSES[foe] : ENEMIES[foe as EnemyKind];
  const max = boss ? MAX.boss : MAX.mutant;
  const tags = boss
    ? [foe === 'yvolanda' ? t.finalBoss : t.miniBoss]
    : mutantBadges(ENEMIES[foe as EnemyKind], t.badges);
  return (
    <aside
      aria-label={foeName(language, foe)}
      className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-black/40 p-4"
    >
      <div className="flex items-center gap-3">
        <SheetCell art={foeArt(foe)} className="w-20 shrink-0" />
        <div className="min-w-0">
          <h3 className="font-display text-xl leading-tight font-black text-accent-bright">
            {foeName(language, foe)}
          </h3>
          <p className="text-xs text-white/60 italic">{info.combo}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-orange-500/20 px-2 py-0.5 text-[0.625rem] font-bold text-orange-200 uppercase"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="text-sm text-white/85">{info.role}</p>
      <div className="flex flex-col gap-1.5">
        <StatRow label={t.hp} value={spec.hp} max={max.hp} />
        <StatRow label={t.speed} value={spec.speed} max={max.speed} />
        {!boss && (
          <StatRow
            label={t.attack}
            value={ENEMIES[foe as EnemyKind].attack}
            max={MAX.mutant.attack}
            shown={`${formatHearts(ENEMIES[foe as EnemyKind].attack)} ♥`}
          />
        )}
        <StatRow label={t.points} value={spec.score} />
        <StatRow label={t.splatted} value={count} />
      </div>
      {boss && <BossAttacks id={foe} />}
      {foe === 'yvolanda' ? (
        <p className="text-center text-xs text-white/50">{t.tower}</p>
      ) : (
        pickable && (
          <div data-horde-toggle className="contents">
            <MenuButton onClick={onToggle}>
              <span className="inline-flex items-center gap-1.5">
                {picked ? (
                  <Minus className="size-4" aria-hidden="true" />
                ) : (
                  <Plus className="size-4" aria-hidden="true" />
                )}
                {picked ? t.remove : t.add}
              </span>
            </MenuButton>
          </div>
        )
      )}
    </aside>
  );
}

function toggleButton(panel: HTMLElement | null) {
  return panel?.querySelector<HTMLElement>('[data-horde-toggle] button') ?? null;
}

/**
 * Every mutant and boss beaten so far (the rest stay ??? silhouettes). Tapping a card shows how it fights;
 * beaten mutants and mini-bosses can be added to a quick horde run of only them. Yvolanda is shown but only
 * fought in her tower.
 */
export function TrophyRoom({
  save,
  picked,
  onPick,
  onFight,
  onBack,
}: {
  save: SaveData;
  picked: readonly Foe[];
  onPick: (foes: Foe[]) => void;
  onFight: () => void;
  onBack: () => void;
}) {
  const t = useTranslation(metralhadoresText).trophies;
  const language = useLanguage();
  const mutantsBeaten = hordeChoices(save);
  const beaten: Foe[] = [...mutantsBeaten, ...hordeBossChoices(save)];
  const chosen = picked.filter((foe) => beaten.includes(foe));
  const [focus, setFocus] = useState<Foe>(beaten[0] ?? TROPHY_MUTANTS[0]);
  const details = useRef<HTMLDivElement>(null);
  // The card last opened: focus jumps to its Add to horde button, and B there comes back to the card.
  const card = useRef<HTMLButtonElement | null>(null);
  const [inspected, setInspected] = useState(0);
  // Below the side-by-side layout the panel sits under the grids, so bring it into view.
  const inspect = (foe: Foe, from: HTMLButtonElement) => {
    setFocus(foe);
    card.current = from;
    setInspected((n) => n + 1);
    if (!window.matchMedia('(min-width: 1024px)').matches)
      details.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  useEffect(() => {
    if (inspected) toggleButton(details.current)?.focus({ preventScroll: true });
  }, [inspected]);
  useEffect(() => {
    const panel = details.current;
    const back = (event: Event) => {
      if (!card.current?.isConnected || !toggleButton(panel)?.contains(event.target as Node)) return;
      event.preventDefault();
      card.current.focus();
    };
    panel?.addEventListener(PAD_BACK_EVENT, back);
    return () => panel?.removeEventListener(PAD_BACK_EVENT, back);
  }, []);
  const toggle = (foe: Foe) =>
    onPick(chosen.includes(foe) ? chosen.filter((f) => f !== foe) : [...chosen, foe]);
  const all = beaten.length > 0 && chosen.length === beaten.length;
  const foeCard = (foe: Foe) => {
    const count = save.kills[foe] ?? 0;
    const known = trophyKnown(save, foe);
    const on = chosen.includes(foe);
    return (
      <button
        key={foe}
        type="button"
        aria-pressed={focus === foe}
        aria-label={known ? `${foeName(language, foe)}${on ? ` · ${t.picked}` : ''}` : t.unknown}
        onClick={(event) => inspect(foe, event.currentTarget)}
        className={clsx(
          'relative flex flex-col items-center rounded-xl border p-1.5 text-center transition focus-visible:outline-2 focus-visible:outline-accent-bright',
          on ? 'border-accent-bright bg-accent/25' : 'border-white/10 bg-white/5 hover:bg-white/10',
          focus === foe && 'ring-2 ring-orange-300',
          !known && 'opacity-70',
        )}
      >
        {on && (
          <Check
            className="absolute top-1 right-1 size-4 rounded-full bg-accent-bright p-0.5 text-black"
            aria-hidden="true"
          />
        )}
        <SheetCell art={foeArt(foe)} dim={!known} className="w-12 sm:w-14" />
        <span className="font-display text-[0.6875rem] leading-tight font-black">
          {known ? foeName(language, foe) : '???'}
        </span>
        {count > 0 && <span className="text-[0.625rem] text-white/65 tabular-nums">{t.count(count)}</span>}
      </button>
    );
  };
  const bossesBeaten = TROPHY_BOSSES.filter((id) => trophyKnown(save, id)).length;
  const total = Object.values(save.kills).reduce((sum, n) => sum + (n ?? 0), 0);
  return (
    <Screen className="gap-3">
      <h2 className="font-display text-3xl font-black text-accent-bright">{t.heading}</h2>
      <p className="max-w-2xl text-center text-sm text-white/75">{beaten.length ? t.intro : t.empty}</p>
      {total > 0 && (
        <p className="font-display text-lg font-black text-orange-300 tabular-nums">
          {t.total(total.toLocaleString('en-US'))}
        </p>
      )}
      <div className="flex w-full max-w-6xl flex-col gap-3 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <section>
            <h3 className="mb-1 font-display text-sm font-black tracking-widest text-white/70 uppercase">
              {t.mutants(mutantsBeaten.length, TROPHY_MUTANTS.length)}
            </h3>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">{TROPHY_MUTANTS.map(foeCard)}</div>
          </section>
          <section>
            <h3 className="mb-1 font-display text-sm font-black tracking-widest text-white/70 uppercase">
              {t.bosses(bossesBeaten, TROPHY_BOSSES.length)}
            </h3>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-9">{TROPHY_BOSSES.map(foeCard)}</div>
          </section>
        </div>
        <div ref={details} className="scroll-mb-4 lg:sticky lg:top-4 lg:w-80">
          <FoeDetails
            foe={focus}
            count={save.kills[focus] ?? 0}
            known={trophyKnown(save, focus)}
            picked={chosen.includes(focus)}
            pickable={beaten.includes(focus)}
            onToggle={() => toggle(focus)}
          />
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <MenuButton back onClick={onBack} icon="back">
          {t.back}
        </MenuButton>
        <MenuButton disabled={!beaten.length} onClick={() => onPick(all ? [] : beaten)}>
          <span className="inline-flex items-center gap-1.5">
            <CheckCheck className="size-4" aria-hidden="true" /> {all ? t.none : t.all}
          </span>
        </MenuButton>
        <MenuButton primary disabled={!chosen.length} onClick={onFight}>
          <span className="inline-flex items-center gap-2">
            <Swords className="size-5" aria-hidden="true" /> {t.fight(chosen.length)}
          </span>
        </MenuButton>
      </div>
    </Screen>
  );
}
