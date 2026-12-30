import type { BackdropMotif, ThemeId, TrackStyle } from './types';

/**
 * A park setting's look. The renderer reads every color from here, so a new setting is one entry in
 * `THEMES` plus its id in `ThemeId`. English names live here; Portuguese ones go in the i18n content table.
 */
export type ThemeSpec = {
  id: ThemeId;
  name: string;
  trackStyle: TrackStyle;
  backdrop: BackdropMotif;
  /** Sky gradient, top to bottom. */
  sky: readonly [string, string, string];
  /** Draw a starfield over the sky. */
  stars: boolean;
  /** Drifting snow particles. */
  snow: boolean;
  /** Far and near parallax silhouettes. */
  farLayer: string;
  nearLayer: string;
  /** Backdrop accent lights (Ferris wheel bulbs, midway lamps, neon signs). */
  lights: readonly string[];
  /** Rail top, rail side and trestle beam colors. */
  rail: string;
  railShade: string;
  trestle: string;
  /** Ground / pit fill under the trestles. */
  ground: string;
  /** Colors for the ceiling and upper auxiliary rails. */
  auxRail: string;
  /** Coin-spark and wheel-spark tint. */
  spark: string;
  /** Background music cue the audio layer can map to a `Theme` table. */
  music: string;
};

/** The 4 reusable park settings. */
export const THEMES: Readonly<Record<ThemeId, ThemeSpec>> = {
  boardwalk: {
    id: 'boardwalk',
    name: 'Sunny Boardwalk',
    trackStyle: 'wood',
    backdrop: 'ferris',
    sky: ['#38bdf8', '#7dd3fc', '#e0f2fe'],
    stars: false,
    snow: false,
    farLayer: '#93c5fd',
    nearLayer: '#f59e0b',
    lights: ['#facc15', '#f87171', '#ffffff'],
    rail: '#b45309',
    railShade: '#78350f',
    trestle: '#92400e',
    ground: '#fde68a',
    auxRail: '#d97706',
    spark: '#fde047',
    music: 'boardwalk',
  },
  midway: {
    id: 'midway',
    name: 'Spooky Midway',
    trackStyle: 'steel',
    backdrop: 'spooky',
    sky: ['#1e1b4b', '#6d28d9', '#fb923c'],
    stars: true,
    snow: false,
    farLayer: '#312e81',
    nearLayer: '#1c1917',
    lights: ['#fb923c', '#facc15', '#a855f7'],
    rail: '#94a3b8',
    railShade: '#475569',
    trestle: '#334155',
    ground: '#1c1917',
    auxRail: '#cbd5e1',
    spark: '#fb923c',
    music: 'midway',
  },
  alpine: {
    id: 'alpine',
    name: 'Alpine Thrill',
    trackStyle: 'ice',
    backdrop: 'peaks',
    sky: ['#0c1445', '#1e3a8a', '#22d3ee'],
    stars: true,
    snow: true,
    farLayer: '#cbd5e1',
    nearLayer: '#f8fafc',
    lights: ['#a5f3fc', '#e0f2fe'],
    rail: '#bae6fd',
    railShade: '#38bdf8',
    trestle: '#7dd3fc',
    ground: '#e2e8f0',
    auxRail: '#e0f2fe',
    spark: '#a5f3fc',
    music: 'alpine',
  },
  neon_park: {
    id: 'neon_park',
    name: 'Neon Mega-Park',
    trackStyle: 'neon',
    backdrop: 'skyline',
    sky: ['#020617', '#3b0764', '#831843'],
    stars: true,
    snow: false,
    farLayer: '#1e1b4b',
    nearLayer: '#0f172a',
    lights: ['#f0abfc', '#facc15', '#22d3ee'],
    rail: '#e879f9',
    railShade: '#a21caf',
    trestle: '#facc15',
    ground: '#0f172a',
    auxRail: '#facc15',
    spark: '#f0abfc',
    music: 'neon_park',
  },
};

export const THEME_IDS: readonly ThemeId[] = ['boardwalk', 'midway', 'alpine', 'neon_park'];
