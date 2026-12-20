/**
 * Generates a warm, wooden-studio stereo room impulse response for Web Audio ConvolverNode.
 * Shaped with exponential decay and subtle high-frequency damping so music and paper chimes
 * sit inside a cozy, natural acoustic space with zero external audio files.
 */
export function createStudioImpulseResponse(
  ctx: AudioContext,
  duration = 1.9,
  decay = 2.7,
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * duration));
  const buffer = ctx.createBuffer(2, length, sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const channelData = buffer.getChannelData(ch);
    let lpState = 0;
    let seed = (ch === 0 ? 0x1234abcd : 0x7654dcba) | 0;

    for (let i = 0; i < length; i++) {
      // Deterministic lightweight LCG noise
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      const white = (seed >>> 0) / 2147483648 - 1;

      const t = i / length;
      // Soft initial onset so the first 10ms never sounds metallic
      const onset = Math.min(1, i / (sampleRate * 0.012));
      const envelope = onset * Math.pow(1 - t, decay);

      // Gentle time-varying damping (brighter early reflections, warmer tail)
      const lpAlpha = 0.24 - 0.14 * t;
      lpState += lpAlpha * (white - lpState);

      channelData[i] = lpState * envelope * 0.72;
    }
  }

  return buffer;
}
