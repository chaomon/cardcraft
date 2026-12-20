import type {
  GameMode,
  HandRank,
  MatchingLine,
  ModifierCategory,
  ModifierKind,
  Rank,
  RuleSet,
  Suit,
} from "./types";

export const BOARD_COLS = 5;
export const BOARD_ROWS = 5;
export const BOARD_SIZE = BOARD_COLS * BOARD_ROWS;
export const CENTER_TILE_INDEX = 12;
export const RIVER_SIZE = BOARD_COLS;
export const MAX_HISTORY_ENTRIES = 12;
export const MAX_CASCADE_WAVES = 20;

export const SUIT_SYMBOLS: readonly string[] = ["♠", "♥", "♣", "♦"];
export const SUIT_NAMES: readonly string[] = ["Spades", "Hearts", "Clubs", "Diamonds"];
export const RANK_LABELS: readonly string[] = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
];

export const SUIT_COUNT = 4;
export const RANK_COUNT = 13;

export const MATCHING_LINES: readonly MatchingLine[] = [
  { index: 0, label: "R1", type: "row", cardIndices: [0, 1, 2, 3, 4] },
  { index: 1, label: "R2", type: "row", cardIndices: [5, 6, 7, 8, 9] },
  { index: 2, label: "R3", type: "row", cardIndices: [10, 11, 12, 13, 14] },
  { index: 3, label: "R4", type: "row", cardIndices: [15, 16, 17, 18, 19] },
  { index: 4, label: "R5", type: "row", cardIndices: [20, 21, 22, 23, 24] },
  { index: 5, label: "C1", type: "col", cardIndices: [0, 5, 10, 15, 20] },
  { index: 6, label: "C2", type: "col", cardIndices: [1, 6, 11, 16, 21] },
  { index: 7, label: "C3", type: "col", cardIndices: [2, 7, 12, 17, 22] },
  { index: 8, label: "C4", type: "col", cardIndices: [3, 8, 13, 18, 23] },
  { index: 9, label: "C5", type: "col", cardIndices: [4, 9, 14, 19, 24] },
  { index: 10, label: "D1", type: "diag", cardIndices: [0, 6, 12, 18, 24] },
  { index: 11, label: "D2", type: "diag", cardIndices: [4, 8, 12, 16, 20] },
];

export interface HandDefinition {
  rank: HandRank;
  name: string;
  score: number;
  modifierReward: number;
  gaugeCharge: number;
}

export const HAND_DEFINITIONS: readonly HandDefinition[] = [
  { rank: "FLUSH_FIVE", name: "Flush Five", score: 15000, modifierReward: 3, gaugeCharge: 100 },
  { rank: "ROYAL_FLUSH", name: "Royal Flush", score: 10000, modifierReward: 3, gaugeCharge: 100 },
  { rank: "FIVE_OF_A_KIND", name: "Five of a Kind", score: 8000, modifierReward: 3, gaugeCharge: 90 },
  { rank: "STRAIGHT_FLUSH", name: "Straight Flush", score: 6000, modifierReward: 3, gaugeCharge: 85 },
  { rank: "FOUR_OF_A_KIND", name: "Four of a Kind", score: 3000, modifierReward: 2, gaugeCharge: 65 },
  { rank: "FULL_HOUSE", name: "Full House", score: 1200, modifierReward: 2, gaugeCharge: 50 },
  { rank: "FLUSH", name: "Flush", score: 600, modifierReward: 2, gaugeCharge: 40 },
  { rank: "STRAIGHT", name: "Straight", score: 300, modifierReward: 2, gaugeCharge: 35 },
  { rank: "THREE_OF_A_KIND", name: "Three of a Kind", score: 150, modifierReward: 1, gaugeCharge: 25 },
  { rank: "TWO_PAIR", name: "Two Pair", score: 50, modifierReward: 1, gaugeCharge: 15 },
];

export const HAND_DEFINITION_MAP: Record<HandRank, HandDefinition> = HAND_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.rank] = def;
    return acc;
  },
  {} as Record<HandRank, HandDefinition>,
);

const ALL_HANDS: readonly HandRank[] = HAND_DEFINITIONS.map((h) => h.rank);
const HARD_HANDS: readonly HandRank[] = ALL_HANDS.filter((r) => r !== "TWO_PAIR");

const HAND_SCORES: Record<HandRank, number> = HAND_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.rank] = def.score;
    return acc;
  },
  {} as Record<HandRank, number>,
);

const HAND_MOD_REWARDS: Record<HandRank, number> = HAND_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.rank] = def.modifierReward;
    return acc;
  },
  {} as Record<HandRank, number>,
);

