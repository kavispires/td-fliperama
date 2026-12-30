import { type Language, useLanguage, useTranslation } from '@shared/i18n';
import { MenuButton, Screen } from '@shared/ui/kit';
import clsx from 'clsx';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useState } from 'react';
import { friendIds, RIDERS } from '../engine/characters';
import { emptyStats, MAX_STATS, type RiderStats, STAT_KEYS, type StatKey } from '../engine/stats';
import type { RiderId } from '../engine/types';
import { TEXT } from '../i18n/text';
import type { SaveData } from '../state/useSaveStore';
import { formatNumber, HEADING, SceneBackdrop } from './Menus';
import { statsRoster } from './pairRoster';
import { RiderPortrait } from './RiderPortrait';

type GroupId = 'collecting' | 'action' | 'mishaps' | 'progress' | 'seat';

const GROUPS: Record<GroupId, readonly StatKey[]> = {
  collecting: ['coins', 'letters', 'goldenMugs', 'powerBarrels', 'boxes'],
  action: ['jumps', 'enemyStomps', 'crateStomps', 'rivalStomps', 'bestChain', 'barrelsSmashed'],
  mishaps: ['pitFalls', 'crashes', 'caught', 'hits', 'bailOuts'],
  progress: ['played', 'cleared', 'derbyWins', 'endlessBestM'],
  seat: ['driverM', 'copilotM'],
};
const GROUP_IDS = Object.keys(GROUPS) as GroupId[];

/** Meters under a kilometer, then km with one decimal. */
export function formatDistance(meters: number, language: Language): string {
  if (meters < 1000) return `${formatNumber(Math.floor(meters), language)} m`;
  const km = (Math.floor(meters / 100) / 10).toLocaleString(language === 'pt' ? 'pt-BR' : 'en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return `${km} km`;
}

function formatStat(key: StatKey, value: number, language: Language): string {
  if (key === 'endlessBestM' || key === 'driverM' || key === 'copilotM')
    return formatDistance(value, language);
  return formatNumber(Math.floor(value), language);
}

type Sort = { key: StatKey | 'name'; desc: boolean };

/**
 * Lifetime numbers per friend: group tabs, a sortable table with one row per open friend (the secret rider only
 * once unlocked) and a Totals row (bests show the best of the crew).
 */
export function StatsScreen({ save, onBack }: { save: SaveData; onBack: () => void }) {
  const t = useTranslation(TEXT).stats;
  const language = useLanguage();
  const [group, setGroup] = useState<GroupId>('collecting');
  const [sort, setSort] = useState<Sort>({ key: 'coins', desc: true });
  const keys = GROUPS[group];
  const { riders, locked } = statsRoster(save, friendIds(save.rosterMode));
  const statsOf = (id: RiderId): RiderStats => save.stats[id] ?? emptyStats();
  const total = emptyStats();
  for (const id of riders)
    for (const key of STAT_KEYS)
      total[key] = MAX_STATS.has(key)
        ? Math.max(total[key], statsOf(id)[key])
        : total[key] + statsOf(id)[key];
  const sortKey = sort.key === 'name' || keys.includes(sort.key) ? sort.key : keys[0];
  const rows = [...riders].sort((a, b) => {
    const order =
      sortKey === 'name'
        ? RIDERS[a].name.localeCompare(RIDERS[b].name)
        : statsOf(a)[sortKey] - statsOf(b)[sortKey] || RIDERS[b].name.localeCompare(RIDERS[a].name);
    return sort.desc ? -order : order;
  });
  const empty = riders.every((id) => !save.stats[id]);
  const pickGroup = (id: GroupId) => {
    setGroup(id);
    setSort({ key: GROUPS[id][0], desc: true });
  };
  const header = (key: StatKey | 'name', label: string) => {
    const active = sortKey === key;
    const Arrow = sort.desc ? ArrowDown : ArrowUp;
    return (
      <th
        key={key}
        scope="col"
        aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'}
        className={clsx('px-2 py-2 font-bold', key === 'name' ? 'text-left' : 'text-right')}
      >
        <button
          type="button"
          aria-label={t.sortBy(label)}
          onClick={() => setSort({ key, desc: active ? !sort.desc : key !== 'name' })}
          className={clsx(
            'inline-flex items-center gap-1 rounded px-1 hover:text-white focus-visible:outline-2 focus-visible:outline-accent-bright',
            active ? 'text-accent-bright' : 'text-white/70',
          )}
        >
          {label}
          {active && <Arrow className="size-3" aria-hidden="true" />}
        </button>
      </th>
    );
  };
  return (
    <Screen className="max-w-5xl gap-4">
      <SceneBackdrop theme="midway" />
      <div className="text-center [text-shadow:0_2px_8px_#000]">
        <h2 className={HEADING}>{t.heading}</h2>
        <p className="mt-1 text-sm text-white/80">{t.intro}</p>
      </div>
      <div role="tablist" aria-label={t.heading} className="flex flex-wrap justify-center gap-2">
        {GROUP_IDS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={group === id}
            onClick={() => pickGroup(id)}
            className={clsx(
              'rounded-full border px-4 py-1.5 font-display text-sm font-black tracking-wide uppercase transition focus-visible:outline-2 focus-visible:outline-accent-bright',
              group === id
                ? 'border-accent-edge bg-accent text-ink'
                : 'border-white/20 bg-ink/70 text-white backdrop-blur-sm hover:bg-white/20',
            )}
          >
            {t.groups[id]}
          </button>
        ))}
      </div>
      <div className="w-full overflow-x-auto rounded-2xl border border-white/10 bg-ink/80 backdrop-blur-sm">
        {empty ? (
          <p className="p-6 text-center font-display text-lg font-black text-white/80">{t.empty}</p>
        ) : (
          <table className="w-full text-sm text-white">
            <thead className="border-b border-white/10">
              <tr>
                {header('name', t.friend)}
                {keys.map((key) => header(key, t.labels[key]))}
              </tr>
            </thead>
            <tbody>
              {rows.map((id) => (
                <tr key={id} className="border-b border-white/5 odd:bg-white/[0.03]">
                  <th scope="row" className="px-2 py-1 text-left font-semibold">
                    <span className="flex items-center gap-2">
                      <RiderPortrait id={id} size={32} />
                      {RIDERS[id].name}
                    </span>
                  </th>
                  {keys.map((key) => (
                    <td key={key} className="px-3 py-1 text-right font-mono tabular-nums">
                      {formatStat(key, statsOf(id)[key], language)}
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
                {keys.map((key) => (
                  <td key={key} className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatStat(key, total[key], language)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        )}
      </div>
      {locked > 0 && (
        <p className="text-sm text-white/70 [text-shadow:0_1px_4px_#000]">{t.stillToFind(locked)}</p>
      )}
      <MenuButton icon="back" primary autoFocus back onClick={onBack}>
        {t.back}
      </MenuButton>
    </Screen>
  );
}
