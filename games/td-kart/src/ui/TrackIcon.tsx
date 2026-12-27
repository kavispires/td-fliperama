import clsx from 'clsx';
import { TRACKS } from '../engine/tracks';
import type { TrackId } from '../engine/types';
import { type WorldFrame, worldSheet } from '../renderer/sheets';
import { SheetCell } from './SheetCell';

/** Each course's signature prop (single-cell frames only), shown as its icon on the setup screens. */
export const TRACK_ICON: Record<TrackId, WorldFrame> = {
  soccer_pitch: 'soccer_goal',
  marigold_hollow: 'marigold_cluster',
  coconut_boardwalk: 'coconut_palm',
  espresso_boulevard: 'coffee_cup',
  morro_sprint: 'laundry_facade',
  circuit_plaza: 'racing_light',
  rural_lands: 'mandacaru',
  thunderboard_speedway: 'tesla_coil',
  frost_ring_arena: 'snowman',
  critical_roll_keep: 'd20_pillar',
  amethyst_rift: 'crystal_cluster',
  cinder_grudge_circuit: 'magma_spire',
  fliperama_prism: 'arcade_cabinet',
};

/** The course's signature prop over a tile in its sky and ground colours; a silhouette while locked. */
export function TrackIcon({ id, locked, className }: { id: TrackId; locked?: boolean; className?: string }) {
  const { palette } = TRACKS[id];
  const frame = TRACK_ICON[id];
  return (
    <span
      aria-hidden="true"
      className={clsx('relative block shrink-0 overflow-hidden rounded-lg', className)}
      style={{
        background: `linear-gradient(${palette.skyTop}, ${palette.skyBottom} 68%, ${palette.offroadA} 68%)`,
      }}
    >
      <SheetCell
        sheet={{ kind: worldSheet(frame) }}
        frame={frame}
        className={clsx('size-full', locked && 'brightness-0 opacity-50')}
      />
    </span>
  );
}
