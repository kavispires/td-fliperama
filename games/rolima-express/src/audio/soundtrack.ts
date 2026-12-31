import { DRUM, LOOP_BEATS, loopScore, type Note, type Theme } from '@shared/music/score';
import { BEAT_SEC, BEATS_PER_BAR } from '../engine/constants';
import type { GameState, ThemeId } from '../engine/types';

/** The title theme, one song per park, and Disco Flip's beat-locked song. */
export type TrackId = 'title' | ThemeId | 'disco';

/**
 * Original 16-bit coaster loops: a brassy fairground title march, a sunny boardwalk shuffle, a creaky spooky
 * midway waltz-feel, a bouncy jungle marimba, a twangy canyon
 * gallop, a twinkly alpine sprint, a heavy Magma Foundry stomp, a driving neon-park synth run and Disco Flip's beat-locked disco. Melody offsets are semitones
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
  disco: {
    // Disco Flip: four-on-the-floor at the beat-flip clock's tempo; each bar is one rail colour.
    bpm: 60 / BEAT_SEC,
    root: 57,
    wave: 'square',
    program: 81,
    major: false,
    chords: [0, 5, 8, 7],
    question: [0, 7, 12, 10, 12, null, 15, 12],
    answer: [10, null, 7, 5, 7, null, 3, null],
  },
};

export const TRACK_IDS = Object.keys(THEMES) as TrackId[];

export function scoreFor(id: TrackId): Note[] {
  return id === 'disco' ? discoScore() : loopScore(THEMES[id], THEMES[id].major);
}

/** The song for a run: Disco Flip's rides lock to the beat-flip clock, everything else plays its park's song. */
export function trackFor(state: GameState): TrackId {
  return state.gimmick === 'beat_flip' ? 'disco' : state.theme;
}

/**
 * Disco Flip's song, built so the ear can time the swaps. Beat 0 of the loop is beat 0 of the beat-flip clock
 * (the engine keeps them locked), and every bar is one rail colour:
 * - the shared melody and arps, with disco drums and an octave-bouncing bass;
 * - a chord stab and a crash on every downbeat, the moment the colours swap;
 * - a rising four-note riser on beat 4, the warning beat when the rails flash.
 */
function discoScore(): Note[] {
  const theme = THEMES.disco;
  // Its own drums and bass; beat 4 clears the arps for the riser.
  const notes = loopScore(theme, theme.major).filter(
    (n) => n.voice !== 'drums' && n.voice !== 'bass' && !(n.voice === 'arp' && n.beat % BEATS_PER_BAR >= 3),
  );
  const add = (beat: number, duration: number, pitch: number, voice: Note['voice'], velocity: number) =>
    notes.push({ beat, duration, pitch, voice, velocity });
  const bars = LOOP_BEATS / BEATS_PER_BAR;
  for (let bar = 0; bar < bars; bar++) {
    const start = bar * BEATS_PER_BAR;
    const section = Math.floor(bar / 4);
    const key = theme.root + (section === 3 ? 2 : 0);
    const chord = key + theme.chords[bar % 4];
    // The swap: a stab of the new bar's chord and a crash.
    for (const tone of [0, 3, 7, 12]) add(start, 0.3, chord + tone, 'harmony', 96);
    add(start, 1.2, DRUM.crash, 'drums', section === 0 ? 64 : 80);
    for (let beat = 0; beat < BEATS_PER_BAR; beat++) {
      add(start + beat, 0.12, DRUM.kick, 'drums', 108);
      add(start + beat + 0.5, 0.3, DRUM.openHat, 'drums', 46);
      if (beat % 2 === 1) add(start + beat, 0.12, DRUM.snare, 'drums', 90);
      if (section > 0) add(start + beat + 0.25, 0.06, DRUM.hat, 'drums', 30);
      add(start + beat, 0.2, chord - 24, 'bass', 96);
      add(start + beat + 0.5, 0.2, chord - 12, 'bass', 80);
    }
    // The warning beat: a riser up the new chord, getting louder into the swap.
    const nextBar = (bar + 1) % bars;
    const next = theme.root + (Math.floor(nextBar / 4) === 3 ? 2 : 0) + theme.chords[nextBar % 4];
    for (const [i, tone] of [0, 3, 7, 12].entries())
      add(start + 3 + i / 4, 0.18, next + 12 + tone, 'arp', 60 + i * 14);
  }
  return notes.sort((a, b) => a.beat - b.beat);
}
