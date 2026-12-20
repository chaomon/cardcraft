export type Suit = 0 | 1 | 2 | 3; // 0: Spades, 1: Hearts, 2: Clubs, 3: Diamonds

export type Rank = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12; // 0: A, 1..9: 2..10, 10: J, 11: Q, 12: K

export interface PlayingCard {
  id: string;
  suit: Suit;
  rank: Rank;
  isWild?: boolean;
  tags?: string[];
}

export type ModifierKind =
  | "add_1"
  | "add_2"
  | "add_3"
  | "sub_1"
  | "sub_2"
  | "sub_3"
  | "suit_cw"
  | "suit_ccw"
  | "swap"
  | "wild"
  | "clone";

export type ModifierCategory = "value_pos" | "value_neg" | "suit" | "swap" | "wild" | "clone";

export interface ModifierCard {
  id: string;
  kind: ModifierKind;
  label: string;
  title: string;
  category: ModifierCategory;
  amount?: number;
}

export interface CraftRecipe {
  resultKind: ModifierKind;
  resultLabel: string;
  description: string;
}

export type OrderKind =
  | "diagonal"
  | "flush"
  | "straight"
  | "cross_match"
  | "star_strike"
  | "cascade"
  | "trips_plus";

export interface CraftOrder {
  id: string;
  kind: OrderKind;
  title: string;
  rewardPoints: number;
  rewardTicket: "wild" | "clone";
}

export type HandRank =
  | "TWO_PAIR"
  | "THREE_OF_A_KIND"
  | "STRAIGHT"
  | "FLUSH"
  | "FULL_HOUSE"
  | "FOUR_OF_A_KIND"
  | "STRAIGHT_FLUSH"
  | "FIVE_OF_A_KIND"
  | "ROYAL_FLUSH"
  | "FLUSH_FIVE";

export type GameMode = "normal" | "hard" | "daily";

export type LineType = "row" | "col" | "diag";

export interface MatchingLine {
  index: number;
  label: string;
  type: LineType;
  cardIndices: readonly [number, number, number, number, number];
}

export interface Perk {
  id: string;
  name: string;
  flatBonus?: number;
  multBonus?: number;
  filterHand?: HandRank;
  filterLineType?: LineType;
}

export interface RuleSet {
  mode: GameMode;
  maxHandSize: number;
  initialHandSize: number;
  enabledHands: readonly HandRank[];
  handScores: Record<HandRank, number>;
  handModifierRewards: Record<HandRank, number>;
  handGaugeCharges: Record<HandRank, number>;
  redrawCost: number;
  snipCost: number;
  modifierBagTemplate: readonly ModifierKind[];
  // Optional roguelike hooks
  anteTarget?: number;
  turnsPerRound?: number;
}

export interface HandEvaluation {
  handRank: HandRank;
  handName: string;
  baseScore: number;
}

export interface MatchedLine {
  lineIndex: number;
  lineLabel: string;
  lineType: LineType;
  cardIndices: number[];
  handRank: HandRank;
  handName: string;
  cards: PlayingCard[];
  baseScore: number;
  finalScore: number;
  multiplier: number;
  streakMultiplier?: number;
  hasBonusTile?: boolean;
}

export interface MatchHistoryEntry {
  id: string;
  turn: number;
  handRank: HandRank;
  handName: string;
  score: number;
  multiplier: number;
  cards: PlayingCard[];
}

export interface BestHandSummary {
  handRank: HandRank;
  handName: string;
  score: number;
}

export interface RunStats {
  longestCombo: number;
  highestScoringTurn: number;
  bestHandRank: HandRank | null;
  bestHandName: string | null;
  bestHandScore: number;
  totalCardsCleared: number;
  totalHandsMatched: number;
  totalGamesPlayed: number;
  bestStreak: number;
  totalOrdersCompleted: number;
}

export interface GameState {
  version: 2;
  mode: GameMode;
  seedLabel: string;
  rngState: number;
  nextIdSeq: number;
  deck: PlayingCard[];
  board: PlayingCard[];
  river: PlayingCard[];
  hand: ModifierCard[];
  modifierBag: ModifierKind[];
  score: number;
  turn: number;
  specialGauge: number;
  matchHistory: MatchHistoryEntry[];
  isGameOver: boolean;
  activePerks: Perk[];
  streak: number;
  bonusTileIndex: number;
  activeOrder: CraftOrder;
  runBestHand: BestHandSummary | null;
  runLongestCombo: number;
  runHighestTurn: number;
  runCardsCleared: number;
  runHandsMatched: number;
  runMaxStreak: number;
  runOrdersCompleted: number;
}

export interface GravityFall {
  card: PlayingCard;
  fromRow: number;
  toRow: number;
  col: number;
  source: "board" | "river" | "deck";
}

export interface RiverDeal {
  card: PlayingCard;
  col: number;
}

export type GameEvent =
  | {
      type: "CARD_MODIFIED";
      modifierId: string;
      modifierIndex: number;
      boardIndex: number;
      before: PlayingCard;
      after: PlayingCard;
    }
  | {
      type: "CARDS_SWAPPED";
      modifierId: string;
      modifierIndex: number;
      fromIndex: number;
      toIndex: number;
      cardA: PlayingCard;
      cardB: PlayingCard;
    }
  | {
      type: "CARD_WILDED";
      modifierId: string;
      modifierIndex: number;
      boardIndex: number;
      before: PlayingCard;
      after: PlayingCard;
    }
  | {
      type: "CARD_CLONED";
      modifierId: string;
      modifierIndex: number;
      sourceIndex: number;
      targetIndex: number;
      source: PlayingCard;
      after: PlayingCard;
    }
  | {
      type: "TICKETS_CRAFTED";
      firstIndex: number;
      secondIndex: number;
      consumedIds: [string, string];
      crafted: ModifierCard;
    }
  | {
      type: "CARD_SNIPPED";
      boardIndex: number;
      card: PlayingCard;
    }
  | {
      type: "HAND_REDRAWN";
      discardedIds: string[];
      drawn: ModifierCard[];
    }
  | {
      type: "MATCH_WAVE";
      wave: number;
      lines: MatchedLine[];
      clearedIndices: number[];
      waveScore: number;
      gaugeBefore: number;
      gaugeAfter: number;
      modifiersAwarded: ModifierCard[];
    }
  | {
      type: "ORDER_COMPLETED";
      order: CraftOrder;
      bonusPoints: number;
      rewardTicket: ModifierCard | null;
      gaugeBonus: number;
      nextOrder: CraftOrder;
    }
  | {
      type: "BONUS_TILE_MOVED";
      fromIndex: number;
      toIndex: number;
    }
  | {
      type: "GRAVITY_STEP";
      falls: GravityFall[];
      newRiver: RiverDeal[];
    }
  | {
      type: "TURN_ENDED";
      turn: number;
      turnScore: number;
    }
  | {
      type: "GAME_OVER";
      finalScore: number;
      reason: "no_actions";
    };

export interface ActionResult {
  state: GameState;
  events: GameEvent[];
}

export interface MovePreview {
  valid: boolean;
  reason?: string;
  previewCard?: PlayingCard;
  matchedLines: MatchedLine[];
  totalScore: number;
  estimatedModifierGain: number;
  validSwapTargets?: number[];
  streakMultiplier?: number;
  hitsBonusTile?: boolean;
}
