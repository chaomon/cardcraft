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

// All 10 valid non-wrapping 5-card straight rank windows (0=A, 1..9=2..10, 10=J, 11=Q, 12=K)
const STRAIGHT_WINDOWS: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4],
  [1, 2, 3, 4, 5],
  [2, 3, 4, 5, 6],
  [3, 4, 5, 6, 7],
  [4, 5, 6, 7, 8],
  [5, 6, 7, 8, 9],
  [6, 7, 8, 9, 10],
  [7, 8, 9, 10, 11],
  [8, 9, 10, 11, 12],
  [0, 9, 10, 11, 12], // Ace-high (Royal / Broadway)
];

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

function canFormStraightWithWilds(fixedRanks: readonly number[], allDistinct: boolean): boolean {
  if (!allDistinct) return false;
  for (const win of STRAIGHT_WINDOWS) {
    let fits = true;
    for (const r of fixedRanks) {
      if (!win.includes(r)) {
        fits = false;
        break;
      }
    }
    if (fits) return true;
  }
  return false;
}

/**
 * Evaluates a 5-card hand against the active RuleSet, supporting Wild cards (`isWild: true`) in O(1).
 * Evaluation runs strictly highest-rank first so Flush Five, Royal Flush,
 * and Five of a Kind are never shadowed by lesser hands.
 */
export function evaluateFiveCardHand(
  cards: readonly PlayingCard[],
  ruleSet: RuleSet,
): HandEvaluation | null {
  if (cards.length !== 5) return null;

  let wilds = 0;
  const rankCounts = new Map<number, number>();
  const suitCounts = new Map<number, number>();

  for (let i = 0; i < 5; i++) {
    const c = cards[i];
    if (c.isWild) {
      wilds += 1;
      continue;
    }
    rankCounts.set(c.rank, (rankCounts.get(c.rank) ?? 0) + 1);
    suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1);
  }

  const countValues = Array.from(rankCounts.values()).sort((a, b) => b - a);
  const maxRankCount = countValues[0] ?? 0;
  const secondRankCount = countValues[1] ?? 0;
  const uniqueRanks = Array.from(rankCounts.keys()).sort((a, b) => a - b);
  const isFlush = suitCounts.size <= 1;

  if (wilds === 0) {
    const isFiveDistinct = uniqueRanks.length === 5;
    const isNormalStraight = isFiveDistinct && uniqueRanks[4] - uniqueRanks[0] === 4;
    const isAceHighStraight =
      isFiveDistinct &&
      uniqueRanks[0] === 0 &&
      uniqueRanks[1] === 9 &&
      uniqueRanks[2] === 10 &&
      uniqueRanks[3] === 11 &&
      uniqueRanks[4] === 12;
    const isStraight = isNormalStraight || isAceHighStraight;

    if (maxRankCount === 5 && isFlush) return buildEvaluation("FLUSH_FIVE", ruleSet);
    if (isAceHighStraight && isFlush) return buildEvaluation("ROYAL_FLUSH", ruleSet);
    if (maxRankCount === 5) return buildEvaluation("FIVE_OF_A_KIND", ruleSet);
    if (isStraight && isFlush) return buildEvaluation("STRAIGHT_FLUSH", ruleSet);
    if (maxRankCount === 4) return buildEvaluation("FOUR_OF_A_KIND", ruleSet);
    if (maxRankCount === 3 && secondRankCount === 2) return buildEvaluation("FULL_HOUSE", ruleSet);
    if (isFlush) return buildEvaluation("FLUSH", ruleSet);
    if (isStraight) return buildEvaluation("STRAIGHT", ruleSet);
    if (maxRankCount === 3) return buildEvaluation("THREE_OF_A_KIND", ruleSet);
    if (maxRankCount === 2 && secondRankCount === 2) return buildEvaluation("TWO_PAIR", ruleSet);
    return null;
  }

  // Exact O(1) Wild-card evaluation (1 to 5 wilds)
  const allDistinct = uniqueRanks.length === 5 - wilds;
  const canRoyal = isFlush && allDistinct && uniqueRanks.every((r) => r === 0 || r >= 9);
  const canStraight = canFormStraightWithWilds(uniqueRanks, allDistinct);

  if (rankCounts.size <= 1 && isFlush) return buildEvaluation("FLUSH_FIVE", ruleSet);
  if (canRoyal) return buildEvaluation("ROYAL_FLUSH", ruleSet);
  if (rankCounts.size <= 1) return buildEvaluation("FIVE_OF_A_KIND", ruleSet);
  if (isFlush && canStraight) return buildEvaluation("STRAIGHT_FLUSH", ruleSet);
  if (maxRankCount + wilds >= 4) return buildEvaluation("FOUR_OF_A_KIND", ruleSet);
  if (rankCounts.size <= 2) return buildEvaluation("FULL_HOUSE", ruleSet);
  if (isFlush) return buildEvaluation("FLUSH", ruleSet);
  if (canStraight) return buildEvaluation("STRAIGHT", ruleSet);
  if (maxRankCount + wilds >= 3) return buildEvaluation("THREE_OF_A_KIND", ruleSet);
  if (maxRankCount === 2 && secondRankCount === 2) return buildEvaluation("TWO_PAIR", ruleSet);
  return null;
}

/**
 * Applies active Roguelike perks, cascade wave multiplier, streak heat, and ×2 Bonus Star tile.
 */
export function computeLineScore(
  baseScore: number,
  waveMultiplier: number,
  handRank: HandRank,
  lineType: LineType,
  activePerks: readonly Perk[],
  streakMultiplier = 1,
  hasBonusTile = false,
): number {
  let flat = baseScore;
  let totalMult = waveMultiplier;

  for (const perk of activePerks) {
    if (perk.filterHand && perk.filterHand !== handRank) continue;
    if (perk.filterLineType && perk.filterLineType !== lineType) continue;
    if (perk.flatBonus) flat += perk.flatBonus;
    if (perk.multBonus) totalMult += perk.multBonus;
  }

  return Math.max(0, Math.round(flat * totalMult * streakMultiplier * (hasBonusTile ? 2 : 1)));
}

export function findAllMatchingLines(
  board: readonly PlayingCard[],
  ruleSet: RuleSet,
  waveMultiplier: number,
  activePerks: readonly Perk[] = [],
  streakMultiplier = 1,
  bonusTileIndex = -1,
): MatchedLine[] {
  const results: MatchedLine[] = [];

  for (const line of MATCHING_LINES) {
    const cards = line.cardIndices.map((idx) => board[idx]);
    const evaluation = evaluateFiveCardHand(cards, ruleSet);
    if (!evaluation) continue;

    const hasBonusTile = bonusTileIndex >= 0 && line.cardIndices.includes(bonusTileIndex);
    const finalScore = computeLineScore(
      evaluation.baseScore,
      waveMultiplier,
      evaluation.handRank,
      line.type,
      activePerks,
      streakMultiplier,
      hasBonusTile,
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
      multiplier: waveMultiplier,
      streakMultiplier,
      hasBonusTile,
    });
  }

  return results;
}
