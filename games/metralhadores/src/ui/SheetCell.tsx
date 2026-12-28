import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import type { BossId, CharacterId, EnemyKind, PickupKind } from '../engine/types';
import {
  CELL,
  cellOrigin,
  FRAMES,
  MONSTER_FRAME,
  type MonsterFrame,
  PICKUP_FRAME,
  PLAYER_FRAME,
  type PlayerFrame,
  sheetRows,
} from '../renderer/sheets';
import { SpriteBank } from '../renderer/spriteBank';

const bank = new SpriteBank();

/** One sheet cell shown in the UI: a friend frame, a mutant's or boss's frame (its trophy portrait by default), or an item. */
export type CellArt =
  | { kind: 'friend'; id: CharacterId; frame: PlayerFrame }
  | { kind: 'pickup'; id: PickupKind }
  | { kind: 'boss'; id: BossId; frame?: MonsterFrame }
  | { kind: 'mutant'; id: EnemyKind; frame?: MonsterFrame };

function paint(ctx: CanvasRenderingContext2D, art: CellArt) {
  ctx.clearRect(0, 0, CELL, CELL);
  if (art.kind === 'pickup') {
    ctx.drawImage(bank.pickups(), PICKUP_FRAME[art.id] * CELL, 0, CELL, CELL, 0, 0, CELL, CELL);
    return;
  }
  const key =
    art.kind === 'friend'
      ? ({ kind: 'player', id: art.id } as const)
      : art.kind === 'boss'
        ? ({ kind: 'boss', id: art.id } as const)
        : ({ kind: 'enemy', id: art.id } as const);
  const frame = art.kind === 'friend' ? PLAYER_FRAME[art.frame] : MONSTER_FRAME[art.frame ?? 'portrait'];
  // A tall mutant's cell is fitted into the square, centred; its trophy plaque fills the cell's top square.
  const rows = FRAMES[key.kind][frame] === 'portrait' ? 1 : sheetRows(key);
  const { x, y } = cellOrigin(key.kind, frame, sheetRows(key));
  const w = CELL / rows;
  ctx.drawImage(bank.get(key).canvas, x, y, CELL, CELL * rows, (CELL - w) / 2, 0, w, CELL);
}

export function SheetCell({
  art,
  className,
  dim,
}: {
  art: CellArt;
  className?: string;
  /** Locked: a dark silhouette. */
  dim?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify(art);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx) paint(ctx, JSON.parse(key) as CellArt);
  }, [key]);
  return (
    <span aria-hidden="true" className={clsx('relative block', className)}>
      <canvas
        ref={ref}
        width={CELL}
        height={CELL}
        className={clsx('aspect-square w-full', dim && 'opacity-40 brightness-0')}
      />
    </span>
  );
}
