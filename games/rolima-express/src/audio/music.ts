import { encodeScore } from '@shared/music/midi';
import { MusicPlayer, renderScore } from '@shared/music/synth';
import { scoreFor, THEMES, type TrackId } from './soundtrack';

const rendered = new Map<TrackId, Float32Array<ArrayBuffer>>();

/** Renders a song once and caches it. */
export function renderTrack(id: TrackId): Float32Array<ArrayBuffer> {
  let samples = rendered.get(id);
  if (!samples) {
    samples = renderScore(scoreFor(id), THEMES[id].bpm, THEMES[id].wave);
    rendered.set(id, samples);
  }
  return samples;
}

export function createMusicPlayer(): MusicPlayer<TrackId> {
  return new MusicPlayer(renderTrack);
}

export function encodeMidi(id: TrackId): Uint8Array {
  return encodeScore(scoreFor(id), THEMES[id].bpm, {
    lead: THEMES[id].program,
    bass: 38,
    harmony: 89,
    arp: 80,
  });
}
