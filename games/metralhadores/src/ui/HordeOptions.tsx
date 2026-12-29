import { useLanguage, useTranslation } from '@shared/i18n';
import { MenuButton, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { Shuffle, TriangleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import {
  banksKills,
  HORDE_DENSITIES,
  HORDE_FIRING,
  HORDE_HEARTS,
  HORDE_HEROES,
} from '../engine/hordeOptions';
import { isStageUnlocked } from '../engine/progress';
import { STAGES } from '../engine/stages';
import type { HordeOptions, SaveData, StageId } from '../engine/types';
import { stageName } from '../i18n/content';
import { metralhadoresText } from '../i18n/text';
import { drawBackdrop } from '../renderer/backgrounds';

/** One row of options: a label and a pill per choice, the picked one's hint underneath. */
function Choices<T extends string>({
  label,
  values,
  value,
  names,
  hints,
  onChange,
}: {
  label: string;
  values: readonly T[];
  value: T;
  names: Record<T, string>;
  hints: Record<T, string>;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="flex flex-col items-center gap-1">
      <legend className="mb-1 text-center font-display text-sm font-black tracking-widest text-white/70 uppercase">
        {label}
      </legend>
      <div className="flex flex-wrap justify-center gap-1.5">
        {values.map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={v === value}
            onClick={() => onChange(v)}
            className={clsx(
              'rounded-full border px-3 py-1.5 font-display text-sm font-black transition focus-visible:outline-2 focus-visible:outline-accent-bright',
              v === value
                ? 'border-accent-bright bg-accent/35 text-white'
                : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10',
            )}
          >
            {names[v]}
          </button>
        ))}
      </div>
      <p className="text-center text-xs text-white/65">{hints[value]}</p>
    </fieldset>
  );
}

/** A still of a stage's backdrop (or a shuffle icon for a random one). */
function SceneryPreview({ id }: { id: StageId | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx || !id) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawBackdrop(ctx, id, 0);
  }, [id]);
  return (
    <div className="relative aspect-4/3 w-48 overflow-hidden rounded-lg border border-white/15 bg-black/40">
      {id ? (
        <canvas ref={ref} width={VIEW_WIDTH} height={VIEW_HEIGHT} className="size-full" />
      ) : (
        <Shuffle className="absolute inset-0 m-auto size-10 text-white/50" aria-hidden="true" />
      )}
    </div>
  );
}

/**
 * Between the Trophy Room and friend select: how the friend plays (hero, hearts, shooting), how the horde
 * comes (hidden when only mini-bosses are picked) and which unlocked stage's scenery it's fought on.
 */
export function HordeOptionsScreen({
  save,
  options,
  scenery,
  mutants,
  onChange,
  onNext,
  onBack,
}: {
  save: SaveData;
  options: HordeOptions;
  /** A stage index, or null for a random unlocked stage. */
  scenery: number | null;
  /** Mutants are picked (not only mini-bosses), so the horde density matters. */
  mutants: boolean;
  onChange: (options: HordeOptions, scenery: number | null) => void;
  onNext: () => void;
  onBack: () => void;
}) {
  const t = useTranslation(metralhadoresText).hordeOptions;
  const language = useLanguage();
  const set = (patch: Partial<HordeOptions>) => onChange({ ...options, ...patch }, scenery);
  const unlocked = STAGES.filter((_, i) => isStageUnlocked(save, i));
  const picked = scenery !== null && isStageUnlocked(save, scenery) ? scenery : null;
  const sceneryValues = ['random', ...unlocked.map((stage) => String(stage.index))] as const;
  const sceneryNames = Object.fromEntries([
    ['random', t.random],
    ...unlocked.map((stage) => [String(stage.index), stageName(language, stage.id)]),
  ]) as Record<string, string>;
  return (
    <Screen className="gap-4">
      <h2 className="font-display text-3xl font-black text-accent-bright">{t.heading}</h2>
      <p className="max-w-xl text-center text-sm text-white/75">{t.intro}</p>
      <div className="grid w-full max-w-3xl gap-4 sm:grid-cols-2">
        <Choices
          label={t.hero}
          values={HORDE_HEROES}
          value={options.hero}
          names={t.heroes}
          hints={t.heroHints}
          onChange={(hero) => set({ hero })}
        />
        <Choices
          label={t.hearts}
          values={HORDE_HEARTS}
          value={options.hearts}
          names={t.heartsChoices}
          hints={t.heartsHints}
          onChange={(hearts) => set({ hearts })}
        />
        <Choices
          label={t.shooting}
          values={HORDE_FIRING}
          value={options.firing}
          names={t.firing}
          hints={t.firingHints}
          onChange={(firing) => set({ firing })}
        />
        {mutants && (
          <Choices
            label={t.horde}
            values={HORDE_DENSITIES}
            value={options.density}
            names={t.densities}
            hints={t.densityHints}
            onChange={(density) => set({ density })}
          />
        )}
      </div>
      <fieldset className="flex w-full max-w-3xl flex-col items-center gap-2">
        <legend className="mb-1 text-center font-display text-sm font-black tracking-widest text-white/70 uppercase">
          {t.scenery}
        </legend>
        <SceneryPreview id={picked === null ? null : STAGES[picked].id} />
        <div className="flex flex-wrap justify-center gap-1.5">
          {sceneryValues.map((v) => {
            const on = v === 'random' ? picked === null : Number(v) === picked;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={on}
                onClick={() => onChange(options, v === 'random' ? null : Number(v))}
                className={clsx(
                  'rounded-full border px-2.5 py-1 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-accent-bright',
                  on
                    ? 'border-accent-bright bg-accent/35 text-white'
                    : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10',
                )}
              >
                {sceneryNames[v]}
              </button>
            );
          })}
        </div>
      </fieldset>
      {!banksKills(options) && (
        <p className="flex items-center gap-1.5 text-center text-sm text-amber-300">
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" /> {t.noKills}
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <MenuButton back onClick={onBack} icon="back">
          {t.back}
        </MenuButton>
        <MenuButton primary autoFocus onClick={onNext} icon="play">
          {t.next}
        </MenuButton>
      </div>
    </Screen>
  );
}
