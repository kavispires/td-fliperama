import { useTranslation } from '@shared/i18n';
import { type Binding, type ControlRow, ControlsTable } from '@shared/ui/controls';
import { text } from '../i18n/text';

type ControlsText = (typeof text)['en']['controls'];
type BoardText = (typeof text)['en']['board'];

export type ControlAction =
  'hop' | 'take' | 'bays' | 'fraud' | 'collect' | 'cancel' | 'coupon' | 'pause' | 'mute';

const ACTIONS: readonly ControlAction[] = [
  'hop',
  'take',
  'bays',
  'fraud',
  'collect',
  'cancel',
  'coupon',
  'pause',
  'mute',
];

export function controlBindings(t: ControlsText, board: BoardText): Record<ControlAction, Binding> {
  return {
    hop: { keyboard: ['Tab', 'Shift+Tab'], xbox: ['D-pad'], touch: [] },
    take: { keyboard: ['Enter', 'E'], xbox: ['A'], touch: [t.tap] },
    bays: { keyboard: ['1–6'], xbox: ['LB', 'RB'], touch: [t.bay] },
    fraud: { keyboard: ['P'], xbox: ['X'], touch: [board.fraudLabel] },
    collect: { keyboard: ['F'], xbox: ['Y'], touch: [] },
    cancel: { keyboard: ['Esc', 'Backspace'], xbox: ['B'], touch: ['✕'] },
    coupon: { keyboard: ['Shift+1–6'], xbox: ['LT'], touch: ['$'] },
    pause: { keyboard: ['Space', 'Esc'], xbox: ['Menu'], touch: ['II'] },
    mute: { keyboard: ['M'], xbox: ['View'], touch: ['🔊'] },
  };
}

/** The picked controller's bindings, shown on the pause screen and in How to play. */
export function ControlsCard() {
  const all = useTranslation(text);
  const t = all.controls;
  const bindings = controlBindings(t, all.board);
  const rows: ControlRow[] = ACTIONS.map((action) => ({ label: t[action], binding: bindings[action] }));
  return (
    <ControlsTable
      headings={{ action: t.action, scheme: { keyboard: t.keyboard, xbox: t.xbox, touch: t.touch } }}
      move={{ label: t.aim, touch: t.touchAim }}
      rows={rows}
    />
  );
}
