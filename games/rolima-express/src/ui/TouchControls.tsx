import { useTranslation } from '@shared/i18n';
import clsx from 'clsx';
import { ArrowDownToLine, ChevronLeft, ChevronsRight, Repeat } from 'lucide-react';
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
 * Spec §7 phone layout: a D-pad bottom-left (◀ brake, ▶ boost, ▼ drop, ▲ swap) for the left thumb, and hold
 * anywhere else to jump (longer hold, higher jump) with the right. Each button holds its own touch, so the pad and
 * the jump work together. Pause and mute live in the HUD's top-right corner, above this layer.
 */
export function TouchControls({
  controller,
  onPress,
  swap,
}: {
  controller: GameController;
  onPress: () => void;
  /** Swap works only while both seats are filled; otherwise ▲ shows dimmed. */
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
  const pad = 'size-16 text-[10px]';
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
      <div className="pointer-events-auto fixed touch-px touch-inset-bottom touch-inset-left z-20 grid grid-cols-3 grid-rows-3 gap-1 opacity-85">
        {swap ? (
          <PadButton
            control="swap"
            controller={controller}
            label={t.swap}
            onPress={onPress}
            className={clsx(pad, 'col-start-2 border-amber-300/60 bg-amber-500/30 active:bg-amber-500/60')}
          >
            <Repeat className="size-5" aria-hidden="true" />
            {t.swap}
          </PadButton>
        ) : (
          <div
            aria-hidden="true"
            className={clsx(
              pad,
              'col-start-2 flex flex-col items-center justify-center gap-0.5 border border-white/10 bg-black/20 font-display font-black tracking-wider text-white/30 uppercase',
            )}
          >
            <Repeat className="size-5" />
            {t.swap}
          </div>
        )}
        <PadButton
          control="left"
          controller={controller}
          label={t.brake}
          onPress={onPress}
          className={clsx(
            pad,
            'col-start-1 row-start-2 border-rose-300/60 bg-rose-500/30 active:bg-rose-500/60',
          )}
        >
          <ChevronLeft className="size-6" aria-hidden="true" />
          {t.brake}
        </PadButton>
        <PadButton
          control="right"
          controller={controller}
          label={t.boost}
          onPress={onPress}
          className={clsx(
            pad,
            'col-start-3 row-start-2 border-emerald-300/60 bg-emerald-500/30 active:bg-emerald-500/60',
          )}
        >
          <ChevronsRight className="size-6" aria-hidden="true" />
          {t.boost}
        </PadButton>
        {/* ▼ moves down a track: off an upper rail onto the one below, or off a ceiling rail. */}
        <PadButton
          control="drop"
          controller={controller}
          label={t.drop}
          onPress={onPress}
          className={clsx(
            pad,
            'col-start-2 row-start-3 border-sky-300/60 bg-sky-500/30 active:bg-sky-500/60',
          )}
        >
          <ArrowDownToLine className="size-5" aria-hidden="true" />
          {t.drop}
        </PadButton>
      </div>
      <p className="pointer-events-none fixed touch-px touch-inset-bottom touch-inset-right z-[6] rounded-full bg-black/40 px-3 py-1 font-display text-xs text-white/75">
        {t.jump}
      </p>
    </>
  );
}
