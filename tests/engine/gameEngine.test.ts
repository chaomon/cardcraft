import { describe, expect, it } from "vitest";
import {
  applyCardModification,
  createGame,
  playSwapModifier,
  playValueOrSuitModifier,
  useSpecialRedraw,
  useSpecialSnip,
} from "../../src/engine/gameEngine";
import { findAllMatchingLines } from "../../src/engine/poker";
import { previewMove } from "../../src/engine/preview";
import { BOARD_SIZE, RIVER_SIZE, areAdjacent, getRuleSet } from "../../src/engine/rules";
import type { GameState, ModifierCard, PlayingCard, Rank, Suit } from "../../src/engine/types";
import { loadPersistedMeta, V2_STATS_KEY } from "../../src/state/persistence";

function makeCard(id: string, rank: Rank, suit: Suit): PlayingCard {
  return { id, rank, suit };
}

function makeNonMatchingBoard(): PlayingCard[] {
  // Deterministic 5x5 board verified to have zero matches across all 12 lines (rows, cols, diagonals)
  const layout: Array<[Rank, Suit]> = [
    [0, 0], [3, 1], [6, 2], [9, 3], [12, 0],
    [2, 2], [5, 3], [8, 0], [11, 1], [1, 2],
    [4, 1], [7, 2], [0, 3], [2, 0], [5, 3],
    [6, 3], [9, 0], [12, 1], [4, 2], [7, 1],
    [1, 1], [11, 2], [3, 3], [8, 0], [10, 0],
  ];
  return layout.map(([r, s], i) => makeCard(`b-${i}`, r, s));
}

function makeMod(id: string, kind: ModifierCard["kind"]): ModifierCard {
  const map: Record<ModifierCard["kind"], Omit<ModifierCard, "id">> = {
    add_1: { kind: "add_1", label: "+1", title: "Add 1", category: "value_pos", amount: 1 },
    add_2: { kind: "add_2", label: "+2", title: "Add 2", category: "value_pos", amount: 2 },
    add_3: { kind: "add_3", label: "+3", title: "Add 3", category: "value_pos", amount: 3 },
    sub_1: { kind: "sub_1", label: "-1", title: "Sub 1", category: "value_neg", amount: -1 },
    sub_2: { kind: "sub_2", label: "-2", title: "Sub 2", category: "value_neg", amount: -2 },
    sub_3: { kind: "sub_3", label: "-3", title: "Sub 3", category: "value_neg", amount: -3 },
    suit_cw: { kind: "suit_cw", label: "↻", title: "CW", category: "suit", amount: 1 },
    suit_ccw: { kind: "suit_ccw", label: "↺", title: "CCW", category: "suit", amount: -1 },
    swap: { kind: "swap", label: "⇄", title: "Swap", category: "swap" },
    wild: { kind: "wild", label: "★", title: "Wild", category: "wild" },
    clone: { kind: "clone", label: "⧉", title: "Clone", category: "clone" },
  };
  return { id, ...map[kind] };
}

function createCustomState(overrides: Partial<GameState> = {}): GameState {
  const base = createGame("normal", "unit-seed");
  return {
    ...base,
    board: makeNonMatchingBoard(),
    ...overrides,
  };
}

