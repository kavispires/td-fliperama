import { useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PointerEvent, ReactNode } from 'react';
import { metralhadoresText } from '../i18n/text';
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
        'flex touch-none items-center justify-center rounded-full border border-white/20 bg-white/10 font-display font-black tracking-wider text-white backdrop-blur-sm select-none active:bg-white/30',
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Spec §4 phone layout: big ← → bottom-left, a big DASH bottom-right with a smaller BOMB above it. */
export function TouchControls({
  controller,
  onPress,
  overlay,
}: {
  controller: GameController;
  onPress: () => void;
  /** Landscape phones float the pads over the screen edges instead of stacking them below. */
  overlay: boolean;
}) {
  const t = useTranslation(metralhadoresText).touch;
  const arrows = (
    <div className="flex gap-2">
      <PadButton
        control="left"
        controller={controller}
        label={t.left}
        onPress={onPress}
        className="size-18 rounded-2xl"
      >
        <ChevronLeft className="size-9" aria-hidden="true" />
      </PadButton>
      <PadButton
        control="right"
        controller={controller}
        label={t.right}
        onPress={onPress}
        className="size-18 rounded-2xl"
      >
        <ChevronRight className="size-9" aria-hidden="true" />
      </PadButton>
    </div>
  );
  const buttons = (
    <div className="flex flex-col items-end gap-2">
      <PadButton
        control="bomb"
        controller={controller}
        label={t.bomb}
        onPress={onPress}
        className="size-14 border-rose-300/60 bg-rose-500/30 text-xs active:bg-rose-500/60"
      >
        BOMB
      </PadButton>
      <PadButton
        control="dash"
        controller={controller}
        label={t.dash}
        onPress={onPress}
        className="size-20 border-accent/60 bg-accent/35 text-sm active:bg-accent/60"
      >
        DASH
      </PadButton>
    </div>
  );
  if (overlay) {
    return (
      <>
        <div className="pointer-events-auto fixed touch-px touch-inset-bottom touch-inset-left z-20 opacity-85">
          {arrows}
        </div>
        <div className="pointer-events-auto fixed touch-px touch-inset-right touch-inset-bottom z-20 opacity-85">
          {buttons}
        </div>
      </>
    );
  }
  return (
    <div className="flex w-full items-end justify-between touch-px touch-gutter">
      {arrows}
      {buttons}
    </div>
  );
}
