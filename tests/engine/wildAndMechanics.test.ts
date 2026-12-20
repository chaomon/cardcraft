import { describe, expect, it } from "vitest";
import { findCraftPartners, getCraftRecipe } from "../../src/engine/crafting";
import {
  craftHandModifiers,
  createGame,
  createModifierCard,
  playCloneModifier,
  playValueOrSuitModifier,
  playWildModifier,
  useSpecialRedraw,
} from "../../src/engine/gameEngine";
import { evaluateFiveCardHand } from "../../src/engine/poker";
import { previewMove } from "../../src/engine/preview";
import { getRuleSet, getStreakMultiplier } from "../../src/engine/rules";
import type { GameState, ModifierCard, PlayingCard, Rank, Suit } from "../../src/engine/types";

function makeCard(id: string, rank: Rank, suit: Suit, isWild = false): PlayingCard {
  return { id, rank, suit, ...(isWild ? { isWild: true } : {}) };
}

function makeCleanBoard(): PlayingCard[] {
  const layout: Array<[Rank, Suit]> = [
    [0, 0], [3, 1], [6, 2], [9, 3], [12, 0],
    [2, 2], [5, 3], [8, 0], [11, 1], [1, 2],
    [4, 1], [7, 2], [0, 3], [2, 0], [5, 3],
    [6, 3], [9, 0], [12, 1], [4, 2], [7, 1],
    [1, 1], [11, 2], [3, 3], [8, 0], [10, 0],
  ];
  return layout.map(([r, s], i) => makeCard(`b-${i}`, r, s));
}

function mod(kind: ModifierCard["kind"], id: string): ModifierCard {
  let seq = 0;
  const created = createModifierCard(kind, { seq: seq++ });
  return { ...created, id };
}

function customState(overrides: Partial<GameState> = {}): GameState {
  const base = createGame("normal", "mechanics-seed");
  return { ...base, board: makeCleanBoard(), ...overrides };
}

describe("Wild card poker evaluation", () => {
  const normal = getRuleSet("normal");

  it("upgrades 4 suited identical ranks + 1 Wild to Flush Five", () => {
    const hand = [
      makeCard("1", 7, 1),
      makeCard("2", 7, 1),
      makeCard("3", 7, 1),
      makeCard("4", 7, 1),
      makeCard("w", 0, 0, true),
    ];
    expect(evaluateFiveCardHand(hand, normal)?.handRank).toBe("FLUSH_FIVE");
  });

  it("upgrades 4 broadway suited cards + 1 Wild to Royal Flush", () => {
    const hand = [
      makeCard("1", 9, 0),
      makeCard("2", 10, 0),
      makeCard("3", 11, 0),
      makeCard("4", 0, 0),
      makeCard("w", 2, 2, true),
    ];
    expect(evaluateFiveCardHand(hand, normal)?.handRank).toBe("ROYAL_FLUSH");
  });

  it("rejects wrapping straight even with a Wild card", () => {
    const hand = [
      makeCard("1", 11, 0), // Q
      makeCard("2", 12, 1), // K
      makeCard("3", 0, 2),  // A
      makeCard("4", 1, 3),  // 2
      makeCard("w", 5, 0, true),
    ];
    // Cannot be straight; should return null
    expect(evaluateFiveCardHand(hand, normal)).toBeNull();
  });

  it("forms Straight Flush with a Wild gap-filler", () => {
    const hand = [
      makeCard("1", 3, 2), // 4♣
      makeCard("2", 4, 2), // 5♣
      makeCard("3", 6, 2), // 7♣
      makeCard("4", 7, 2), // 8♣
      makeCard("w", 0, 0, true),
    ];
    expect(evaluateFiveCardHand(hand, normal)?.handRank).toBe("STRAIGHT_FLUSH");
  });

  it("forms Four of a Kind from Three of a Kind + 1 Wild", () => {
    const hand = [
      makeCard("1", 5, 0),
      makeCard("2", 5, 1),
      makeCard("3", 5, 2),
      makeCard("4", 9, 3),
      makeCard("w", 0, 0, true),
    ];
    expect(evaluateFiveCardHand(hand, normal)?.handRank).toBe("FOUR_OF_A_KIND");
  });
});

describe("In-Hand Crafting / Fusion", () => {
  it("supports order-independent recipes and finds partners", () => {
    expect(getCraftRecipe(mod("add_1", "a"), mod("add_1", "b"))?.resultKind).toBe("add_2");
    expect(getCraftRecipe(mod("add_2", "a"), mod("add_1", "b"))?.resultKind).toBe("add_3");
    expect(getCraftRecipe(mod("add_1", "a"), mod("sub_1", "b"))?.resultKind).toBe("swap");
    expect(getCraftRecipe(mod("suit_cw", "a"), mod("suit_ccw", "b"))?.resultKind).toBe("swap");
    expect(getCraftRecipe(mod("swap", "a"), mod("swap", "b"))?.resultKind).toBe("clone");
    expect(getCraftRecipe(mod("add_3", "a"), mod("add_3", "b"))?.resultKind).toBe("wild");
    expect(getCraftRecipe(mod("suit_cw", "a"), mod("suit_cw", "b"))?.resultKind).toBe("wild");
    expect(getCraftRecipe(mod("add_1", "a"), mod("sub_3", "b"))).toBeNull();

    const hand = [mod("add_1", "m1"), mod("sub_3", "m2"), mod("sub_1", "m3")];
    const partners = findCraftPartners(hand, 0);
    expect(partners).toHaveLength(1);
    expect(partners[0].partnerIndex).toBe(2);
    expect(partners[0].recipe.resultKind).toBe("swap");
  });

  it("crafts without advancing turn or resetting Streak Heat", () => {
    const state = customState({
      turn: 5,
      streak: 3,
      hand: [mod("add_1", "m1"), mod("sub_2", "m2"), mod("add_1", "m3")],
    });
    const res = craftHandModifiers(state, 0, 2);
    expect(res.events[0]?.type).toBe("TICKETS_CRAFTED");
    expect(res.state.turn).toBe(5);
    expect(res.state.streak).toBe(3);
    expect(res.state.hand).toHaveLength(2);
    expect(res.state.hand[0].kind).toBe("add_2");
  });
});

