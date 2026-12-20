import { describe, expect, it } from "vitest";
import { evaluateFiveCardHand, findAllMatchingLines } from "../../src/engine/poker";
import { getRuleSet } from "../../src/engine/rules";
import type { PlayingCard, Rank, Suit } from "../../src/engine/types";

function card(rank: Rank, suit: Suit, id = `${rank}-${suit}`): PlayingCard {
  return { id, rank, suit };
}

describe("evaluateFiveCardHand", () => {
  const normal = getRuleSet("normal");
  const hard = getRuleSet("hard");

  it("scores Flush Five above Royal Flush and Five of a Kind", () => {
    const hand = [
      card(0, 1, "1"),
      card(0, 1, "2"),
      card(0, 1, "3"),
      card(0, 1, "4"),
      card(0, 1, "5"),
    ];
    expect(evaluateFiveCardHand(hand, normal)?.handRank).toBe("FLUSH_FIVE");
  });

  it("scores Royal Flush (10-J-Q-K-A suited)", () => {
    const hand = [
      card(9, 0),
      card(10, 0),
      card(11, 0),
      card(12, 0),
      card(0, 0),
    ];
    expect(evaluateFiveCardHand(hand, normal)?.handRank).toBe("ROYAL_FLUSH");
  });

  it("scores Five of a Kind (mixed suits)", () => {
    const hand = [
      card(7, 0),
      card(7, 1),
      card(7, 2),
      card(7, 3),
      card(7, 0, "dup"),
    ];
    expect(evaluateFiveCardHand(hand, normal)?.handRank).toBe("FIVE_OF_A_KIND");
  });

  it("scores Straight Flush including wheel A-2-3-4-5", () => {
    const hand = [
      card(0, 2),
      card(1, 2),
      card(2, 2),
      card(3, 2),
      card(4, 2),
    ];
    expect(evaluateFiveCardHand(hand, normal)?.handRank).toBe("STRAIGHT_FLUSH");
  });

  it("scores Four of a Kind", () => {
    const hand = [
      card(10, 0),
      card(10, 1),
      card(10, 2),
      card(10, 3),
      card(2, 0),
    ];
    expect(evaluateFiveCardHand(hand, normal)?.handRank).toBe("FOUR_OF_A_KIND");
  });

  it("scores Full House", () => {
    const hand = [
      card(5, 0),
      card(5, 1),
      card(5, 2),
      card(8, 2),
      card(8, 3),
    ];
    expect(evaluateFiveCardHand(hand, normal)?.handRank).toBe("FULL_HOUSE");
  });

  it("scores Flush", () => {
    const hand = [
      card(0, 3),
      card(3, 3),
      card(6, 3),
      card(9, 3),
      card(12, 3),
    ];
    expect(evaluateFiveCardHand(hand, normal)?.handRank).toBe("FLUSH");
  });

  it("scores Straight and rejects wrap-around straights like Q-K-A-2-3", () => {
    const valid = [
      card(4, 0),
      card(5, 1),
      card(6, 2),
      card(7, 3),
      card(8, 0),
    ];
    const invalidWrap = [
      card(11, 0),
      card(12, 1),
      card(0, 2),
      card(1, 3),
      card(2, 0),
    ];
    expect(evaluateFiveCardHand(valid, normal)?.handRank).toBe("STRAIGHT");
    expect(evaluateFiveCardHand(invalidWrap, normal)).toBeNull();
  });

  it("scores Three of a Kind in both Normal and Hard mode", () => {
    const trips = [
      card(3, 0),
      card(3, 1),
      card(3, 2),
      card(7, 3),
      card(11, 0),
    ];
    expect(evaluateFiveCardHand(trips, normal)?.handRank).toBe("THREE_OF_A_KIND");
    expect(evaluateFiveCardHand(trips, hard)?.handRank).toBe("THREE_OF_A_KIND");
  });

  it("scores Two Pair in Normal mode but disables it in Hard mode", () => {
    const twoPair = [
      card(2, 0),
      card(2, 1),
      card(9, 2),
      card(9, 3),
      card(12, 0),
    ];
    expect(evaluateFiveCardHand(twoPair, normal)?.handRank).toBe("TWO_PAIR");
    expect(evaluateFiveCardHand(twoPair, hard)).toBeNull();
  });

  it("applies Roguelike Perk hooks cleanly in findAllMatchingLines", () => {
    const board: PlayingCard[] = Array.from({ length: 25 }, (_, i) =>
      card(((i * 3) % 13) as Rank, (i % 4) as Suit, `b-${i}`),
    );
    // Force row 0 to be a flush of spades
    for (let c = 0; c < 5; c++) {
      board[c] = card((c * 2) as Rank, 0, `f-${c}`);
    }
    const matches = findAllMatchingLines(board, normal, 1, [
      { id: "p1", name: "Row Booster", filterHand: "FLUSH", filterLineType: "row", multBonus: 1 },
    ]);
    const row0 = matches.find((m) => m.lineIndex === 0);
    expect(row0).toBeDefined();
    expect(row0?.finalScore).toBe(1200); // 600 * (1 + 1)
  });
});