const HAND_GAUGE_CHARGES: Record<HandRank, number> = HAND_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.rank] = def.gaugeCharge;
    return acc;
  },
  {} as Record<HandRank, number>,
);

export const DEFAULT_MODIFIER_BAG: readonly ModifierKind[] = [
  "add_1",
  "add_1",
  "sub_1",
  "sub_1",
  "add_2",
  "sub_2",
  "add_3",
  "sub_3",
  "suit_cw",
  "suit_ccw",
  "swap",
  "swap",
];

export interface ModifierTemplate {
  kind: ModifierKind;
  label: string;
  title: string;
  category: ModifierCategory;
  amount?: number;
}

export const MODIFIER_TEMPLATES: Record<ModifierKind, ModifierTemplate> = {
  add_1: { kind: "add_1", label: "+1", title: "Add 1 to rank", category: "value_pos", amount: 1 },
  add_2: { kind: "add_2", label: "+2", title: "Add 2 to rank", category: "value_pos", amount: 2 },
  add_3: { kind: "add_3", label: "+3", title: "Add 3 to rank", category: "value_pos", amount: 3 },
  sub_1: { kind: "sub_1", label: "-1", title: "Subtract 1 from rank", category: "value_neg", amount: -1 },
  sub_2: { kind: "sub_2", label: "-2", title: "Subtract 2 from rank", category: "value_neg", amount: -2 },
  sub_3: { kind: "sub_3", label: "-3", title: "Subtract 3 from rank", category: "value_neg", amount: -3 },
  suit_cw: { kind: "suit_cw", label: "↻", title: "Next suit (♠→♥→♣→♦)", category: "suit", amount: 1 },
  suit_ccw: { kind: "suit_ccw", label: "↺", title: "Prev suit (♠→♦→♣→♥)", category: "suit", amount: -1 },
  swap: { kind: "swap", label: "⇄", title: "Swap 2 adjacent cards", category: "swap" },
  wild: { kind: "wild", label: "★", title: "Stamp Wild Card (any rank & suit)", category: "wild" },
  clone: { kind: "clone", label: "⧉", title: "Clone card onto adjacent neighbor", category: "clone" },
};

export function getStreakMultiplier(streak: number): number {
  return Math.min(3.0, 1 + Math.max(0, streak) * 0.5);
}

export function getRuleSet(mode: GameMode): RuleSet {
  const isHard = mode === "hard";
  return {
    mode,
    maxHandSize: isHard ? 5 : 6,
    initialHandSize: isHard ? 4 : 5,
    enabledHands: isHard ? HARD_HANDS : ALL_HANDS,
    handScores: HAND_SCORES,
    handModifierRewards: HAND_MOD_REWARDS,
    handGaugeCharges: HAND_GAUGE_CHARGES,
    redrawCost: 50,
    snipCost: 100,
    modifierBagTemplate: DEFAULT_MODIFIER_BAG,
  };
}

export function coordsToIndex(row: number, col: number): number {
  return row * BOARD_COLS + col;
}

export function indexToCoords(index: number): { row: number; col: number } {
  return {
    row: Math.floor(index / BOARD_COLS),
    col: index % BOARD_COLS,
  };
}

/**
 * Strictly orthogonal adjacency check (up / down / left / right).
 */
export function areAdjacent(indexA: number, indexB: number): boolean {
  if (
    indexA < 0 ||
    indexA >= BOARD_SIZE ||
    indexB < 0 ||
    indexB >= BOARD_SIZE ||
    indexA === indexB
  ) {
    return false;
  }
  const a = indexToCoords(indexA);
  const b = indexToCoords(indexB);
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function getAdjacentIndices(index: number): number[] {
  if (index < 0 || index >= BOARD_SIZE) return [];
  const { row, col } = indexToCoords(index);
  const neighbors: number[] = [];
  if (row > 0) neighbors.push(coordsToIndex(row - 1, col));
  if (row < BOARD_ROWS - 1) neighbors.push(coordsToIndex(row + 1, col));
  if (col > 0) neighbors.push(coordsToIndex(row, col - 1));
  if (col < BOARD_COLS - 1) neighbors.push(coordsToIndex(row, col + 1));
  return neighbors;
}

export function wrapRank(rank: number): Rank {
  return (((rank % RANK_COUNT) + RANK_COUNT) % RANK_COUNT) as Rank;
}

export function wrapSuit(suit: number): Suit {
  return (((suit % SUIT_COUNT) + SUIT_COUNT) % SUIT_COUNT) as Suit;
}

export function formatCardShort(card: { rank: Rank; suit: Suit; isWild?: boolean }): string {
  if (card.isWild) return "★ WILD";
  return `${RANK_LABELS[card.rank]}${SUIT_SYMBOLS[card.suit]}`;
}
