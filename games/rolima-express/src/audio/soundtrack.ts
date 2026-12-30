import { loopScore, type Note, type Theme } from '@shared/music/score';
import type { ThemeId } from '../engine/types';

/** The title theme and one song per park. */
export type TrackId = 'title' | ThemeId;

/**
 * Original 16-bit coaster loops: a brassy fairground title march, a sunny boardwalk shuffle, a creaky spooky
 * midway waltz-feel, a bouncy jungle marimba, a twangy canyon
 * gallop, a twinkly alpine sprint, a heavy Magma Foundry stomp and a driving neon-park synth run. Melody offsets are semitones
 * from `root`; `null` holds the previous note (or rests on a downbeat). None of these quote an existing song.
 */
export const THEMES: Record<TrackId, Theme & { major: boolean }> = {
  title: {
    bpm: 144,
    root: 65,
    wave: 'square',
    program: 61,
    major: true,
    chords: [0, 9, 5, 7],
    question: [0, 4, 7, 12, 11, null, 7, 9],
    answer: [5, 9, 7, 4, 2, null, 0, null],
  },
  boardwalk: {
    bpm: 150,
    root: 62,
    wave: 'square',
    program: 81,
    major: true,
    chords: [0, 5, 9, 7],
    question: [4, 7, 9, 7, 4, 2, 4, null],
    answer: [9, 12, 11, 9, 7, null, 5, 4],
  },
  midway: {
    bpm: 138,
    root: 57,
    wave: 'triangle',
    program: 20,
    major: false,
    chords: [0, 8, 3, 7],
    question: [0, 3, 7, 6, 7, null, 3, 2],
    answer: [8, 7, 3, 5, 2, null, 11, null],
  },
  alpine: {
    bpm: 160,
    root: 67,
    wave: 'triangle',
    program: 11,
    major: true,
    chords: [0, 7, 9, 5],
    question: [12, 11, 7, 4, 7, 9, 7, null],
    answer: [5, 7, 9, 12, 14, null, 12, null],
  },
  neon_park: {
    bpm: 166,
    root: 58,
    wave: 'sawtooth',
    program: 87,
    major: false,
    chords: [0, 10, 8, 7],
    question: [0, 0, 12, 0, 10, 0, 7, 8],
    answer: [3, 5, 7, 10, 12, null, 10, 7],
  },
  jungle: {
    // Bouncy marimba over a I–IV–vi–V shuffle; hopping pentatonic, all short strikes.
    bpm: 156,
    root: 62,
    wave: 'triangle',
    program: 12,
    major: true,
    chords: [0, 5, 9, 7],
    question: [7, 4, 7, 9, 12, 9, 7, 4],
    answer: [2, 4, 2, 0, null, -3, 0, null],
  },
  canyon: {
    // A dusty minor gallop for twangy steel guitar: i–VI–VII–v, a big octave leap then a long fall.
    bpm: 132,
    root: 57,
    wave: 'square',
    program: 25,
    major: false,
    chords: [0, 8, 10, 7],
    question: [0, 7, 12, null, 10, 7, 8, 7],
    answer: [5, 3, 2, 3, 0, null, -5, null],
  },
  volcano: {
    // Heavy foundry stomp: a Phrygian riff with a tritone hammer-blow on distorted guitar.
    bpm: 148,
    root: 50,
    wave: 'sawtooth',
    program: 30,
    major: false,
    chords: [0, 1, 5, 6],
    question: [0, null, 0, 3, 1, null, 0, 6],
    answer: [5, 3, 1, 0, 1, null, -1, 0],
  },
};

export const TRACK_IDS = Object.keys(THEMES) as TrackId[];

export function scoreFor(id: TrackId): Note[] {
  return loopScore(THEMES[id], THEMES[id].major);
}
