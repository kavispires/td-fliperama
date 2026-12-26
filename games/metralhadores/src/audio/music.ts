import { encodeScore } from '@shared/music/midi';
import { MusicPlayer, renderScore } from '@shared/music/synth';
import { type SongId, scoreFor, songSpec } from './soundtrack';

const rendered = new Map<SongId, Float32Array<ArrayBuffer>>();

/** Renders a song once and caches it. */
export function renderSong(id: SongId): Float32Array<ArrayBuffer> {
  let samples = rendered.get(id);
  if (!samples) {
    const { bpm, wave, rock } = songSpec(id);
    samples = renderScore(scoreFor(id), bpm, wave, rock);
    rendered.set(id, samples);
  }
  return samples;
}

export function createMusicPlayer(): MusicPlayer<SongId> {
  return new MusicPlayer(renderSong);
}

export function encodeMidi(id: SongId): Uint8Array {
  const { bpm, program, harmonyProgram } = songSpec(id);
  return encodeScore(scoreFor(id), bpm, { lead: program, bass: 38, harmony: harmonyProgram, arp: 80 });
}
