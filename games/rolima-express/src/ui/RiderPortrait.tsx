import { useEffect, useRef } from 'react';
import { VIEW_HEIGHT, VIEW_WIDTH } from '../engine/constants';
import type { RiderId, ThemeId, VillainId } from '../engine/types';
import { drawBackdrop } from '../renderer/backdrops';
import { PLAYER_CAR } from '../renderer/carArt';
import { drawCoasterCar } from '../renderer/gameRenderer';
import { drawRider, RIDER_CELL, type RiderFrame } from '../renderer/riders';

/** Draws into a canvas sized `width`×`height` CSS px at device resolution, with a logical `scale`. */
function useCanvasArt(
  width: number,
  height: number,
  scale: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
  deps: readonly unknown[],
) {
  const ref = useRef<HTMLCanvasElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: callers pass the art's inputs as `deps`
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const res = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    canvas.width = Math.round(width * res);
    canvas.height = Math.round(height * res);
    ctx.setTransform(res * scale, 0, 0, res * scale, 0, 0);
    ctx.clearRect(0, 0, width / scale, height / scale);
    paint(ctx);
  }, [width, height, scale, ...deps]);
  return ref;
}

/** A friend's (or villain's) seated upper body, the same art the ride draws. */
export function RiderPortrait({
  id,
  size,
  frame = 0,
  silhouette = false,
  className,
}: {
  id: RiderId | VillainId;
  size: number;
  frame?: RiderFrame;
  /** A locked friend: just a dark shape. */
  silhouette?: boolean;
  className?: string;
}) {
  const scale = size / RIDER_CELL.height;
  const width = RIDER_CELL.width * scale;
  const ref = useCanvasArt(
    width,
    size,
    scale,
    (ctx) => {
      drawRider(ctx, id, frame, RIDER_CELL.hipX, RIDER_CELL.hipY);
      if (!silhouette) return;
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = '#1e1b2e';
      ctx.fillRect(0, 0, RIDER_CELL.width, RIDER_CELL.height);
      ctx.globalCompositeOperation = 'source-over';
    },
    [id, frame, silhouette],
  );
  return (
    <span aria-hidden="true" className="contents">
      <canvas ref={ref} className={className} style={{ width, height: size }} />
    </span>
  );
}

/** The pair in their coaster car, for Pair Select and the title. */
export function CarPreview({
  front,
  back,
  golden,
  width,
  className,
}: {
  front: RiderId;
  back: RiderId | null;
  golden: boolean;
  width: number;
  className?: string;
}) {
  const scale = width / 56;
  const height = 40 * scale;
  const ref = useCanvasArt(
    width,
    height,
    scale,
    (ctx) =>
      drawCoasterCar(ctx, {
        x: 28,
        y: 26,
        angle: 0,
        inverted: false,
        front,
        back,
        frame: 1,
        body: PLAYER_CAR,
        golden,
        sheet: 'player',
        wheelSpin: 0.4,
        clock: 0.3,
      }),
    [front, back, golden],
  );
  return (
    <span aria-hidden="true" className="contents">
      <canvas ref={ref} className={className} style={{ width, height }} />
    </span>
  );
}

/**
 * A park's parallax backdrop (the ride's own art) as a decorative picture. `drift` scrolls it slowly for the
 * title screen (still with prefers-reduced-motion).
 */
export function ParkScene({
  theme,
  billboards = false,
  cameraX = 0,
  drift = false,
  className,
}: {
  theme: ThemeId;
  billboards?: boolean;
  cameraX?: number;
  drift?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const res = Math.min(3, Math.max(1.5, window.devicePixelRatio || 1));
    canvas.width = Math.round(VIEW_WIDTH * res);
    canvas.height = Math.round(VIEW_HEIGHT * res);
    ctx.setTransform(res, 0, 0, res, 0, 0);
    const still = !drift || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const start = performance.now();
    const paint = (now: number) => {
      const time = (now - start) / 1000;
      drawBackdrop(ctx, theme, billboards, cameraX + (still ? 0 : time * 24), 0, still ? 0 : time);
      if (!still) raf = requestAnimationFrame(paint);
    };
    paint(start);
    return () => cancelAnimationFrame(raf);
  }, [theme, billboards, cameraX, drift]);
  return (
    <span aria-hidden="true" className="contents">
      <canvas ref={ref} className={className} />
    </span>
  );
}
