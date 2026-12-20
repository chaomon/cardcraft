import { describe, expect, it } from "vitest";
import { createGame } from "../../src/engine/gameEngine";
import { getDailySeedLabel, hashSeed, shuffle } from "../../src/engine/rng";

describe("seeded RNG and modifier bag", () => {
  it("produces deterministic non-zero hash seeds", () => {
    expect(hashSeed("daily-2026-12-20")).toBe(hashSeed("daily-2026-12-20"));
    expect(hashSeed("")).not.toBe(0);
    expect(hashSeed("alpha")).not.toBe(hashSeed("beta"));
  });

  it("formats UTC daily seed labels consistently", () => {
    const date = new Date(Date.UTC(2026, 11, 20, 15, 0, 0));
    expect(getDailySeedLabel(date)).toBe("daily-2026-12-20");
  });

  it("shuffles deterministically without mutating input", () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const seed = hashSeed("shuffle-test");
    const [a] = shuffle(input, seed);
    const [b] = shuffle(input, seed);
    expect(a).toEqual(b);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("creates identical boards and hands for the same seed", () => {
    const g1 = createGame("daily", "daily-2026-12-20");
    const g2 = createGame("daily", "daily-2026-12-20");
    expect(g1.board).toEqual(g2.board);
    expect(g1.river).toEqual(g2.river);
    expect(g1.hand).toEqual(g2.hand);
  });
});
