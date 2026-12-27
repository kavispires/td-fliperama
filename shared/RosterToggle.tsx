import { UsersRound } from 'lucide-react';
import { type Localized, useLanguage } from './i18n';
import { setRosterMode, useRosterMode } from './rosterMode';

const TEXT: Localized<{ label: string; hint: string }> = {
  en: { label: 'Extended roster', hint: 'Adds Alessia, Liana and Mateus to every game' },
  pt: { label: 'Elenco estendido', hint: 'Adiciona Alessia, Liana e Mateus em todos os jogos' },
};

/** The hub switch between the classic 9 friends and the extended 12. */
export function RosterToggle() {
  const extended = useRosterMode() === 'extended';
  const t = TEXT[useLanguage()];
  return (
    <button
      type="button"
      role="switch"
      aria-checked={extended}
      title={t.hint}
      onClick={() => setRosterMode(extended ? 'classic' : 'extended')}
      className={`flex h-9 items-center gap-2 rounded-md px-2.5 text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
        extended ? 'bg-white/20 ring-2 ring-white' : 'opacity-60 hover:bg-white/10 hover:opacity-100'
      }`}
    >
      <UsersRound aria-hidden="true" className="size-5" />
      <span>{t.label}</span>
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
