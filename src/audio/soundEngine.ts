import type { HandRank } from "../engine/types";

const PENTATONIC_RATIOS = [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25, 2.5];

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

/**
 * Lightweight procedural Web Audio API foley engine.
 * Warm paper, wood, and marimba-like chimes — zero external audio assets.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;
  private noiseBuffer: AudioBuffer | null = null;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public unlock(): void {
    if (this.muted) return;
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {
        // Ignore autoplay restrictions before user gesture
      });
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playFilteredNoise(
    freq: number,
    q: number,
    duration: number,
    gainPeak: number,
    sweepTo?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq, now);
    if (sweepTo) {
      filter.frequency.exponentialRampToValueAtTime(sweepTo, now + duration);
    }
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playTone(
    freq: number,
    duration: number,
    gainPeak: number,
    type: OscillatorType = "triangle",
    delay = 0,
    slideTo?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  public playHover(): void {
    this.playFilteredNoise(2100, 3.2, 0.035, 0.025, 2500);
  }

  public playSelect(): void {
    this.playFilteredNoise(1400, 2.2, 0.06, 0.065, 2000);
    this.playTone(340, 0.07, 0.05, "sine", 0, 440);
  }

  public playCancel(): void {
    this.playTone(300, 0.08, 0.04, "sine", 0, 210);
  }

  public playFlip(): void {
    this.playFilteredNoise(1100, 1.5, 0.11, 0.11, 2800);
    this.playTone(220, 0.09, 0.06, "triangle", 0.01, 310);
  }

  public playSwap(): void {
    this.playFilteredNoise(900, 1.8, 0.12, 0.09, 1900);
    this.playFilteredNoise(1800, 1.8, 0.12, 0.08, 950);
    this.playTone(280, 0.1, 0.045, "sine", 0.04, 390);
  }

  public playGravityThud(cardCount: number): void {
    const clamped = Math.min(8, Math.max(1, cardCount));
    for (let i = 0; i < Math.min(4, clamped); i++) {
      this.playTone(135 + i * 16, 0.075, 0.055 / (1 + i * 0.25), "sine", i * 0.045, 78);
    }
    this.playFilteredNoise(650, 1.4, 0.08, 0.045, 420);
  }

  public playMatch(handRank: HandRank, comboWave: number): void {
    const tier = HAND_TIER[handRank] ?? 0;
    const baseFreq = 261.63 * Math.pow(1.06, Math.min(10, (comboWave - 1) * 2));
    const notesCount = Math.min(5, 2 + Math.floor(tier / 2));

    for (let i = 0; i < notesCount; i++) {
      const ratio = PENTATONIC_RATIOS[(i + Math.min(3, Math.floor(tier / 3))) % PENTATONIC_RATIOS.length];
      this.playTone(baseFreq * ratio, 0.34, 0.09, "triangle", i * 0.055);
      if (tier >= 4) {
        this.playTone(baseFreq * ratio * 2, 0.28, 0.025, "sine", i * 0.055 + 0.02);
      }
    }
    this.playFilteredNoise(1900, 2.0, 0.14, 0.05, 3400);
  }

  public playSnip(): void {
    this.playFilteredNoise(3200, 4.0, 0.09, 0.14, 900);
    this.playTone(580, 0.06, 0.07, "triangle", 0, 190);
  }

  public playRedraw(): void {
    for (let i = 0; i < 4; i++) {
      this.playFilteredNoise(1300 + i * 240, 2.0, 0.07, 0.06, 2600);
    }
    this.playTone(392, 0.15, 0.05, "sine", 0.08, 523.25);
  }

  public playGameOver(): void {
    this.playTone(330, 0.26, 0.075, "triangle", 0, 310);
    this.playTone(277, 0.26, 0.075, "triangle", 0.18, 260);
    this.playTone(220, 0.55, 0.085, "triangle", 0.36, 196);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.noiseBuffer = null;
  }
}
