import type { GameEvent, ShotKind } from '../engine/types';
import { createMusicPlayer } from './music';
import type { SongId } from './soundtrack';

type Wave = OscillatorType;

/**
 * Synthesized Web Audio effects for Metralhadores (a profile per gun, goo squelches, dash, bomb, alarms,
 * fanfares) plus the soundtrack, on separate music / effects gains under one master. No asset files.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private effects: GainNode | null = null;
  private effectsVolume = 1;
  private noise: AudioBuffer | null = null;
  private music = createMusicPlayer();
  private song: SongId | null = 'menu';
  private musicVolume = 0;
  /** Rapid-fire guns would machine-gun the mixer: one shot sound per gap. */
  private lastShot = 0;
  muted = false;

  setEffectsVolume(volume: number): void {
    this.effectsVolume = volume;
    if (this.ctx && this.effects) this.effects.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.035);
  }

  setMusic(song: SongId, volume: number): void {
    this.song = song;
    this.musicVolume = volume;
    if (this.ctx && this.master) this.music.play(this.ctx, this.master, song, volume);
  }

  /** Browsers only allow audio after a user gesture; call this from one. */
  unlock(): void {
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
    if (this.song) this.setMusic(this.song, this.musicVolume);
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

  private arpeggio(notes: number[], step: number, wave: Wave = 'square', volume = 0.12) {
    notes.forEach((note, i) => {
      this.tone(note, note, step * 1.6, wave, volume, i * step);
    });
  }

  private boom(size: number, delay = 0) {
    this.tone(120 * size, 30, 0.35 * size, 'sine', 0.3, delay);
    this.hiss(0.4 * size, 0.28, 500, delay, 'lowpass');
  }

  /** Wet cartoon goo pop. */
  private squelch(big: boolean) {
    this.tone(big ? 260 : 420, big ? 60 : 120, big ? 0.3 : 0.12, 'sine', big ? 0.22 : 0.12);
    this.hiss(big ? 0.25 : 0.1, big ? 0.18 : 0.1, big ? 700 : 1400, 0, 'lowpass');
  }

  /** Each friend's gun has its own voice (spec §5). */
  private gunshot(shot: ShotKind, crit: boolean) {
    switch (shot) {
      case 'tracer':
        this.tone(1100, 500, 0.06, 'square', 0.06);
        this.hiss(0.05, 0.06, 3000);
        break;
      case 'smg':
        this.tone(1500, 900, 0.035, 'square', 0.04);
        break;
      case 'pellet':
        this.hiss(0.14, 0.16, 1200, 0, 'lowpass');
        this.tone(200, 80, 0.12, 'square', 0.08);
        break;
      case 'soccer':
        this.tone(180, 320, 0.1, 'triangle', 0.14);
        break;
      case 'confetti':
        this.tone(320, 900, 0.08, 'square', 0.08);
        this.hiss(0.1, 0.08, 2500);
        break;
      case 'gumball':
        this.tone(600, 1100, 0.05, 'sine', 0.08);
        break;
      case 'minigun':
        this.tone(900, 400, 0.03, 'square', 0.04);
        break;
      case 'harpoon':
        this.tone(2400, 300, 0.18, 'sawtooth', 0.08);
        this.hiss(0.12, 0.1, 4000);
        break;
      case 'd20':
        this.hiss(0.25, 0.16, 800, 0, 'lowpass');
        this.tone(crit ? 400 : 220, 90, 0.25, 'sawtooth', 0.1);
        break;
      case 'flame':
        this.hiss(0.09, 0.05, 900, 0, 'lowpass');
        break;
      case 'card':
        this.tone(1800, 2600, 0.04, 'triangle', 0.05);
        break;
      case 'sonic':
        this.tone(700, 1600, 0.12, 'sine', 0.08);
        break;
    }
  }

  play(events: readonly GameEvent[]): void {
    if (this.silent || !this.ctx) return;
    let kills = 0;
    let hits = 0;
    let booms = 0;
    for (const e of events) {
      switch (e.type) {
        case 'shot': {
          const now = this.ctx.currentTime;
          const gap = e.shot === 'flame' || e.shot === 'smg' ? 0.07 : 0.03;
          if (now - this.lastShot >= gap) {
            this.lastShot = now;
            this.gunshot(e.shot, e.crit);
          }
          break;
        }
        case 'enemy_hit':
          if (hits++ < 2) this.tone(e.boss ? 240 : 380, 160, 0.05, 'square', 0.05);
          break;
        case 'shot_down':
          this.tone(1800, 900, 0.06, 'square', 0.06);
          break;
        case 'clink':
          this.tone(2600, 2200, 0.07, 'triangle', 0.08);
          break;
        case 'kill':
          if (kills++ < 3) this.squelch(e.elite || e.boss);
          break;
        case 'explosion':
          if (booms++ < 2) this.boom(e.chain ? 1.2 : 1);
          break;
        case 'telegraph':
          this.tone(880, 880, 0.06, 'square', 0.04);
          break;
        case 'tall_land':
          this.tone(110, 38, 0.3, 'sine', 0.22);
          this.hiss(0.18, 0.1, 500, 0, 'lowpass');
          break;
        case 'player_hurt':
          this.tone(600, 150, 0.28, 'square', 0.14);
          break;
        case 'dash':
          this.hiss(0.18, 0.12, 2400, 0, 'highpass');
          this.tone(300, 900, 0.12, 'triangle', 0.05);
          break;
        case 'bomb':
          this.boom(2);
          this.tone(1600, 200, 0.6, 'sawtooth', 0.08, 0.05);
          break;
        case 'pickup':
          if (e.kind === 'health') this.arpeggio([523, 659, 784, 1046], 0.05, 'triangle', 0.12);
          else if (e.kind === 'bomb') this.arpeggio([392, 523, 392, 659], 0.06, 'square', 0.1);
          else if (e.kind === 'tonic') this.arpeggio([262, 330, 392, 523, 659, 784], 0.07, 'triangle', 0.14);
          else this.arpeggio([784, 988, 1175, 1568, 1976], 0.04, 'square', 0.1);
          break;
        case 'crate_break':
          this.hiss(0.12, 0.16, 1600);
          this.tone(300, 150, 0.08, 'square', 0.08);
          break;
        case 'nat20':
          this.arpeggio([1046, 1319, 1568, 2093], 0.04, 'square', 0.12);
          break;
        case 'lock':
          this.arpeggio([880, 660, 880, 660], 0.12, 'square', 0.08);
          break;
        case 'go':
          this.arpeggio([523, 784, 1046], 0.06, 'square', 0.08);
          break;
        case 'boss_intro':
          this.arpeggio([440, 330, 440, 330, 440, 330], 0.14, 'sawtooth', 0.08);
          this.tone(110, 50, 0.9, 'sawtooth', 0.16, 0.2);
          break;
        case 'boss_phase':
          this.tone(140, 50, 0.7, 'sawtooth', 0.18);
          this.hiss(0.6, 0.18, 400, 0, 'lowpass');
          break;
        case 'boss_defeated':
          this.boom(2.2);
          this.squelch(true);
          break;
        case 'cage_break':
          this.squelch(true);
          break;
        case 'rescue':
        case 'stage_clear':
          this.arpeggio([523, 659, 784, 1046, 1319, 1568], 0.08, 'square', 0.14);
          break;
        case 'finale':
          this.boom(3);
          this.squelch(true);
          this.arpeggio([262, 330, 392, 523, 659, 784, 1046], 0.12, 'triangle', 0.1);
          break;
        case 'player_down':
          this.arpeggio([784, 659, 523, 392, 330, 262], 0.1, 'square', 0.12);
          break;
        case 'game_over':
          this.tone(300, 80, 0.8, 'triangle', 0.14);
          break;
        default:
          break;
      }
    }
  }

  dispose(): void {
    this.music.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
