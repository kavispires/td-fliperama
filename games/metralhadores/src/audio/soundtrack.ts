import { loopScore, type Note, type Theme } from '@shared/music/score';
import { METAL, metalScore } from './metal';

/** Title/menus, the brigadeiro rampage, the stage run, mini-boss fights, Yvolanda's finale and the rescue fanfare. */
export type SongId = 'menu' | 'stage' | 'boss' | 'yvolanda' | 'victory' | 'rampage';

type ThemeSong = Exclude<SongId, 'stage'>;

/**
 * Original 16-bit loops (the stage run has its own metal arrangement in `metal.ts`). Melody offsets are semitones from `root`; `null` holds the previous note (or rests
 * on a downbeat). None of these quote an existing song.
 */
export const THEMES: Record<ThemeSong, Theme & { major: boolean }> = {
  menu: {
    bpm: 132,
    root: 64,
    wave: 'square',
    program: 81,
    major: false,
    chords: [0, 5, 8, 7],
    question: [0, 3, 7, 10, null, 7, 8, 7],
    answer: [5, 3, 0, 3, 2, null, null, 7],
  },
  boss: {
    bpm: 164,
    root: 55,
    wave: 'sawtooth',
    program: 29,
    major: false,
    chords: [0, 1, 0, 6],
    question: [0, 1, 0, 6, 5, null, 1, 0],
    answer: [7, 6, 5, 1, 0, null, 6, null],
  },
  yvolanda: {
    bpm: 170,
    root: 53,
    wave: 'sawtooth',
    program: 19,
    major: false,
    chords: [0, 8, 3, 11],
    question: [12, 11, 8, 7, 3, null, 2, 0],
    answer: [3, 7, 8, 11, 12, null, 15, null],
  },
  rampage: {
    bpm: 200,
    root: 64,
    wave: 'sawtooth',
    program: 30,
    major: true,
    chords: [0, 5, 7, 5],
    question: [0, 4, 7, 12, 7, 12, 16, 12],
    answer: [14, 12, 11, 7, 9, 11, 12, null],
  },
  victory: {
    bpm: 138,
    root: 65,
    wave: 'square',
    program: 61,
    major: true,
    chords: [0, 5, 7, 0],
    question: [0, 4, 7, 12, null, 9, 12, null],
    answer: [11, 7, 9, 11, 12, null, null, null],
  },
};

export const SONG_IDS: readonly SongId[] = ['menu', 'stage', 'boss', 'yvolanda', 'victory', 'rampage'];

/** Tempo, browser lead synth, overdriven guitars or not, and the MIDI programs for lead and harmony. */
export function songSpec(id: SongId): {
  bpm: number;
  wave: OscillatorType;
  rock: boolean;
  program: number;
  harmonyProgram: number;
} {
  if (id === 'stage')
    return {
      bpm: METAL.bpm,
      wave: METAL.wave,
      rock: true,
      program: METAL.program,
      harmonyProgram: METAL.rhythmProgram,
    };
  const { bpm, wave, program } = THEMES[id];
  return {
    bpm,
    wave,
    rock: id === 'boss' || id === 'yvolanda' || id === 'rampage',
    program,
    harmonyProgram: 89,
  };
}

export function scoreFor(id: SongId): Note[] {
  return id === 'stage' ? metalScore() : loopScore(THEMES[id], THEMES[id].major);
}
