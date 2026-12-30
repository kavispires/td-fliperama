import { useTranslation } from '@shared/i18n';
import { type ReactNode, useEffect, useRef } from 'react';
import type { SoundEngine } from '../audio/soundEngine';
import { VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import type { GameEvent, GameResult } from '../engine/types';
import { TEXT } from '../i18n/text';
import { RolimaRenderer } from '../renderer/gameRenderer';
import type { GameController } from './gameController';
import { type HudSnapshot, hudSnapshot, sameHud } from './hudState';

interface Props {
  controller: GameController;
  sound: SoundEngine;
  golden: boolean;
  paused: boolean;
  onHud: (hud: HudSnapshot) => void;
  onEvents: (events: GameEvent[]) => void;
  onResult: (result: GameResult) => void;
  children?: ReactNode;
}

export function fitStage(width: number, height: number): { width: number; height: number } {
  const w = Math.floor(Math.min(width, (height * VIEW_WIDTH) / VIEW_HEIGHT));
  return { width: w, height: Math.floor((w * VIEW_HEIGHT) / VIEW_WIDTH) };
}

/** Backing-store scale over the 480×360 logical canvas: at least 2× so the vector art stays crisp. */
function resolution(): number {
  return Math.min(3, Math.max(2, Math.ceil(window.devicePixelRatio || 1)));
}

/**
 * Owns the requestAnimationFrame loop for one ride: fixed-step engine ticks, the canvas render, sounds,
 * keyboard listeners, the HUD snapshot (pushed to React only when something changed) and the result.
 */
export function GameCanvas({
  controller,
  sound,
  golden,
  paused,
  onHud,
  onEvents,
  onResult,
  children,
}: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const text = useTranslation(TEXT);
  const callbacks = useRef({ onHud, onEvents, onResult });
  callbacks.current = { onHud, onEvents, onResult };
  const rendererRef = useRef<RolimaRenderer | null>(null);
  if (!rendererRef.current) rendererRef.current = new RolimaRenderer(resolution());
  const renderer = rendererRef.current;
  renderer.labels = text.canvas;
  renderer.golden = golden;

  useEffect(() => {
    const canvas = canvasRef.current;
    const frame = frameRef.current;
    const stage = stageRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !frame || !stage || !ctx) return;
    const res = renderer.res;
    canvas.width = VIEW_WIDTH * res;
    canvas.height = VIEW_HEIGHT * res;
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const opts = { reducedMotion: motionQuery.matches, paused: false };
    const onMotion = () => {
      opts.reducedMotion = motionQuery.matches;
    };
    motionQuery.addEventListener('change', onMotion);

    const resize = () => {
      const box = frame.getBoundingClientRect();
      const { width, height } = fitStage(Math.max(160, box.width), Math.max(120, box.height));
      stage.style.width = `${width}px`;
      stage.style.height = `${height}px`;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(frame);
    resize();

    let lastHud: HudSnapshot | null = null;
    let reported = false;
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const { state } = controller;
      controller.advance(dt);
      const events = controller.drainEvents();
      if (events.length) {
        renderer.onEvents(events, state, opts.reducedMotion);
        sound.play(events);
        callbacks.current.onEvents(events);
      }
      if (!controller.paused) sound.tick(state);
      opts.paused = controller.paused;
      ctx.setTransform(res, 0, 0, res, 0, 0);
      renderer.render(ctx, state, controller.paused ? 0 : dt, opts);
      const hud = hudSnapshot(state, controller.paused);
      if (!sameHud(lastHud, hud)) {
        lastHud = hud;
        callbacks.current.onHud(hud);
      }
      const result = controller.result;
      if (result && !reported) {
        reported = true;
        callbacks.current.onResult(result);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('dialog, input, select, textarea')) return;
      if (target?.closest('button, a') && (event.code === 'Space' || event.code === 'Enter')) return;
      sound.unlock();
      if (controller.keyDown(event.code, event.repeat)) event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => controller.keyUp(event.code);
    const onHidden = () => {
      if (document.hidden && !controller.paused) controller.togglePause();
    };
    const onBlur = () => controller.releaseAll();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onHidden);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      motionQuery.removeEventListener('change', onMotion);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [controller, sound, renderer]);

  return (
    <div ref={frameRef} className="flex min-h-0 w-full flex-1 items-center justify-center">
      <div
        ref={stageRef}
        data-paused={paused}
        className="@container relative overflow-hidden rounded-xl bg-black shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10"
      >
        <canvas
          ref={canvasRef}
          width={VIEW_WIDTH * 2}
          height={VIEW_HEIGHT * 2}
          className="block size-full"
          role="img"
          aria-label={text.hud.canvas}
        />
        {children}
      </div>
    </div>
  );
}
