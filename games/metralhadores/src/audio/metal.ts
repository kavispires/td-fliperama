import { DRUM, LOOP_BEATS, type Note, type Voice } from '@shared/music/score';

/**
 * The stage run's original metal loop (rendered through the overdriven-guitar synth). Sixteen bars in E
 * minor: a galloping intro riff, a chugging verse with a lead riff, an anthem chorus on the double kick,
 * then a shred solo of 16th-note arpeggios. `harmony` is the rhythm guitar, `lead` the solo guitar.
 */
export const METAL = { bpm: 172, wave: 'sawtooth', program: 30, rhythmProgram: 29 } as const;

/** Low E: the rhythm guitar's open string; chord offsets are semitones from it. */
const E = 40;
const LEAD = 64;
const VERSE = [0, 0, -4, -2] as const;
const CHORUS = [0, -4, -2, -5] as const;
/** Beat-4 stabs that answer the intro gallop (G·A, then B·B♭). */
const INTRO_STABS = [
  [3, 5],
  [7, 6],
] as const;

type Pitch = number | null;
const VERSE_LEAD: readonly (readonly Pitch[])[] = [
  [12, null, 10, 12, 15, 14, 12, 10],
  [7, null, 8, 7, 5, 3, 5, null],
  [8, null, 7, 8, 12, null, 15, 12],
  [10, null, 14, 17, 14, null, 10, null],
];
const CHORUS_LEAD: readonly (readonly Pitch[])[] = [
  [12, null, null, null, 15, null, 19, null],
  [20, null, null, null, 19, null, 15, null],
  [17, null, null, null, 14, null, 10, null],
  [11, null, 14, null, 19, null, null, null],
];
/** Arpeggio tones per solo bar: Em, C, D, B. */
const SOLO_TONES = [
  [0, 3, 7, 12, 15, 19],
  [-4, 0, 3, 8, 12, 15],
  [-2, 2, 5, 10, 14, 17],
  [-5, -1, 2, 7, 11, 14],
] as const;
const SWEEP = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 0, 1, 2, 3, 4, 5] as const;

export function metalScore(): Note[] {
  const notes: Note[] = [];
  const add = (beat: number, duration: number, pitch: number, voice: Voice, velocity: number) =>
    notes.push({ beat, duration, pitch, voice, velocity: Math.min(127, velocity) });
  /** Palm-muted root + fifth. */
  const chug = (beat: number, root: number, velocity = 100) => {
    add(beat, 0.16, root, 'harmony', velocity);
    add(beat, 0.16, root + 7, 'harmony', velocity - 10);
    add(beat, 0.16, root, 'bass', velocity - 8);
  };
  /** Open power chord: root, fifth, octave. */
  const power = (beat: number, duration: number, root: number, velocity = 120) => {
    for (const tone of [0, 7, 12]) add(beat, duration, root + tone, 'harmony', velocity);
    add(beat, duration, root, 'bass', velocity - 10);
  };
  const melody = (start: number, phrase: readonly Pitch[], velocity: number) => {
    for (const [step, offset] of phrase.entries()) {
      if (offset === null) continue;
      let held = 1;
      while (step + held < phrase.length && phrase[step + held] === null) held++;
      add(start + step / 2, held / 2 - 0.05, LEAD + offset, 'lead', velocity);
    }
  };

  for (let bar = 0; bar < LOOP_BEATS / 4; bar++) {
    const start = bar * 4;
    const section = Math.floor(bar / 4);
    const inSection = bar % 4;
    const fill = inSection === 3;

    if (section === 0) {
      for (let beat = 0; beat < 3; beat++) for (const at of [0, 0.5, 0.75]) chug(start + beat + at, E);
      const [a, b] = INTRO_STABS[inSection % 2];
      power(start + 3, 0.45, E + a);
      power(start + 3.5, 0.45, E + b);
    } else if (section === 1) {
      const root = E + VERSE[inSection];
      for (let step = 0; step < 8; step++)
        if (step % 4 === 0) power(start + step / 2, 0.45, root, 116);
        else chug(start + step / 2, root, step % 2 ? 88 : 100);
      melody(start, VERSE_LEAD[inSection], 104);
    } else if (section === 2) {
      const root = E + CHORUS[inSection];
      power(start, 1.9, root);
      power(start + 2, 1.9, root, 112);
      melody(start, CHORUS_LEAD[inSection], 112);
    } else {
      const root = E + CHORUS[inSection];
      for (let step = 0; step < 16; step++) chug(start + step / 4, root, step % 4 === 0 ? 104 : 84);
      for (const [step, index] of SWEEP.entries())
        add(start + step / 4, 0.22, LEAD + SOLO_TONES[inSection][index], 'lead', step % 4 === 0 ? 112 : 94);
    }

    // Drums: crash on each section, gallop kick under the intro, eighths in the verse, double kick after.
    if (inSection === 0) add(start, 1.5, DRUM.crash, 'drums', 100);
    const groove = fill ? 3 : 4;
    for (let beat = 0; beat < groove; beat++) {
      const kicks = section === 0 ? [0, 0.5, 0.75] : section === 1 ? [0, 0.5] : [0, 0.25, 0.5, 0.75];
      for (const at of kicks) add(start + beat + at, 0.1, DRUM.kick, 'drums', at ? 86 : 108);
      if (beat % 2 === 1) add(start + beat, 0.12, DRUM.snare, 'drums', 104);
      if (section === 2 && beat % 2 === 0 && beat) add(start + beat, 0.8, DRUM.crash, 'drums', 76);
      for (const at of [0, 0.5])
        add(start + beat + at, 0.08, section === 2 ? DRUM.openHat : DRUM.hat, 'drums', at ? 40 : 60);
    }
    if (fill) {
      const rolls = section % 2 ? [DRUM.highTom, DRUM.highTom, DRUM.midTom, DRUM.lowTom] : [DRUM.snare];
      for (let i = 0; i < 4; i++) {
        add(start + 3 + i / 4, 0.12, rolls[i % rolls.length], 'drums', 84 + i * 8);
        add(start + 3 + i / 4, 0.1, DRUM.kick, 'drums', 90);
      }
    }
  }
  return notes.sort((a, b) => a.beat - b.beat);
}
