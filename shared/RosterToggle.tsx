import { UsersRound } from 'lucide-react';
import { type Localized, useLanguage } from './i18n';
import { extendedRoster, setRosterMode, useRosterMode } from './rosterMode';

const TEXT: Localized<{ label: string; hint: string; soon: string }> = {
  en: { label: 'Extended roster', hint: 'Adds Alessia, Liana and Mateus to every game', soon: 'Coming soon' },
  pt: {
    label: 'Elenco estendido',
    hint: 'Adiciona Alessia, Liana e Mateus em todos os jogos',
    soon: 'Em breve',
  },
};

/** The hub switch between the classic 9 friends and the extended 12. */
export function RosterToggle() {
  const extended = useRosterMode() === 'extended';
  const t = TEXT[useLanguage()];
  const available = extendedRoster.available;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={extended}
      disabled={!available}
      title={available ? t.hint : `${t.soon}: ${t.hint}`}
      onClick={() => setRosterMode(extended ? 'classic' : 'extended')}
      className={`flex h-9 items-center gap-2 rounded-md px-2.5 text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40 ${
        extended
          ? 'bg-white/20 ring-2 ring-white'
          : 'opacity-60 enabled:hover:bg-white/10 enabled:hover:opacity-100'
      }`}
    >
      <UsersRound aria-hidden="true" className="size-5" />
      <span>{t.label}</span>
      {!available && <span className="text-xs text-white/70">({t.soon})</span>}
      <span
        aria-hidden="true"
        className={`relative h-4 w-7 rounded-full transition ${extended ? 'bg-emerald-400' : 'bg-white/25'}`}
      >
        <span
          className={`absolute top-0.5 size-3 rounded-full bg-white transition-all ${extended ? 'left-3.5' : 'left-0.5'}`}
        />
      </span>
    </button>
  );
}
