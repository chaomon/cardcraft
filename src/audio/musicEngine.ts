import type { GameMode } from "../engine/types";

interface ChordVoicing {
  bass: number;
  pad: readonly number[];
  piano: readonly number[];
  melodyPool: readonly number[];
}

// Sunlit F Major 9 / Lydian progression — cozy, warm, calm (~68 BPM, 1 bar = 4 beats = 3.53s)
const NORMAL_PROGRESSION: readonly ChordVoicing[] = [
  { bass: 174.61, pad: [261.63, 329.63, 392.0], piano: [261.63, 329.63, 392.0, 440.0], melodyPool: [523.25, 659.25, 698.46, 783.99, 880.0] }, // Fmaj9
  { bass: 220.0, pad: [261.63, 329.63, 392.0], piano: [261.63, 329.63, 392.0, 523.25], melodyPool: [523.25, 587.33, 659.25, 783.99, 880.0] }, // Am7
  { bass: 233.08, pad: [293.66, 349.23, 440.0], piano: [293.66, 349.23, 440.0, 523.25], melodyPool: [587.33, 698.46, 783.99, 880.0, 1046.5] }, // Bbmaj9
  { bass: 196.0, pad: [293.66, 329.63, 440.0], piano: [261.63, 293.66, 329.63, 440.0], melodyPool: [523.25, 587.33, 659.25, 783.99] }, // C6/9 over G
  { bass: 146.83, pad: [220.0, 261.63, 329.63], piano: [220.0, 261.63, 329.63, 349.23], melodyPool: [523.25, 587.33, 659.25, 698.46, 880.0] }, // Dm9
  { bass: 196.0, pad: [233.08, 293.66, 349.23], piano: [233.08, 293.66, 349.23, 440.0], melodyPool: [587.33, 659.25, 698.46, 783.99] }, // Gm9
  { bass: 233.08, pad: [293.66, 349.23, 440.0], piano: [293.66, 349.23, 440.0, 523.25], melodyPool: [523.25, 587.33, 698.46, 880.0] }, // Bbmaj7
  { bass: 130.81, pad: [233.08, 293.66, 349.23], piano: [233.08, 293.66, 349.23, 392.0], melodyPool: [523.25, 587.33, 659.25, 783.99] }, // C9sus4
];

// Midnight Fairytale D Dorian / Minor 9 nocturne for Hard Mode (~64 BPM)
const HARD_PROGRESSION: readonly ChordVoicing[] = [
  { bass: 146.83, pad: [220.0, 261.63, 329.63], piano: [220.0, 261.63, 329.63, 349.23], melodyPool: [523.25, 587.33, 659.25, 698.46] }, // Dm9
  { bass: 233.08, pad: [293.66, 349.23, 440.0], piano: [293.66, 349.23, 440.0, 523.25], melodyPool: [523.25, 587.33, 698.46, 880.0] }, // Bbmaj7
  { bass: 196.0, pad: [233.08, 293.66, 349.23], piano: [233.08, 293.66, 349.23, 392.0], melodyPool: [523.25, 587.33, 659.25, 783.99] }, // Gm9
  { bass: 130.81, pad: [233.08, 293.66, 349.23], piano: [233.08, 293.66, 349.23, 440.0], melodyPool: [523.25, 659.25, 698.46, 783.99] }, // C13sus4
  { bass: 146.83, pad: [220.0, 261.63, 329.63], piano: [220.0, 261.63, 349.23, 392.0], melodyPool: [587.33, 659.25, 698.46, 880.0] }, // Dm11
  { bass: 174.61, pad: [220.0, 261.63, 329.63], piano: [220.0, 261.63, 329.63, 440.0], melodyPool: [523.25, 659.25, 698.46, 783.99] }, // Fmaj7
  { bass: 164.81, pad: [233.08, 293.66, 392.0], piano: [233.08, 293.66, 349.23, 392.0], melodyPool: [523.25, 587.33, 698.46, 783.99] }, // Em7b5
  { bass: 110.0, pad: [220.0, 293.66, 392.0], piano: [196.0, 261.63, 293.66, 329.63], melodyPool: [523.25, 587.33, 659.25, 783.99] }, // A7sus4
];

