/**
 * Deterministic 32-bit FNV-1a hash returning a non-zero unsigned integer.
 */
export function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const unsigned = hash >>> 0;
  return unsigned === 0 ? 0x6d2b79f5 : unsigned;
}

/**
 * Generates the canonical daily seed key in UTC YYYY-MM-DD format.
 */
export function getDailySeedLabel(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `daily-${y}-${m}-${d}`;
}

/**
 * Single step of Mulberry32 PRNG. Pure: returns [valueUint32, nextState].
 */
export function nextUint32(rngState: number): [number, number] {
  const nextState = (rngState + 0x6d2b79f5) >>> 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = (t ^ (t >>> 14)) >>> 0;
  return [value, nextState];
}

/**
 * Deterministic integer in [0, maxExclusive).
 */
export function nextInt(rngState: number, maxExclusive: number): [number, number] {
  if (maxExclusive <= 0) {
    throw new RangeError(`maxExclusive must be positive, got ${maxExclusive}`);
  }
  const [val, nextState] = nextUint32(rngState);
  return [val % maxExclusive, nextState];
}

/**
 * Deterministic Fisher-Yates shuffle returning a new array and updated rngState.
 */
export function shuffle<T>(items: readonly T[], rngState: number): [T[], number] {
  const copy = items.slice();
  let state = rngState;
  for (let i = copy.length - 1; i > 0; i--) {
    let j: number;
    [j, state] = nextInt(state, i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return [copy, state];
}
