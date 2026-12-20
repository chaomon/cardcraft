import { applyCardModification } from "./gameEngine";
import { findAllMatchingLines } from "./poker";
import { BOARD_SIZE, areAdjacent, getAdjacentIndices, getRuleSet } from "./rules";
import type { GameState, MovePreview } from "./types";

const EMPTY_PREVIEW: MovePreview = {
  valid: false,
  matchedLines: [],
  totalScore: 0,
  estimatedModifierGain: 0,
};

/**
 * Pure, side-effect-free preview of applying a modifier to one (or two, for swap) board slots.
 */
export function previewMove(
  state: GameState,
  modifierIndex: number,
  targetIndex: number,
  secondTargetIndex?: number,
): MovePreview {
  if (state.isGameOver) {
    return { ...EMPTY_PREVIEW, reason: "Game is over" };
  }
  if (modifierIndex < 0 || modifierIndex >= state.hand.length) {
    return { ...EMPTY_PREVIEW, reason: "Invalid modifier" };
  }
  if (targetIndex < 0 || targetIndex >= BOARD_SIZE) {
    return { ...EMPTY_PREVIEW, reason: "Invalid target card" };
  }

  const ruleSet = getRuleSet(state.mode);
  const modifier = state.hand[modifierIndex];

  if (modifier.category === "swap") {
    const validSwapTargets = getAdjacentIndices(targetIndex);
    if (secondTargetIndex === undefined) {
      return {
        valid: true,
        matchedLines: [],
        totalScore: 0,
        estimatedModifierGain: 0,
        validSwapTargets,
      };
    }
    if (!areAdjacent(targetIndex, secondTargetIndex)) {
      return {
        ...EMPTY_PREVIEW,
        reason: "Must swap adjacent cards",
        validSwapTargets,
      };
    }
    const simulatedBoard = state.board.slice();
    const tmp = simulatedBoard[targetIndex];
    simulatedBoard[targetIndex] = simulatedBoard[secondTargetIndex];
    simulatedBoard[secondTargetIndex] = tmp;

    const matchedLines = findAllMatchingLines(
      simulatedBoard,
      ruleSet,
      1,
      state.activePerks,
    );
    const totalScore = matchedLines.reduce((sum, l) => sum + l.finalScore, 0);
    const maxReward = matchedLines.reduce(
      (max, l) => Math.max(max, ruleSet.handModifierRewards[l.handRank]),
      0,
    );
    const rawGain = maxReward + (matchedLines.length >= 2 ? 1 : 0);
    const spaceAfterSpend = Math.max(0, ruleSet.maxHandSize - (state.hand.length - 1));

    return {
      valid: true,
      matchedLines,
      totalScore,
      estimatedModifierGain: Math.min(rawGain, spaceAfterSpend),
      validSwapTargets,
    };
  }

  const previewCard = applyCardModification(state.board[targetIndex], modifier);
  const simulatedBoard = state.board.slice();
  simulatedBoard[targetIndex] = previewCard;

  const matchedLines = findAllMatchingLines(
    simulatedBoard,
    ruleSet,
    1,
    state.activePerks,
  );
  const totalScore = matchedLines.reduce((sum, l) => sum + l.finalScore, 0);
  const maxReward = matchedLines.reduce(
    (max, l) => Math.max(max, ruleSet.handModifierRewards[l.handRank]),
    0,
  );
  const rawGain = maxReward + (matchedLines.length >= 2 ? 1 : 0);
  const spaceAfterSpend = Math.max(0, ruleSet.maxHandSize - (state.hand.length - 1));

  return {
    valid: true,
    previewCard,
    matchedLines,
    totalScore,
    estimatedModifierGain: Math.min(rawGain, spaceAfterSpend),
  };
}
