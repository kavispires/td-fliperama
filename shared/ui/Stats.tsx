import clsx from 'clsx';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { type Language, useLanguage, useTranslation } from '../i18n';
import { mergeStatValue, type StatValues } from '../stats';
import { MenuButton, Screen } from './kit';
import { kitText } from './text';

/** How a stat's number reads: a count, meters, a race time in ms, or a duration in seconds. */
export type StatFormat = 'count' | 'distance' | 'ms' | 'seconds';

export type StatColumn<K extends string> = {
  key: K;
  label: string;
  format?: StatFormat;
  /** A record instead of a count: `'max'` keeps the highest, `'min'` the lowest positive (0 = none yet). */
  best?: 'max' | 'min';
};

export type StatGroup<K extends string> = { id: string; label: string; columns: readonly StatColumn<K>[] };

export type StatRow<K extends string> = {
  id: string;
  name: string;
  portrait?: ReactNode;
  values: StatValues<K>;
};

function locale(language: Language): string {
  return language === 'pt' ? 'pt-BR' : 'en-US';
}

/** Meters under a kilometer, then km with one decimal. */
export function formatDistance(meters: number, language: Language): string {
  if (meters < 1000) return `${Math.floor(meters).toLocaleString(locale(language))} m`;
  const km = (Math.floor(meters / 100) / 10).toLocaleString(locale(language), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return `${km} km`;
}

/** One stat value as shown in the table; a `'min'` record with no value yet reads "–". */
export function formatStat(
  value: number,
  column: Pick<StatColumn<string>, 'format' | 'best'>,
  language: Language,
) {
  if (column.best === 'min' && value <= 0) return '–';
  switch (column.format) {
    case 'distance':
      return formatDistance(value, language);
    case 'ms': {
      const total = Math.max(0, Math.round(value / 10));
      const minutes = Math.floor(total / 6000);
      const seconds = Math.floor((total % 6000) / 100);
      const hundredths = total % 100;
      return `${minutes}:${String(seconds).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
    }
    case 'seconds': {
      const total = Math.max(0, Math.floor(value));
      const hours = Math.floor(total / 3600);
      const minutes = Math.floor((total % 3600) / 60);
      const seconds = String(total % 60).padStart(2, '0');
      return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
    }
    default:
      return Math.floor(value).toLocaleString(locale(language));
  }
}

/** The Totals row: counts sum across rows, records keep the crew's best. */
export function statTotals<K extends string>(rows: readonly StatRow<K>[], columns: readonly StatColumn<K>[]) {
  const total: StatValues<K> = {};
  for (const column of columns) {
    let value = 0;
    for (const row of rows) value = mergeStatValue(value, row.values[column.key] ?? 0, column.best);
    total[column.key] = value;
  }
  return total;
}

/** Sort value: a `'min'` record with no value yet sorts after every real value. */
function sortValue<K extends string>(row: StatRow<K>, column: StatColumn<K>): number {
  const value = row.values[column.key] ?? 0;
  return column.best === 'min' && value <= 0 ? Number.POSITIVE_INFINITY : value;
}

type Sort<K extends string> = { key: K | 'name'; desc: boolean };

/**
 * Lifetime numbers per character, shared by every game: group tabs, a sortable table with one row per open
 * character and a Totals row, plus an optional "N still to find" note. Columns default to best-first sorting
 * (high counts first, lowest times first for `'min'` records).
 */
export function StatsScreen<K extends string>({
  groups,
  rows,
  locked = 0,
  intro,
  empty,
  nameHeading,
  stillToFind,
  backdrop,
  headingClassName,
  onBack,
}: {
  groups: readonly StatGroup<K>[];
  rows: readonly StatRow<K>[];
  /** Characters not met yet, shown as "N still to find". */
  locked?: number;
  intro?: string;
  /** Shown instead of the table before anything is counted. */
  empty?: string;
  /** The first column's heading (default "Friend"). */
  nameHeading?: string;
  stillToFind?: (count: number) => string;
  backdrop?: ReactNode;
  headingClassName?: string;
  onBack: () => void;
}) {
  const t = useTranslation(kitText).stats;
  const language = useLanguage();
  const [groupId, setGroupId] = useState(groups[0]?.id);
  const group = groups.find((g) => g.id === groupId) ?? groups[0];
  const columns = group?.columns ?? [];
  const firstSort = (column: StatColumn<K> | undefined): Sort<K> =>
    column ? { key: column.key, desc: column.best !== 'min' } : { key: 'name', desc: false };
  const [sort, setSort] = useState<Sort<K>>(() => firstSort(columns[0]));
  const sortColumn = columns.find((c) => c.key === sort.key);
  const active: Sort<K> = sort.key === 'name' || sortColumn ? sort : firstSort(columns[0]);
  const activeColumn = columns.find((c) => c.key === active.key);
  const sorted = [...rows].sort((a, b) => {
    if (!activeColumn) {
      const order = a.name.localeCompare(b.name);
      return active.desc ? -order : order;
    }
    const diff = sortValue(a, activeColumn) - sortValue(b, activeColumn);
    const order = (Number.isNaN(diff) ? 0 : diff) || b.name.localeCompare(a.name);
    return active.desc ? -order : order;
  });
  const total = statTotals(rows, columns);
  const nothing = rows.every((row) => Object.values(row.values).every((v) => !v));
  const pickGroup = (next: StatGroup<K>) => {
    setGroupId(next.id);
    setSort(firstSort(next.columns[0]));
  };
  const header = (key: K | 'name', label: string, column?: StatColumn<K>) => {
    const isActive = active.key === key;
    const Arrow = active.desc ? ArrowDown : ArrowUp;
    return (
      <th
        key={key}
        scope="col"
        aria-sort={isActive ? (active.desc ? 'descending' : 'ascending') : 'none'}
        className={clsx('px-2 py-2 font-bold', key === 'name' ? 'text-left' : 'text-right')}
      >
        <button
          type="button"
          aria-label={t.sortBy(label)}
          onClick={() =>
            setSort(
              isActive ? { key, desc: !active.desc } : column ? firstSort(column) : { key, desc: false },
            )
          }
          className={clsx(
            'inline-flex items-center gap-1 rounded px-1 hover:text-white focus-visible:outline-2 focus-visible:outline-accent-bright',
            isActive ? 'text-accent-bright' : 'text-white/70',
          )}
        >
          {label}
          {isActive && <Arrow className="size-3" aria-hidden="true" />}
        </button>
      </th>
    );
  };
  return (
    <Screen className="max-w-5xl gap-4">
      {backdrop}
      <div className="text-center [text-shadow:0_2px_8px_#000]">
        <h2 className={headingClassName ?? 'font-display text-3xl font-black text-white sm:text-4xl'}>
          {t.heading}
        </h2>
        {intro && <p className="mt-1 text-sm text-white/80">{intro}</p>}
      </div>
      {groups.length > 1 && (
        <div role="tablist" aria-label={t.heading} className="flex flex-wrap justify-center gap-2">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={group?.id === g.id}
              onClick={() => pickGroup(g)}
              className={clsx(
                'rounded-full border px-4 py-1.5 font-display text-sm font-black tracking-wide uppercase transition focus-visible:outline-2 focus-visible:outline-accent-bright',
                group?.id === g.id
                  ? 'border-accent-edge bg-accent text-ink'
                  : 'border-white/20 bg-ink/70 text-white backdrop-blur-sm hover:bg-white/20',
              )}
            >
              {g.label}
            </button>
          ))}
        </div>
      )}
      <div className="w-full overflow-x-auto rounded-2xl border border-white/10 bg-ink/80 backdrop-blur-sm">
        {nothing ? (
          <p className="p-6 text-center font-display text-lg font-black text-white/80">{empty ?? t.empty}</p>
        ) : (
          <table className="w-full text-sm text-white">
            <thead className="border-b border-white/10">
              <tr>
                {header('name', nameHeading ?? t.friend)}
                {columns.map((column) => header(column.key, column.label, column))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((row) => (
                <tr key={row.id} className="border-b border-white/5 odd:bg-white/[0.03]">
                  <th scope="row" className="px-2 py-1 text-left font-semibold">
                    <span className="flex items-center gap-2">
                      {row.portrait}
                      {row.name}
                    </span>
                  </th>
                  {columns.map((column) => (
                    <td key={column.key} className="px-3 py-1 text-right font-mono tabular-nums">
                      {formatStat(row.values[column.key] ?? 0, column, language)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-white/20 font-black text-accent-bright">
                <th scope="row" className="px-2 py-2 text-left font-display">
                  {t.total}
                </th>
                {columns.map((column) => (
                  <td key={column.key} className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatStat(total[column.key] ?? 0, column, language)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        )}
      </div>
      {locked > 0 && (
        <p className="text-sm text-white/70 [text-shadow:0_1px_4px_#000]">
          {(stillToFind ?? t.stillToFind)(locked)}
        </p>
      )}
      <MenuButton icon="back" primary autoFocus back onClick={onBack}>
        {t.back}
      </MenuButton>
    </Screen>
  );
}
