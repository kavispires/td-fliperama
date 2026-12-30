import type { GameEvent, GameState } from '../engine/types';
import { createMusicPlayer } from './music';
import type { TrackId } from './soundtrack';

type Wave = OscillatorType;

/** Rising notes for T, A, R, D, E (a major pentatonic climb). */
const LETTER_NOTES = [523.25, 587.33, 659.25, 783.99, 880];
/** The chase countdown ticks every second once it drops to this. */
const CHASE_TICK_FROM = 5;

/**
 * Synthesized Web Audio effects for Rolimã Express (jumps, coins, the T-A-R-D-E climb, the lift-hill ratchet,
 * flames, gates, rivals, fanfares) plus the soundtrack, on separate music / effects gains under one master.
 * No asset files.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private effects: GainNode | null = null;
  private effectsVolume = 1;
  private noise: AudioBuffer | null = null;
  private music = createMusicPlayer();
  private track: TrackId | null = 'title';
  private musicVolume = 0;
  private lastCoin = 0;
  private lastChaseTick = -1;
  muted = false;

  setEffectsVolume(volume: number): void {
    this.effectsVolume = volume;
    if (this.ctx && this.effects) this.effects.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.035);
  }

  setMusic(track: TrackId, volume: number): void {
    this.track = track;
    this.musicVolume = volume;
    if (this.ctx && this.master) this.music.play(this.ctx, this.master, track, volume);
  }

  /** Browsers only allow audio after a user gesture; call this from one. */
  unlock(): void {
    if (typeof window === 'undefined') return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    const limiter = this.ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 12;
    this.master.connect(limiter).connect(this.ctx.destination);
    this.effects = this.ctx.createGain();
    this.effects.gain.value = this.effectsVolume;
    this.effects.connect(this.master);
    const length = Math.floor(this.ctx.sampleRate * 0.8);
    this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    if (this.track) this.setMusic(this.track, this.musicVolume);
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private get silent(): boolean {
    return !this.ctx || !this.effects || this.muted || this.effectsVolume === 0;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    wave: Wave = 'square',
    volume = 0.2,
    delay = 0,
  ) {
    if (this.silent || !this.ctx || !this.effects) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain).connect(this.effects);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private hiss(
    duration: number,
    volume: number,
    filterFreq: number,
    delay = 0,
    type: BiquadFilterType = 'bandpass',
  ) {
    if (this.silent || !this.ctx || !this.effects || !this.noise) return;
    const t = this.ctx.currentTime + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    source.connect(filter).connect(gain).connect(this.effects);
    source.start(t);
    source.stop(t + duration + 0.02);
  }

  private arpeggio(notes: readonly number[], step: number, wave: Wave = 'square', volume = 0.12) {
    notes.forEach((note, i) => {
      this.tone(note, note, step * 1.6, wave, volume, i * step);
    });
  }

  /** The lift hill's ratchet: a dry wooden click with a metal tick on top. */
  private clack() {
    this.hiss(0.03, 0.22, 2400, 0, 'highpass');
    this.tone(180, 120, 0.04, 'square', 0.08);
  }

  play(events: readonly GameEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'liftClack':
          this.clack();
          break;
        case 'liftDone':
          this.hiss(0.5, 0.08, 900, 0, 'lowpass');
          break;
        case 'jump':
          this.tone(300, 720, 0.14, 'square', 0.12);
          break;
        case 'land':
          this.tone(e.hard ? 140 : 200, 60, e.hard ? 0.16 : 0.08, 'triangle', e.hard ? 0.22 : 0.12);
          if (e.hard) this.hiss(0.18, 0.12, 2600, 0, 'highpass');
          break;
        case 'coin': {
          const now = this.ctx?.currentTime ?? 0;
          if (now - this.lastCoin < 0.035) break;
          this.lastCoin = now;
          this.tone(988, 988, 0.05, 'square', 0.08);
          this.tone(1319, 1319, 0.12, 'square', 0.08, 0.05);
          break;
        }
        case 'letter': {
          const base = LETTER_NOTES[Math.min(LETTER_NOTES.length - 1, e.index)];
          this.arpeggio([base, base * 1.25, base * 1.5], 0.06, 'triangle', 0.16);
          if (e.index >= 4) this.arpeggio([base * 2, base * 2.5, base * 3], 0.07, 'square', 0.1);
          break;
        }
        case 'golden':
          this.arpeggio([784, 988, 1175, 1568, 1976], 0.06, 'triangle', 0.16);
          this.hiss(0.6, 0.05, 6000, 0, 'highpass');
          break;
        case 'coinBonus':
          this.arpeggio([523, 659, 784, 1047, 784, 1047], 0.07, 'square', 0.12);
          break;
        case 'hit':
          if (e.cause === 'flame') this.hiss(0.35, 0.25, 900, 0, 'lowpass');
          this.tone(320, 90, 0.25, 'sawtooth', 0.18);
          this.hiss(0.15, 0.18, 1200);
          break;
        case 'buddyLost':
          // Parachute pop and a falling whistle.
          this.hiss(0.08, 0.25, 1800);
          this.tone(1400, 500, 0.6, 'sine', 0.08, 0.05);
          break;
        case 'buddyBack':
          this.arpeggio([523, 784, 1047], 0.07, 'square', 0.14);
          break;
        case 'buddyBarrel':
        case 'barrelSmash':
          this.hiss(0.2, 0.24, 700, 0, 'lowpass');
          this.tone(220, 80, 0.15, 'triangle', 0.16);
          break;
        case 'shield':
          this.tone(400, 1600, 0.35, 'sine', 0.14);
          this.tone(600, 2400, 0.35, 'triangle', 0.06, 0.05);
          break;
        case 'shieldBreak':
          this.hiss(0.3, 0.2, 4000, 0, 'highpass');
          this.tone(1800, 300, 0.3, 'sine', 0.12);
          break;
        case 'swap':
          this.tone(500, 900, 0.07, 'square', 0.08);
          this.tone(900, 500, 0.07, 'square', 0.08, 0.07);
          break;
        case 'checkpoint':
          // Camera shutter, then a bright ding.
          this.hiss(0.05, 0.25, 3000, 0, 'highpass');
          this.hiss(0.05, 0.2, 2000, 0.07, 'highpass');
          this.tone(1568, 1568, 0.3, 'triangle', 0.12, 0.12);
          break;
        case 'gateOpen':
          this.arpeggio([392, 523, 659], 0.05, 'square', 0.1);
          break;
        case 'gateClose':
          this.arpeggio([659, 466, 330], 0.05, 'square', 0.1);
          this.tone(110, 70, 0.2, 'sawtooth', 0.12, 0.15);
          break;
        case 'gateSmash':
          this.hiss(0.3, 0.3, 600, 0, 'lowpass');
          this.tone(160, 50, 0.3, 'square', 0.16);
          break;
        case 'boost':
          this.tone(200, 1200, 0.35, 'sawtooth', 0.1);
          this.hiss(0.35, 0.1, 1500);
          break;
        case 'stomp':
          this.tone(
            e.target === 'bumper' ? 220 : 400,
            e.target === 'bumper' ? 880 : 200,
            0.15,
            'square',
            0.14,
          );
          break;
        case 'rivalStomp':
          this.tone(700, 1400, 0.1, 'square', 0.12);
          this.tone(1400, 1400, 0.08, 'triangle', 0.08, 0.1);
          break;
        case 'rankChange':
          this.tone(880, 1175, 0.08, 'triangle', 0.08);
          break;
        case 'chaseTime':
          if (e.delta > 0) this.arpeggio([659, 880, 1175], 0.05, 'triangle', 0.12);
          else this.arpeggio([466, 349, 233], 0.06, 'sawtooth', 0.1);
          break;
        case 'flameTelegraph':
          this.hiss(0.4, 0.06, 500, 0, 'lowpass');
          break;
        case 'flameErupt':
          this.hiss(0.6, 0.18, 400, 0, 'lowpass');
          this.tone(90, 60, 0.5, 'sawtooth', 0.08);
          break;
        case 'ceilingLatch':
          this.tone(1200, 800, 0.06, 'square', 0.1);
          this.hiss(0.1, 0.12, 4000, 0, 'highpass');
          break;
        case 'ceilingDrop':
        case 'dropThrough':
          this.tone(700, 250, 0.15, 'triangle', 0.1);
          break;
        case 'upperLand':
          this.tone(500, 300, 0.06, 'square', 0.08);
          break;
        case 'milestone':
          this.arpeggio([784, 988, 1175], 0.06, 'triangle', 0.12);
          break;
        case 'fail':
          this.arpeggio([392, 330, 262, 196], 0.11, 'square', 0.14);
          break;
        case 'respawn':
          this.tone(300, 600, 0.15, 'triangle', 0.1);
          break;
        case 'finish': {
          const cleared = e.result.kind === 'endless' || e.result.cleared;
          if (cleared) {
            this.arpeggio([523, 659, 784, 1047, 784, 1047, 1319], 0.09, 'square', 0.14);
            this.arpeggio([262, 330, 392, 523], 0.16, 'triangle', 0.12);
          } else this.arpeggio([392, 370, 349, 330], 0.14, 'triangle', 0.14);
          break;
        }
        default:
          break;
      }
    }
  }

  /** Call every frame: ticks the chase countdown each second once it runs low. */
  tick(state: GameState): void {
    const chase = state.chase;
    if (!chase || state.phase !== 'ride' || chase.timer > CHASE_TICK_FROM) {
      this.lastChaseTick = -1;
      return;
    }
    const second = Math.ceil(chase.timer);
    if (second !== this.lastChaseTick) {
      this.lastChaseTick = second;
      this.tone(second <= 2 ? 1760 : 1320, second <= 2 ? 1760 : 1320, 0.06, 'square', 0.08);
    }
  }
}