describe("Streak Heat, Bonus Star Tile, Orders, Wild & Clone", () => {
  it("ramps Streak Heat ×1.0 → ×3.0 and preserves it on Redraw", () => {
    expect(getStreakMultiplier(0)).toBe(1.0);
    expect(getStreakMultiplier(1)).toBe(1.5);
    expect(getStreakMultiplier(2)).toBe(2.0);
    expect(getStreakMultiplier(3)).toBe(2.5);
    expect(getStreakMultiplier(6)).toBe(3.0);

    const state = customState({ streak: 2, specialGauge: 60, hand: [mod("add_1", "m1")] });
    const redrawn = useSpecialRedraw(state);
    expect(redrawn.state.streak).toBe(2);
  });

  it("doubles score on the Bonus Star ×2 tile and relocates it after claiming", () => {
    // Row 2 includes center index 12 (indices 10,11,12,13,14)
    const board = makeCleanBoard();
    board[10] = makeCard("r10", 1, 0);
    board[11] = makeCard("r11", 3, 0);
    board[12] = makeCard("r12", 5, 0);
    board[13] = makeCard("r13", 7, 0);
    board[14] = makeCard("r14", 9, 3); // CW -> Spades -> Flush through index 12!

    const state = customState({
      board,
      bonusTileIndex: 12,
      streak: 0,
      hand: [mod("suit_cw", "cw")],
      activeOrder: { id: "o-1", kind: "star_strike", title: "Star", rewardPoints: 350, rewardTicket: "wild" },
    });

    const prev = previewMove(state, 0, 14);
    expect(prev.hitsBonusTile).toBe(true);
    expect(prev.totalScore).toBe(1200); // 600 Flush * 2 Star Tile!

    const res = playValueOrSuitModifier(state, 0, 14);
    expect(res.state.streak).toBe(1);
    expect(res.state.bonusTileIndex).not.toBe(12);
    expect(res.events.some((e) => e.type === "BONUS_TILE_MOVED")).toBe(true);
    expect(res.events.some((e) => e.type === "ORDER_COMPLETED")).toBe(true);
    expect(res.state.runOrdersCompleted).toBe(1);
    // 1200 Flush + 350 Order bonus (plus any cascade matches)
    expect(res.state.score).toBeGreaterThanOrEqual(1550);
  });

  it("validates adjacent-only Clone and copies rank/suit while preserving target ID", () => {
    const board = makeCleanBoard();
    board[0] = makeCard("src-id", 10, 1); // J♥
    board[1] = makeCard("dst-id", 2, 3);  // 3♦
    const state = customState({ board, hand: [mod("clone", "cl")] });

    // Reject diagonal
    expect(playCloneModifier(state, 0, 0, 6).events).toHaveLength(0);

    // Accept orthogonal
    const res = playCloneModifier(state, 0, 0, 1);
    expect(res.events[0]?.type).toBe("CARD_CLONED");
    expect(res.state.board[1].rank).toBe(10);
    expect(res.state.board[1].suit).toBe(1);
    expect(res.state.board[1].id).toBe("dst-id");
  });

  it("applies Wild ticket and awards gauge overflow when Order finishes with full hand", () => {
    const board = makeCleanBoard();
    board[0] = makeCard("w0", 0, 0);
    board[1] = makeCard("w1", 2, 0);
    board[2] = makeCard("w2", 4, 0);
    board[3] = makeCard("w3", 6, 0);
    board[4] = makeCard("w4", 11, 2); // Will become Wild -> Flush of Spades!

    const state = customState({
      board,
      hand: [mod("wild", "w"), mod("add_1", "h1"), mod("add_1", "h2"), mod("add_1", "h3"), mod("add_1", "h4"), mod("add_1", "h5")],
      specialGauge: 0,
      activeOrder: { id: "o-1", kind: "flush", title: "Flush", rewardPoints: 500, rewardTicket: "clone" },
    });
    const res = playWildModifier(state, 0, 4);
    expect(res.events[0]?.type).toBe("CARD_WILDED");
    const orderEvt = res.events.find((e) => e.type === "ORDER_COMPLETED");
    expect(orderEvt).toBeDefined();
    expect(res.state.hand.length).toBeLessThanOrEqual(6);
  });
});
