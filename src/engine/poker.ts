import { HAND_DEFINITION_MAP, MATCHING_LINES } from "./rules";
import type {
  HandEvaluation,
  HandRank,
  LineType,
  MatchedLine,
  Perk,
  PlayingCard,
  RuleSet,
} from "./types";

function buildEvaluation(rank: HandRank, ruleSet: RuleSet): HandEvaluation | null {
  if (!ruleSet.enabledHands.includes(rank)) {
    return null;
  }
  const def = HAND_DEFINITION_MAP[rank];
  return {
    handRank: rank,
    handName: def.name,
    baseScore: ruleSet.handScores[rank],
  };
}

/**
 * Evaluates a 5-card hand against the active RuleSet.
 * Evaluation runs strictly highest-rank first so Flush Five, Royal Flush,
 * and Five of a Kind are never shadowed by lesser hands.
 */
export function evaluateFiveCardHand(
  cards: readonly PlayingCard[],
  ruleSet: RuleSet,
): HandEvaluation | null {
  if (cards.length !== 5) return null;

  const rankCounts = new Map<number, number>();
  const suitCounts = new Map<number, number>();

  for (let i = 0; i < 5; i++) {
    const c = cards[i];
    rankCounts.set(c.rank, (rankCounts.get(c.rank) ?? 0) + 1);
    suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1);
  }

  const countValues = Array.from(rankCounts.values()).sort((a, b) => b - a);
  const maxRankCount = countValues[0] ?? 0;
  const secondRankCount = countValues[1] ?? 0;
  const isFlush = suitCounts.size === 1;

  const uniqueRanks = Array.from(rankCounts.keys()).sort((a, b) => a - b);
  const isFiveDistinct = uniqueRanks.length === 5;
  const isNormalStraight = isFiveDistinct && uniqueRanks[4] - uniqueRanks[0] === 4;
  // Ranks: 0=A, 9=10, 10=J, 11=Q, 12=K
  const isAceHighStraight =
    isFiveDistinct &&
    uniqueRanks[0] === 0 &&
    uniqueRanks[1] === 9 &&
    uniqueRanks[2] === 10 &&
    uniqueRanks[3] === 11 &&
    uniqueRanks[4] === 12;
  const isStraight = isNormalStraight || isAceHighStraight;

  if (maxRankCount === 5 && isFlush) {
    return buildEvaluation("FLUSH_FIVE", ruleSet);
  }
  if (isAceHighStraight && isFlush) {
    return buildEvaluation("ROYAL_FLUSH", ruleSet);
  }
  if (maxRankCount === 5) {
    return buildEvaluation("FIVE_OF_A_KIND", ruleSet);
  }
  if (isStraight && isFlush) {
    return buildEvaluation("STRAIGHT_FLUSH", ruleSet);
  }
  if (maxRankCount === 4) {
    return buildEvaluation("FOUR_OF_A_KIND", ruleSet);
  }
  if (maxRankCount === 3 && secondRankCount === 2) {
    return buildEvaluation("FULL_HOUSE", ruleSet);
  }
  if (isFlush) {
    return buildEvaluation("FLUSH", ruleSet);
  }
  if (isStraight) {
    return buildEvaluation("STRAIGHT", ruleSet);
  }
  if (maxRankCount === 3) {
    return buildEvaluation("THREE_OF_A_KIND", ruleSet);
  }
  if (maxRankCount === 2 && secondRankCount === 2) {
    return buildEvaluation("TWO_PAIR", ruleSet);
  }
  return null;
}

/**
 * Applies active Roguelike perks (if any) on top of base score and cascade multiplier.
 */
export function computeLineScore(
  baseScore: number,
  multiplier: number,
  handRank: HandRank,
  lineType: LineType,
  activePerks: readonly Perk[],
): number {
  let flat = baseScore;
  let totalMult = multiplier;

  for (const perk of activePerks) {
    if (perk.filterHand && perk.filterHand !== handRank) continue;
    if (perk.filterLineType && perk.filterLineType !== lineType) continue;
    if (perk.flatBonus) flat += perk.flatBonus;
    if (perk.multBonus) totalMult += perk.multBonus;
  }

  return Math.max(0, Math.round(flat * totalMult));
}

export function findAllMatchingLines(
  board: readonly PlayingCard[],
  ruleSet: RuleSet,
  multiplier: number,
  activePerks: readonly Perk[] = [],
): MatchedLine[] {
  const results: MatchedLine[] = [];

  for (const line of MATCHING_LINES) {
    const cards = line.cardIndices.map((idx) => board[idx]);
    const evaluation = evaluateFiveCardHand(cards, ruleSet);
    if (!evaluation) continue;

    const finalScore = computeLineScore(
      evaluation.baseScore,
      multiplier,
      evaluation.handRank,
      line.type,
      activePerks,
    );

    results.push({
      lineIndex: line.index,
      lineLabel: line.label,
      lineType: line.type,
      cardIndices: Array.from(line.cardIndices),
      handRank: evaluation.handRank,
      handName: evaluation.handName,
      cards,
      baseScore: evaluation.baseScore,
      finalScore,
      multiplier,
    });
  }

  return results;
}