/**
 * Relaxing generative felt-piano, warm acoustic pad, and sparse kalimba music engine.
 * Synthesizes 100% procedurally via Web Audio lookahead scheduling with gentle rubato.
 */
export class MusicEngine {
  private readonly ctx: AudioContext;
  private readonly output: GainNode;
  private readonly reverbSend: AudioNode;
  private readonly filter: BiquadFilterNode;
  private readonly masterGain: GainNode;

  private mode: GameMode = "normal";
  private enabled = true;
  private volume = 0.45;
  private isPlaying = false;
  private isPageHidden = false;

  private schedulerTimer: number | null = null;
  private nextBarTime = 0;
  private barIndex = 0;
  private visibilityHandler: () => void;

  constructor(ctx: AudioContext, output: GainNode, reverbSend: AudioNode) {
    this.ctx = ctx;
    this.output = output;
    this.reverbSend = reverbSend;

    this.filter = ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 1650;
    this.filter.Q.value = 0.6;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;

    this.filter.connect(this.masterGain);
    this.masterGain.connect(this.output);
    this.masterGain.connect(this.reverbSend);

    this.visibilityHandler = () => {
      this.isPageHidden = typeof document !== "undefined" && document.hidden;
      this.syncGain(0.4);
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.visibilityHandler);
    }
  }

  public setMode(mode: GameMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    const now = this.ctx.currentTime;
    const targetCutoff = mode === "hard" ? 1150 : 1700;
    this.filter.frequency.cancelScheduledValues(now);
    this.filter.frequency.setTargetAtTime(targetCutoff, now, 0.45);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.syncGain(0.35);
    if (enabled && !this.isPlaying) {
      this.start();
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.syncGain(0.18);
  }

  public start(): void {
    if (this.isPlaying) {
      this.syncGain(0.8);
      return;
    }
    this.isPlaying = true;
    this.nextBarTime = this.ctx.currentTime + 0.12;
    this.syncGain(1.5);

    this.schedulerTimer = window.setInterval(() => {
      this.scheduleAhead();
    }, 220);
    this.scheduleAhead();
  }

  private syncGain(rampSeconds: number): void {
    const now = this.ctx.currentTime;
    const active = this.enabled && !this.isPageHidden && this.volume > 0.001;
    const target = active ? this.volume * 0.42 : 0.0001;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.linearRampToValueAtTime(target, now + rampSeconds);
  }

  private scheduleAhead(): void {
    if (!this.isPlaying || !this.enabled || this.isPageHidden) return;
    if (this.ctx.state !== "running") return;

    const barDur = this.mode === "hard" ? 4.0 : 3.65;
    while (this.nextBarTime < this.ctx.currentTime + 0.75) {
      this.scheduleBar(this.nextBarTime, barDur, this.barIndex);
      this.nextBarTime += barDur;
      this.barIndex += 1;
    }
  }

  private scheduleBar(start: number, barDur: number, barIdx: number): void {
    const prog = this.mode === "hard" ? HARD_PROGRESSION : NORMAL_PROGRESSION;
    const chord = prog[barIdx % prog.length];

    // 1. Airy sustained acoustic pad swelling peacefully underneath
    for (let i = 0; i < chord.pad.length; i++) {
      const freq = chord.pad[i];
      const pan = (i - 1) * 0.35;
      this.playPadNote(freq, start, barDur * 1.18, 0.032, pan);
    }

    // 2. Soft felt-piano bass root
    this.playFeltPianoNote(chord.bass, start + this.rubato(), barDur * 0.95, 0.085, -0.18);

    // 3. Gentle rolled felt-piano voicing
    const rollPattern = barIdx % 2 === 0 ? [0, 1, 2, 3] : [0, 2, 1, 3];
    for (let i = 0; i < rollPattern.length; i++) {
      const noteFreq = chord.piano[rollPattern[i] % chord.piano.length];
      const offset = 0.28 + i * (barDur * 0.145) + this.rubato();
      const vel = i === 0 ? 0.055 : 0.042 - i * 0.004;
      const pan = -0.3 + i * 0.22;
      this.playFeltPianoNote(noteFreq, start + offset, barDur * 0.65, vel, pan);
    }

    // 4. Sparse meditative kalimba/music-box melody (leaves plenty of calm breathing room)
    const shouldPlayPhrase = barIdx % 4 !== 3 || Math.random() < 0.4;
    if (shouldPlayPhrase) {
      const count = Math.random() < 0.35 ? 1 : Math.random() < 0.72 ? 2 : 3;
      const pool = chord.melodyPool;
      let lastSlot = -1;
      for (let m = 0; m < count; m++) {
        const slot = Math.min(pool.length - 1, Math.floor(Math.random() * pool.length));
        const freq = slot === lastSlot ? pool[(slot + 1) % pool.length] : pool[slot];
        lastSlot = slot;
        const beatFrac = count === 1 ? 0.55 : m === 0 ? 0.32 : m === 1 ? 0.62 : 0.84;
        const t = start + barDur * beatFrac + this.rubato();
        this.playKalimbaNote(freq, t, 1.45, 0.045, (Math.random() - 0.5) * 0.65);
      }
    }
  }

  private rubato(): number {
    return (Math.random() - 0.5) * 0.028;
  }

  private connectWithPan(node: AudioNode, panValue: number): void {
    if (typeof this.ctx.createStereoPanner === "function") {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, panValue));
      node.connect(panner);
      panner.connect(this.filter);
    } else {
      node.connect(this.filter);
    }
  }

  private playFeltPianoNote(
    freq: number,
    time: number,
    duration: number,
    gainPeak: number,
    pan: number,
  ): void {
    const osc1 = this.ctx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, time);

    // Subtle warm 2nd harmonic
    const osc2 = this.ctx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2, time);

    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.value = 0.16;

    const noteGain = this.ctx.createGain();
    noteGain.gain.setValueAtTime(0.0001, time);
    noteGain.gain.linearRampToValueAtTime(gainPeak, time + 0.022);
    noteGain.gain.exponentialRampToValueAtTime(gainPeak * 0.38, time + 0.28);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc1.connect(noteGain);
    osc2.connect(osc2Gain);
    osc2Gain.connect(noteGain);
    this.connectWithPan(noteGain, pan);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.05);
    osc2.stop(time + duration + 0.05);
  }

  private playPadNote(
    freq: number,
    time: number,
    duration: number,
    gainPeak: number,
    pan: number,
  ): void {
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, time);
    // Gentle organic chorus detune
    osc.detune.setValueAtTime((Math.random() - 0.5) * 6, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(gainPeak, time + duration * 0.36);
    gain.gain.linearRampToValueAtTime(gainPeak * 0.7, time + duration * 0.68);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    this.connectWithPan(gain, pan);

    osc.start(time);
    osc.stop(time + duration + 0.08);
  }

  private playKalimbaNote(
    freq: number,
    time: number,
    duration: number,
    gainPeak: number,
    pan: number,
  ): void {
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, time);

    const overtone = this.ctx.createOscillator();
    overtone.type = "sine";
    overtone.frequency.setValueAtTime(freq * 3, time);

    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(0.08, time);
    overGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(gainPeak, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    this.connectWithPan(gain, pan);

    osc.start(time);
    overtone.start(time);
    osc.stop(time + duration + 0.05);
    overtone.stop(time + 0.16);
  }

  public dispose(): void {
    this.isPlaying = false;
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
    }
    this.masterGain.disconnect();
    this.filter.disconnect();
  }
}
