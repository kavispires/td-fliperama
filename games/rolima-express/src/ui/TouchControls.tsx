import { useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { ArrowDownToLine, Repeat } from 'lucide-react';
import { type PointerEvent, type ReactNode, useRef } from 'react';
import { TEXT } from '../i18n/text';
import type { Control, GameController } from './gameController';

function PadButton({
  control,
  controller,
  label,
  className,
  onPress,
  children,
}: {
  control: Control;
  controller: GameController;
  label: string;
  className: string;
  onPress: () => void;
  children: ReactNode;
}) {
  const down = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    onPress();
    controller.setTouch(control, true);
  };
  const up = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    controller.setTouch(control, false);
  };
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(event) => event.preventDefault()}
      className={clsx(
        'flex touch-none flex-col items-center justify-center gap-0.5 rounded-full border border-white/25 bg-black/35 font-display text-xs font-black tracking-wider text-white uppercase backdrop-blur-sm select-none active:bg-white/30',
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * Spec §7 phone layout: hold anywhere on the screen to jump (longer hold, higher jump), with compact Drop and
 * Swap buttons bottom-left. Pause and mute live in the HUD's top-right corner, above this layer.
 */
export function TouchControls({
  controller,
  onPress,
  swap,
}: {
  controller: GameController;
  onPress: () => void;
  /** Show Swap (only while both seats are filled). */
  swap: boolean;
}) {
  const t = useTranslation(TEXT).touch;
  const pointers = useRef(new Set<number>());
  const press = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.add(event.pointerId);
    onPress();
    controller.setTouch('jump', true);
  };
  const release = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) controller.setTouch('jump', false);
  };
  return (
    <>
      {/* biome-ignore lint/a11y/useSemanticElements: a full-screen hold surface, not a focusable button */}
      <div
        role="button"
        tabIndex={-1}
        aria-label={t.jump}
        onPointerDown={press}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onContextMenu={(event) => event.preventDefault()}
        className="fixed inset-0 z-[5] touch-none select-none"
      />
      <div className="pointer-events-auto fixed touch-px touch-inset-bottom touch-inset-left z-20 flex items-end gap-2 opacity-85">
        <PadButton
          control="drop"
          controller={controller}
          label={t.drop}
          onPress={onPress}
          className="size-16 border-sky-300/60 bg-sky-500/30 active:bg-sky-500/60"
        >
          <ArrowDownToLine className="size-6" aria-hidden="true" />
          {t.drop}
        </PadButton>
        {swap && (
          <PadButton
            control="swap"
            controller={controller}
            label={t.swap}
            onPress={onPress}
            className="size-14 border-amber-300/60 bg-amber-500/30 active:bg-amber-500/60"
          >
            <Repeat className="size-5" aria-hidden="true" />
            {t.swap}
          </PadButton>
        )}
      </div>
      <p className="pointer-events-none fixed touch-px touch-inset-bottom touch-inset-right z-[6] rounded-full bg-black/40 px-3 py-1 font-display text-xs text-white/75">
        {t.jump}
      </p>
    </>
  );
}
