import { type ReactNode, useEffect } from 'react';
import { type Localized, useLanguage } from './i18n';
import { type RosterMode, savedRosterMode, useRosterMode } from './rosterMode';
import { MenuButton, Overlay } from './ui/kit';

const TEXT: Localized<{
  title: string;
  body: (from: string, to: string) => string;
  keep: string;
  reset: string;
  cancel: string;
  mode: Record<RosterMode, string>;
}> = {
  en: {
    title: 'Roster changed',
    body: (from, to) =>
      `The hub switched from the ${from} roster to the ${to} roster. Continuing resets this game's progress that depends on who's in the roster (unlocked friends, your current pick and any run in progress).`,
    keep: 'Settings, sound and records are kept.',
    reset: 'Continue and reset',
    cancel: 'Back to the hub',
    mode: { classic: 'Classic', extended: 'Extended' },
  },
  pt: {
    title: 'Elenco alterado',
    body: (from, to) =>
      `O hub trocou do elenco ${from} para o ${to}. Continuar zera o progresso deste jogo que depende de quem está no elenco (amigos desbloqueados, sua escolha atual e qualquer campanha em andamento).`,
    keep: 'Configurações, som e recordes são mantidos.',
    reset: 'Continuar e zerar',
    cancel: 'Voltar ao hub',
    mode: { classic: 'Clássico', extended: 'Estendido' },
  },
};

/**
 * Wraps a game whose save depends on the roster. When the save was played in the other roster mode and
 * has progress, the game waits behind a prompt: **Continue** runs `onReset(mode)` (which must clear only the
 * roster-dependent progress and record `mode`), **Back to the hub** leaves the save and the toggle alone.
 * A save without progress is just retagged.
 */
export function RosterGuard({
  savedMode,
  hasProgress,
  onReset,
  children,
}: {
  /** The save's `rosterMode` field (missing on old saves means classic). */
  savedMode: unknown;
  hasProgress: boolean;
  onReset: (mode: RosterMode) => void;
  children: ReactNode;
}) {
  const mode = useRosterMode();
  const saved = savedRosterMode(savedMode);
  const mismatch = saved !== mode;
  const prompt = mismatch && hasProgress;

  useEffect(() => {
    if (mismatch && !hasProgress) onReset(mode);
  }, [mismatch, hasProgress, mode, onReset]);

  if (!prompt) return <>{children}</>;
  return <RosterResetModal from={saved} to={mode} onContinue={() => onReset(mode)} />;
}

export function RosterResetModal({
  from,
  to,
  onContinue,
}: {
  from: RosterMode;
  to: RosterMode;
  onContinue: () => void;
}) {
  const t = TEXT[useLanguage()];
  return (
    <Overlay wide inputDelay={400}>
      <h2 className="font-display text-2xl font-black text-accent-bright uppercase">{t.title}</h2>
      <p className="text-white/85">{t.body(t.mode[from], t.mode[to])}</p>
      <p className="text-sm text-white/60">{t.keep}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <MenuButton back onClick={() => window.location.assign(import.meta.env.BASE_URL)}>
          {t.cancel}
        </MenuButton>
        <MenuButton primary onClick={onContinue}>
          {t.reset}
        </MenuButton>
      </div>
    </Overlay>
  );
}
