import { useTranslation } from '@shared/i18n';
import { type Binding, ControlsTable } from '@shared/ui/controls';
import { TEXT } from '../i18n/text';

export type ControlAction = 'lean' | 'jump' | 'drop' | 'swap' | 'pause' | 'mute' | 'back';

/** One binding per action (spec §7), shown by the shared controls components. */
export function controlBindings(touch: (typeof TEXT)['en']['touch']): Record<ControlAction, Binding> {
  return {
    lean: { keyboard: ['←', '→', 'A', 'D'], xbox: ['LS', 'D-pad'], touch: [] },
    jump: { keyboard: ['Space', 'W', '↑'], xbox: ['A'], touch: [touch.hold] },
    drop: { keyboard: ['S', '↓'], xbox: ['B', 'D-pad'], touch: [touch.drop] },
    swap: { keyboard: ['Shift', 'C', 'E'], xbox: ['X'], touch: [touch.swap] },
    pause: { keyboard: ['Esc', 'P'], xbox: ['Menu'], touch: ['❚❚'] },
    mute: { keyboard: ['M'], xbox: ['View'], touch: ['🔊'] },
    back: { keyboard: [], xbox: ['B'], touch: [] },
  };
}

const SUMMARY_ACTIONS: readonly ControlAction[] = ['lean', 'jump', 'drop', 'swap', 'pause'];

/** Rolimã Express's bindings with the active language's labels, for the shared controls components. */
export function useRolimaControls() {
  const text = useTranslation(TEXT);
  const t = text.controls;
  const bindings = controlBindings(text.touch);
  const actions = Object.keys(bindings) as ControlAction[];
  return {
    bindings,
    headings: { action: t.action, scheme: { keyboard: t.keyboard, xbox: t.xbox, touch: t.touch } },
    rows: actions.map((action) => ({
      label: action === 'lean' ? t.move : t[action],
      binding: bindings[action],
    })),
    /** The title screen's one-line summary skips menu-only and mute. */
    summary: SUMMARY_ACTIONS.map((action) => ({
      label: action === 'lean' ? t.move : t[action],
      binding: bindings[action],
    })),
  };
}

/** The selected controller's bindings, shown on the pause screen and in How to play. */
export function ControlsCard() {
  const { headings, rows } = useRolimaControls();
  return <ControlsTable headings={headings} rows={rows} />;
}