describe("CardCraft game engine", () => {
  it("deals a match-free 5x5 board and a populated 5-card River", () => {
    for (const mode of ["normal", "hard", "daily"] as const) {
      const state = createGame(mode, `board-check-${mode}`);
      expect(state.board).toHaveLength(BOARD_SIZE);
      expect(state.river).toHaveLength(RIVER_SIZE);
      expect(findAllMatchingLines(state.board, getRuleSet(mode), 1)).toHaveLength(0);
    }
  });

  it("wraps rank and suit modifiers cleanly with modular arithmetic", () => {
    const kingSpades = makeCard("k", 12, 0);
    expect(applyCardModification(kingSpades, makeMod("m1", "add_1")).rank).toBe(0); // K -> A
    expect(applyCardModification(kingSpades, makeMod("m2", "add_2")).rank).toBe(1); // K -> 2
    const ace = makeCard("a", 0, 0);
    expect(applyCardModification(ace, makeMod("m3", "sub_1")).rank).toBe(12); // A -> K
    expect(applyCardModification(ace, makeMod("m4", "suit_ccw")).suit).toBe(3); // Spades -> Diamonds
    expect(applyCardModification(makeCard("d", 0, 3), makeMod("m5", "suit_cw")).suit).toBe(0); // D -> S
  });

  it("enforces strict orthogonal adjacent swaps and rejects diagonal/distant swaps", () => {
    expect(areAdjacent(0, 1)).toBe(true);
    expect(areAdjacent(0, 5)).toBe(true);
    expect(areAdjacent(0, 6)).toBe(false); // diagonal
    expect(areAdjacent(0, 24)).toBe(false); // opposite corners

    const state = createCustomState({ hand: [makeMod("sw", "swap")] });
    const invalidDiag = playSwapModifier(state, 0, 0, 6);
    expect(invalidDiag.events).toHaveLength(0);
    expect(invalidDiag.state).toBe(state);

    const invalidCorner = playSwapModifier(state, 0, 0, 24);
    expect(invalidCorner.events).toHaveLength(0);

    const validAdj = playSwapModifier(state, 0, 0, 1);
    expect(validAdj.events[0]?.type).toBe("CARDS_SWAPPED");
    expect(validAdj.state.board[0].id).toBe(state.board[1].id);
    expect(validAdj.state.board[1].id).toBe(state.board[0].id);
  });

  it("awards tier-scaled modifiers and cross-match bonus on matches", () => {
    // Prepare Row 0 one card away from a Flush of Spades (worth +2 mods)
    const board = makeNonMatchingBoard();
    board[0] = makeCard("f0", 0, 0);
    board[1] = makeCard("f1", 2, 0);
    board[2] = makeCard("f2", 5, 0);
    board[3] = makeCard("f3", 9, 0);
    board[4] = makeCard("f4", 11, 3); // Diamonds -> CW -> Spades

    const state = createCustomState({
      board,
      hand: [makeMod("m-cw", "suit_cw")],
    });
    const prev = previewMove(state, 0, 4);
    expect(prev.valid).toBe(true);
    expect(prev.matchedLines).toHaveLength(1);
    expect(prev.matchedLines[0].handRank).toBe("FLUSH");
    expect(prev.estimatedModifierGain).toBe(2);

    const result = playValueOrSuitModifier(state, 0, 4);
    const wave = result.events.find((e) => e.type === "MATCH_WAVE");
    expect(wave).toBeDefined();
    if (wave && wave.type === "MATCH_WAVE") {
      expect(wave.modifiersAwarded.length).toBe(2);
      expect(wave.gaugeAfter).toBeGreaterThanOrEqual(40);
    }
    expect(result.state.score).toBeGreaterThanOrEqual(600);
  });

  it("refills deck seamlessly when empty without stale-index bugs", () => {
    const state = createCustomState({
      deck: [],
      specialGauge: 100,
      hand: [makeMod("m1", "add_1")],
    });
    const res = useSpecialSnip(state, 12);
    expect(res.state.board).toHaveLength(25);
    expect(res.state.river).toHaveLength(5);
    expect(res.state.deck.length).toBeGreaterThan(45);
  });

  it("Snip (100%) does not award phantom modifiers and prevents premature Game Over", () => {
    const board = makeNonMatchingBoard();
    const state = createCustomState({
      board,
      hand: [],
      specialGauge: 100,
      isGameOver: false,
    });
    // Ensure Snip does NOT grant a modifier when no poker hand forms
    const res = useSpecialSnip(state, 0);
    expect(res.events[0]?.type).toBe("CARD_SNIPPED");
    expect(res.state.specialGauge).toBe(0);
    expect(res.state.hand.length).toBe(0);
    expect(res.state.isGameOver).toBe(true);
  });

  it("updates runHighestTurn when playing a scoring move and ends cleanly on empty non-matching turn", () => {
    const emptyTurnState = createCustomState({
      board: makeNonMatchingBoard(),
      hand: [makeMod("m1", "add_1")],
      specialGauge: 0,
      runHighestTurn: 0,
    });
    const ended = playValueOrSuitModifier(emptyTurnState, 0, 24);
    expect(ended.state.isGameOver).toBe(true);
    expect(ended.events.some((e) => e.type === "GAME_OVER")).toBe(true);

    const scoreState = createCustomState({
      board: (() => {
        const b = makeNonMatchingBoard();
        b[0] = makeCard("x0", 2, 0);
        b[1] = makeCard("x1", 2, 1);
        b[2] = makeCard("x2", 2, 2);
        b[3] = makeCard("x3", 8, 3);
        b[4] = makeCard("x4", 10, 0);
        return b;
      })(),
      hand: [makeMod("m-add", "add_1")],
    });
    const scored = playValueOrSuitModifier(scoreState, 0, 4);
    expect(scored.state.score).toBeGreaterThanOrEqual(150);
    expect(scored.state.runHighestTurn).toBeGreaterThanOrEqual(scored.state.score);
  });

  it("Redraw (50%) swaps entire hand without ending the turn or changing the board", () => {
    const state = createCustomState({
      hand: [makeMod("a", "add_1"), makeMod("b", "sub_2"), makeMod("c", "swap")],
      specialGauge: 60,
      turn: 4,
    });
    const res = useSpecialRedraw(state);
    expect(res.events[0]?.type).toBe("HAND_REDRAWN");
    expect(res.state.turn).toBe(4);
    expect(res.state.specialGauge).toBe(10);
    expect(res.state.hand).toHaveLength(3);
    expect(res.state.board).toEqual(state.board);
    expect(res.state.hand.map((m) => m.id)).not.toEqual(state.hand.map((m) => m.id));
  });

  it("prevents Game Over when hand is empty if Special Gauge is >= 100", () => {
    const board = makeNonMatchingBoard();
    // Apply a non-matching mod leaving hand empty, with gauge already 100
    const state = createCustomState({
      board,
      hand: [makeMod("last", "add_1")],
      specialGauge: 100,
    });
    const res = playValueOrSuitModifier(state, 0, 0);
    expect(res.state.hand).toHaveLength(0);
    expect(res.state.specialGauge).toBe(100);
    expect(res.state.isGameOver).toBe(false);
  });

  it("migrates legacy v1 localStorage stats safely into v2 meta", () => {
    const map = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
      removeItem: (k: string) => {
        map.delete(k);
      },
      clear: () => map.clear(),
      key: (i: number) => Array.from(map.keys())[i] ?? null,
      get length() {
        return map.size;
      },
    } as Storage;

    fakeStorage.setItem(
      "gameState",
      JSON.stringify({
        version: 1,
        highScore: 4250,
        hardHighScore: 1800,
        matchedCardIndexes: null,
        stats: {
          longestCombo: 4,
          highestScoringTurn: 2100,
          best5CardMatch: "Full House",
          best5CardMatchScore: 1000,
          totalCardsUsed: 95,
          totalGamesPlayed: 7,
        },
      }),
    );

    const meta = loadPersistedMeta(fakeStorage);
    expect(meta.normalHighScore).toBe(4250);
    expect(meta.hardHighScore).toBe(1800);
    expect(meta.stats.longestCombo).toBe(4);
    expect(meta.stats.bestHandRank).toBe("FULL_HOUSE");
    expect(meta.stats.totalCardsCleared).toBe(95);
    expect(meta.stats.totalGamesPlayed).toBe(7);
    expect(fakeStorage.getItem(V2_STATS_KEY)).not.toBeNull();
  });

  it("migrates legacy muted flag cleanly to independent music/sfx settings", () => {
    const map = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
      removeItem: (k: string) => {
        map.delete(k);
      },
      clear: () => map.clear(),
      key: (i: number) => Array.from(map.keys())[i] ?? null,
      get length() {
        return map.size;
      },
    } as Storage;

    fakeStorage.setItem(
      V2_STATS_KEY,
      JSON.stringify({
        version: 2,
        normalHighScore: 900,
        hardHighScore: 200,
        dailyHighScores: {},
        muted: true,
        stats: {},
      }),
    );

    const meta = loadPersistedMeta(fakeStorage);
    expect(meta.musicMuted).toBe(true);
    expect(meta.sfxMuted).toBe(true);
    expect(meta.musicVolume).toBe(0.45);
    expect(meta.sfxVolume).toBe(0.85);
  });
});
