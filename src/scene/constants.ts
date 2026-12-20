import { BOARD_COLS, BOARD_ROWS } from "../engine/rules";

// Chunky storybook die-cut playing card dimensions
export const CARD_W = 1.0;
export const CARD_H = 1.32;
export const CARD_D = 0.056;
export const CARD_CORNER_R = 0.095;

// Distinct horizontal scalloped admission-ticket modifier dimensions
export const MOD_W = 1.12;
export const MOD_H = 0.78;
export const MOD_D = 0.06;

export const BOARD_GAP_X = 0.16;
export const BOARD_GAP_Y = 0.16;

export const CELL_W = CARD_W + BOARD_GAP_X;
export const CELL_H = CARD_H + BOARD_GAP_Y;

export const BOARD_WIDTH = BOARD_COLS * CARD_W + (BOARD_COLS - 1) * BOARD_GAP_X;
export const BOARD_HEIGHT = BOARD_ROWS * CARD_H + (BOARD_ROWS - 1) * BOARD_GAP_Y;

// Board centered nicely in the ivory diorama stage
export const BOARD_CENTER_Y = 0.12;

// River cards sit cleanly on top of the folded buttercream paper ledge
export const RIVER_SCALE = 0.88;
export const RIVER_GAP_FROM_BOARD = 0.56;
export const RIVER_Y =
  BOARD_CENTER_Y + BOARD_HEIGHT / 2 + RIVER_GAP_FROM_BOARD + (CARD_H * RIVER_SCALE) / 2;

// Modifier tickets sit below the 5x5 grid with crisp breathing room
export const HAND_Y =
  BOARD_CENTER_Y - BOARD_HEIGHT / 2 - 0.98;
export const HAND_Z = 0.14;
export const HAND_SCALE = 0.96;

export interface SuitPalette {
  name: string;
  ink: string;
  accent: string;
  tint: string;
  border: string;
}

// Option 2: Gouache Construction-Paper 4-Color Suit Palette
export const SUIT_PALETTES: readonly SuitPalette[] = [
  // 0: Spades — Midnight Plum
  { name: "Spades", ink: "#3B2D4E", accent: "#564370", tint: "#EFEAF5", border: "#B7A9C9" },
  // 1: Hearts — Poppy Coral
  { name: "Hearts", ink: "#D64D4D", accent: "#EC716B", tint: "#FDECE9", border: "#EBA8A2" },
  // 2: Clubs — Clover Sage
  { name: "Clubs", ink: "#427D4E", accent: "#5FA06B", tint: "#EAF5EC", border: "#9EC8A6" },
  // 3: Diamonds — Cobalt Teal
  { name: "Diamonds", ink: "#26788A", accent: "#3F9EB2", tint: "#E8F4F7", border: "#92C6D2" },
];

// Confetti paper-scrap palette for Option 2 bursts
export const DIORAMA_CONFETTI_COLORS: readonly string[] = [
  "#E6AE4C",
  "#D64D4D",
  "#5FA06B",
  "#3F9EB2",
  "#8E69A1",
  "#FAF4E6",
  "#EAD4A8",
];

export function getBoardCellPos(index: number): { x: number; y: number } {
  const row = Math.floor(index / BOARD_COLS);
  const col = index % BOARD_COLS;
  const x = (col - (BOARD_COLS - 1) / 2) * CELL_W;
  const y = BOARD_CENTER_Y + ((BOARD_ROWS - 1) / 2 - row) * CELL_H;
  return { x, y };
}

export function getBoardRowY(row: number): number {
  return BOARD_CENTER_Y + ((BOARD_ROWS - 1) / 2 - row) * CELL_H;
}

export function getRiverCellPos(col: number): { x: number; y: number } {
  const x = (col - (BOARD_COLS - 1) / 2) * CELL_W;
  return { x, y: RIVER_Y };
}

export function getHandSlotPose(
  index: number,
  total: number,
  compactMode: boolean,
): { x: number; y: number; z: number; rotZ: number; scale: number } {
  const maxWidth = compactMode ? BOARD_WIDTH - 0.08 : BOARD_WIDTH + 0.85;
  const idealSpacing = compactMode ? 1.13 : 1.28;
  const spacing =
    total > 1 ? Math.min(idealSpacing, maxWidth / (total - 0.15)) : 0;
  const centerOffset = index - (total - 1) / 2;
  const x = centerOffset * spacing;
  const arch = -(centerOffset * centerOffset) * 0.018;
  const y = HAND_Y + arch + (compactMode ? -0.02 : 0);
  const z = HAND_Z + index * 0.008;
  const rotZ = -centerOffset * (compactMode ? 0.018 : 0.028);
  const scale = total >= 6 && compactMode ? 0.84 : compactMode ? 0.9 : HAND_SCALE;
  return { x, y, z, rotZ, scale };
}

export function deterministicRotation(id: string, maxRad = 0.032): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const norm = ((h >>> 0) % 1000) / 1000;
  return (norm * 2 - 1) * maxRad;
}
