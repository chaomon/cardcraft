import type { GameMode, HandRank } from "../engine/types";
import { MusicEngine } from "./musicEngine";
import { createStudioImpulseResponse } from "./reverb";

// F Major / D Minor pentatonic scale — every chime harmonizes with the background music!
const PENTATONIC_SCALE = [
  349.23, // F4
  392.0,  // G4
  440.0,  // A4
  523.25, // C5
  587.33, // D5
  698.46, // F5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66, // D6
  1396.91, // F6
];

const HAND_TIER: Record<HandRank, number> = {
  TWO_PAIR: 0,
  THREE_OF_A_KIND: 1,
  STRAIGHT: 2,
  FLUSH: 3,
  FULL_HOUSE: 4,
  FOUR_OF_A_KIND: 5,
  STRAIGHT_FLUSH: 6,
  FIVE_OF_A_KIND: 7,
  ROYAL_FLUSH: 8,
  FLUSH_FIVE: 9,
};

export interface AudioSettings {
  musicMuted: boolean;
  sfxMuted: boolean;
  musicVolume: number;
  sfxVolume: number;
}

/**
 * ASMR-grade procedural Web Audio API sound & relaxing music coordinator.
 * Shared studio room reverb ties tactile paper-craft foley and felt-piano music together.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicBusGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private music: MusicEngine | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private settings: AudioSettings;
  private currentMode: GameMode = "normal";

  constructor(initial: AudioSettings) {
    this.settings = { ...initial };
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public setGameMode(mode: GameMode): void {
    this.currentMode = mode;
    this.music?.setMode(mode);
  }

  public setMusicMuted(muted: boolean): void {
    this.settings.musicMuted = muted;
    this.music?.setEnabled(!muted);
    if (!muted) {
      this.ensureContext();
    }
  }

  public setSfxMuted(muted: boolean): void {
    this.settings.sfxMuted = muted;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(muted ? 0.0001 : this.settings.sfxVolume, this.ctx.currentTime, 0.04);
    }
  }

  public setMusicVolume(volume: number): void {
    const v = Math.max(0, Math.min(1, volume));
    this.settings.musicVolume = v;
    this.music?.setVolume(v);
  }

  public setSfxVolume(volume: number): void {
    const v = Math.max(0, Math.min(1, volume));
    this.settings.sfxVolume = v;
    if (this.sfxGain && this.ctx && !this.settings.sfxMuted) {
      this.sfxGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.04);
    }
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (!this.settings.musicMuted) {
      this.music?.setEnabled(true);
      this.music?.start();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const sfxGain = ctx.createGain();
      sfxGain.gain.value = this.settings.sfxMuted ? 0.0001 : this.settings.sfxVolume;
      sfxGain.connect(ctx.destination);
      this.sfxGain = sfxGain;

      const musicBus = ctx.createGain();
      musicBus.gain.value = 1;
      musicBus.connect(ctx.destination);
      this.musicBusGain = musicBus;

      const reverb = ctx.createConvolver();
      reverb.buffer = createStudioImpulseResponse(ctx, 1.9, 2.7);
      const reverbWet = ctx.createGain();
      reverbWet.gain.value = 0.28;
      reverb.connect(reverbWet);
      reverbWet.connect(ctx.destination);
      this.reverbNode = reverb;
      this.reverbWetGain = reverbWet;

      const music = new MusicEngine(ctx, musicBus, reverb);
      music.setMode(this.currentMode);
      music.setVolume(this.settings.musicVolume);
      music.setEnabled(!this.settings.musicMuted);
      this.music = music;
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {
        // Autoplay restriction before user interaction
      });
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private routeSfx(node: AudioNode, pan = 0, reverbSendAmount = 0): void {
    const ctx = this.ctx;
    const dest = this.sfxGain;
    if (!ctx || !dest) return;

    let out: AudioNode = node;
    if (typeof ctx.createStereoPanner === "function" && Math.abs(pan) > 0.01) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      out = panner;
    }

    out.connect(dest);
    if (reverbSendAmount > 0 && this.reverbNode && !this.settings.sfxMuted) {
      const send = ctx.createGain();
      send.gain.value = reverbSendAmount * this.settings.sfxVolume;
      out.connect(send);
      send.connect(this.reverbNode);
    }
  }

  private playNoise(opts: {
    freq: number;
    sweepTo?: number;
    q?: number;
    duration: number;
    gain: number;
    delay?: number;
    attack?: number;
    pan?: number;
    reverb?: number;
    type?: BiquadFilterType;
  }): void {
    if (this.settings.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = opts.type ?? "bandpass";
    filter.frequency.setValueAtTime(opts.freq, start);
    if (opts.sweepTo) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.sweepTo), start + opts.duration);
    }
    filter.Q.setValueAtTime(opts.q ?? 2.0, start);

    const gain = ctx.createGain();
    const atk = opts.attack ?? Math.min(0.014, opts.duration * 0.25);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(opts.gain, start + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);

    src.connect(filter);
    filter.connect(gain);
    this.routeSfx(gain, opts.pan ?? 0, opts.reverb ?? 0);
    src.start(start);
    src.stop(start + opts.duration + 0.03);
  }

  private playTone(opts: {
    freq: number;
    slideTo?: number;
    duration: number;
    gain: number;
    type?: OscillatorType;
    delay?: number;
    attack?: number;
    pan?: number;
    reverb?: number;
  }): void {
    if (this.settings.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(opts.freq, start);
    if (opts.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, opts.slideTo), start + opts.duration);
    }

    const gain = ctx.createGain();
    const atk = opts.attack ?? 0.008;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(opts.gain, start + atk);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);

    osc.connect(gain);
    this.routeSfx(gain, opts.pan ?? 0, opts.reverb ?? 0.14);
    osc.start(start);
    osc.stop(start + opts.duration + 0.04);
  }

  private jitter(base: number, spread = 0.05): number {
    return base * (1 + (Math.random() * 2 - 1) * spread);
  }

  public playHover(): void {
    this.playNoise({
      freq: this.jitter(1950, 0.08),
      sweepTo: 2900,
      q: 2.8,
      duration: 0.034,
      gain: 0.03,
      attack: 0.006,
      reverb: 0.06,
    });
  }

  public playDragSlide(): void {
    this.playNoise({
      freq: this.jitter(1250, 0.1),
      sweepTo: 1850,
      q: 1.9,
      duration: 0.048,
      gain: 0.025,
      attack: 0.01,
      reverb: 0.08,
    });
  }

  public playButtonClick(): void {
    this.playTone({ freq: this.jitter(420, 0.04), slideTo: 240, duration: 0.045, gain: 0.08, type: "triangle", reverb: 0.1 });
    this.playNoise({ freq: 2400, sweepTo: 1100, q: 3.0, duration: 0.025, gain: 0.05, attack: 0.003 });
  }

  public playSelect(): void {
    // Tactile thick-cardstock pickup flick + warm wood-marimba pop
    this.playNoise({
      freq: this.jitter(1450, 0.06),
      sweepTo: 2450,
      q: 2.1,
      duration: 0.055,
      gain: 0.075,
      attack: 0.005,
      reverb: 0.12,
    });
    this.playTone({
      freq: PENTATONIC_SCALE[3], // C5
      slideTo: PENTATONIC_SCALE[4], // D5
      duration: 0.09,
      gain: 0.075,
      type: "triangle",
      reverb: 0.22,
    });
  }

  public playCancel(): void {
    // Soft paper lay-down
    this.playNoise({ freq: 1100, sweepTo: 650, q: 1.8, duration: 0.06, gain: 0.045, reverb: 0.08 });
    this.playTone({ freq: 392.0, slideTo: 293.66, duration: 0.085, gain: 0.045, type: "sine", reverb: 0.18 });
  }

  public playFlip(): void {
    // Cardstock air whoosh + soft landing pat + sparkling pentatonic grace note
    this.playNoise({
      freq: this.jitter(950, 0.07),
      sweepTo: 2950,
      q: 1.35,
      duration: 0.115,
      gain: 0.11,
      attack: 0.012,
      reverb: 0.18,
    });
    this.playTone({
      freq: this.jitter(165, 0.05),
      slideTo: 88,
      duration: 0.07,
      gain: 0.08,
      delay: 0.065,
      type: "sine",
      reverb: 0.12,
    });
    const sparkle = PENTATONIC_SCALE[3 + Math.floor(Math.random() * 4)];
    this.playTone({
      freq: sparkle,
      duration: 0.28,
      gain: 0.048,
      delay: 0.055,
      type: "sine",
      reverb: 0.42,
    });
  }

  public playSwap(): void {
    // Stereo-panned twin silk-paper swishes + double wooden tap
    this.playNoise({
      freq: 920,
      sweepTo: 2100,
      q: 1.6,
      duration: 0.125,
      gain: 0.095,
      pan: -0.5,
      reverb: 0.2,
    });
    this.playNoise({
      freq: 1950,
      sweepTo: 920,
      q: 1.6,
      duration: 0.125,
      gain: 0.09,
      delay: 0.055,
      pan: 0.5,
      reverb: 0.2,
    });
    this.playTone({ freq: 440.0, duration: 0.1, gain: 0.055, delay: 0.09, pan: -0.25, reverb: 0.28 });
    this.playTone({ freq: 523.25, duration: 0.14, gain: 0.055, delay: 0.15, pan: 0.25, reverb: 0.32 });
  }

  public playGravityThud(cardCount: number): void {
    // Rhythmic cascading paper-on-felt pat-pat-pat riffle
    const pats = Math.min(6, Math.max(1, Math.ceil(cardCount / 1.4)));
    for (let i = 0; i < pats; i++) {
      const delay = i * 0.038 + Math.random() * 0.01;
      const pan = ((i % 3) - 1) * 0.35;
      const volScale = 1 / (1 + i * 0.18);
      this.playTone({
        freq: this.jitter(142 + i * 14, 0.06),
        slideTo: 76,
        duration: 0.068,
        gain: 0.072 * volScale,
        delay,
        type: "sine",
        pan,
        reverb: 0.1,
      });
      this.playNoise({
        freq: this.jitter(820 + i * 95, 0.07),
        sweepTo: 420,
        q: 1.8,
        duration: 0.04,
        gain: 0.048 * volScale,
        delay,
        attack: 0.004,
        pan,
      });
    }
  }

  public playMatch(handRank: HandRank, comboWave: number): void {
    // Lush F Major pentatonic kalimba + celesta shimmer ascending with combo wave & hand tier
    const tier = HAND_TIER[handRank] ?? 0;
    const baseIdx = Math.min(PENTATONIC_SCALE.length - 5, Math.min(3, Math.floor(tier / 2)) + Math.min(3, comboWave - 1));
    const notesCount = Math.min(5, 3 + Math.floor(tier / 3));

    // Warm root cushion for stronger hands
    if (tier >= 2) {
      this.playTone({
        freq: PENTATONIC_SCALE[Math.max(0, baseIdx - 2)] / 2,
        duration: 0.85,
        gain: 0.075,
        type: "sine",
        reverb: 0.45,
      });
    }

    for (let i = 0; i < notesCount; i++) {
      const noteFreq = PENTATONIC_SCALE[Math.min(PENTATONIC_SCALE.length - 1, baseIdx + i)];
      const delay = i * 0.058;
      const pan = (i - (notesCount - 1) / 2) * 0.3;
      this.playTone({
        freq: noteFreq,
        duration: 0.56 + tier * 0.04,
        gain: 0.095,
        delay,
        type: "sine",
        pan,
        reverb: 0.52,
      });
      // Delicate celesta harmonic overtone
      if (tier >= 3 || comboWave >= 2) {
        this.playTone({
          freq: noteFreq * 2,
          duration: 0.42,
          gain: 0.026,
          delay: delay + 0.018,
          type: "triangle",
          pan: -pan,
          reverb: 0.55,
        });
      }
    }

    // Soft confetti flutter air shimmer
    this.playNoise({
      freq: 2200,
      sweepTo: 3900,
      q: 1.5,
      duration: 0.18,
      gain: 0.045,
      attack: 0.02,
      reverb: 0.35,
    });
  }

  public playSnip(): void {
    // Stage 1: Crisp metallic scissors blade click-shing
    this.playNoise({ freq: 4400, sweepTo: 1800, q: 4.5, duration: 0.055, gain: 0.11, attack: 0.002 });
    this.playTone({ freq: 920, slideTo: 310, duration: 0.048, gain: 0.06, type: "triangle" });
    // Stage 2: Tactile cardstock tear 55ms later
    this.playNoise({
      freq: 2600,
      sweepTo: 860,
      q: 2.2,
      duration: 0.13,
      gain: 0.125,
      delay: 0.052,
      attack: 0.006,
      reverb: 0.18,
    });
  }

  public playRedraw(): void {
    // Satisfying 5-card stereo riffle shuffle sweep
    for (let i = 0; i < 5; i++) {
      const delay = i * 0.042;
      this.playNoise({
        freq: 1350 + i * 240,
        sweepTo: 2900,
        q: 2.0,
        duration: 0.058,
        gain: 0.075,
        delay,
        attack: 0.005,
        pan: -0.5 + i * 0.25,
        reverb: 0.16,
      });
    }
    this.playTone({ freq: PENTATONIC_SCALE[3], duration: 0.28, gain: 0.06, delay: 0.19, reverb: 0.4 });
    this.playTone({ freq: PENTATONIC_SCALE[5], duration: 0.38, gain: 0.065, delay: 0.25, reverb: 0.45 });
  }

  public playCraft(): void {
    // Tactile double paper fold + bright golden ascending 2-note chime
    this.playNoise({ freq: 1400, sweepTo: 2600, q: 2.4, duration: 0.065, gain: 0.085, attack: 0.004, pan: -0.25 });
    this.playNoise({ freq: 1900, sweepTo: 3200, q: 2.2, duration: 0.075, gain: 0.09, delay: 0.055, attack: 0.005, pan: 0.25 });
    this.playTone({ freq: PENTATONIC_SCALE[4], duration: 0.42, gain: 0.09, delay: 0.09, type: "sine", reverb: 0.48 });
    this.playTone({ freq: PENTATONIC_SCALE[7], duration: 0.56, gain: 0.095, delay: 0.16, type: "sine", reverb: 0.54 });
    this.playTone({ freq: PENTATONIC_SCALE[7] * 2, duration: 0.36, gain: 0.025, delay: 0.18, type: "triangle", reverb: 0.52 });
  }

  public playOrderComplete(): void {
    // Joyful warm Fmaj9 harp flourish through studio room reverb
    const chord = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < chord.length; i++) {
      this.playTone({
        freq: chord[i],
        duration: 0.65,
        gain: 0.075,
        delay: i * 0.065,
        type: "sine",
        pan: (i - 1.5) * 0.26,
        reverb: 0.55,
      });
    }
  }

  public playWildStamp(): void {
    // Crisp rubber-stamp thud + golden celesta sparkle
    this.playTone({ freq: 170, slideTo: 72, duration: 0.09, gain: 0.11, type: "sine", reverb: 0.14 });
    this.playNoise({ freq: 2100, sweepTo: 900, q: 2.4, duration: 0.05, gain: 0.08, attack: 0.003 });
    this.playTone({ freq: PENTATONIC_SCALE[8], duration: 0.48, gain: 0.07, delay: 0.05, type: "sine", reverb: 0.55 });
    this.playTone({ freq: PENTATONIC_SCALE[10], duration: 0.55, gain: 0.06, delay: 0.11, type: "triangle", reverb: 0.6 });
  }

  public playGameOver(): void {
    // Gentle, peaceful descending felt-piano cadence (A4 → G4 → F4 → C4)
    const notes = [440.0, 392.0, 349.23, 261.63];
    for (let i = 0; i < notes.length; i++) {
      this.playTone({
        freq: notes[i],
        duration: i === notes.length - 1 ? 1.15 : 0.42,
        gain: 0.075,
        delay: i * 0.24,
        type: "sine",
        pan: (i - 1.5) * 0.16,
        reverb: 0.58,
      });
    }
  }

  public dispose(): void {
    this.music?.dispose();
    this.music = null;
    this.reverbNode?.disconnect();
    this.reverbWetGain?.disconnect();
    this.sfxGain?.disconnect();
    this.musicBusGain?.disconnect();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.noiseBuffer = null;
  }
}
