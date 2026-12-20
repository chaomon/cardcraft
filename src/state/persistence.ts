import type { GameMode, GameState, HandRank, RunStats } from "../engine/types";
import { pickNextOrder } from "../engine/orders";
import { BOARD_SIZE, CENTER_TILE_INDEX, HAND_DEFINITIONS, RIVER_SIZE } from "../engine/rules";

export const V2_STATS_KEY = "cardcraft_v2_stats";
export const V2_ACTIVE_RUN_KEY = "cardcraft_v2_active_run";
const V1_STATE_KEY = "gameState";

export interface PersistedMeta {
  version: 2;
  normalHighScore: number;
  hardHighScore: number;
  dailyHighScores: Record<string, number>;
  stats: RunStats;
  muted: boolean; // legacy field retained for backward compatibility
  musicMuted: boolean;
  sfxMuted: boolean;
  musicVolume: number;
  sfxVolume: number;
}

const DEFAULT_STATS: RunStats = {
  longestCombo: 0,
  highestScoringTurn: 0,
  bestHandRank: null,
  bestHandName: null,
  bestHandScore: 0,
  totalCardsCleared: 0,
  totalHandsMatched: 0,
  totalGamesPlayed: 0,
  bestStreak: 0,
  totalOrdersCompleted: 0,
};

export function createDefaultMeta(): PersistedMeta {
  return {
    version: 2,
    normalHighScore: 0,
    hardHighScore: 0,
    dailyHighScores: {},
    stats: { ...DEFAULT_STATS },
    muted: false,
    musicMuted: false,
    sfxMuted: false,
    musicVolume: 0.45,
    sfxVolume: 0.85,
  };
}

function mapV1BestHandName(name: unknown): { rank: HandRank | null; name: string | null } {
  if (typeof name !== "string" || !name) return { rank: null, name: null };
  const match = HAND_DEFINITIONS.find(
    (def) => def.name.toLowerCase() === name.trim().toLowerCase(),
  );
  return match ? { rank: match.rank, name: match.name } : { rank: null, name };
}

function safeNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

/**
 * Safely migrates legacy v1 `localStorage.getItem("gameState")` into v2 meta stats.
 */
export function migrateV1Storage(storage: Storage = localStorage): PersistedMeta | null {
  try {
    const rawV1 = storage.getItem(V1_STATE_KEY);
    if (!rawV1) return null;
    const parsed = JSON.parse(rawV1) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== "object") return null;

    const oldStats =
      parsed.stats && typeof parsed.stats === "object"
        ? (parsed.stats as Record<string, unknown>)
        : {};
    const mappedBest = mapV1BestHandName(oldStats.best5CardMatch);

    const meta = createDefaultMeta();
    meta.normalHighScore = safeNumber(parsed.highScore);
    meta.hardHighScore = safeNumber(parsed.hardHighScore);
    meta.stats = {
      longestCombo: safeNumber(oldStats.longestCombo),
      highestScoringTurn: safeNumber(oldStats.highestScoringTurn),
      bestHandRank: mappedBest.rank,
      bestHandName: mappedBest.name,
      bestHandScore: safeNumber(oldStats.best5CardMatchScore),
      totalCardsCleared: safeNumber(oldStats.totalCardsUsed),
      totalHandsMatched: 0,
      totalGamesPlayed: safeNumber(oldStats.totalGamesPlayed),
      bestStreak: 0,
      totalOrdersCompleted: 0,
    };
    return meta;
  } catch {
    return null;
  }
}

export function loadPersistedMeta(storage: Storage = localStorage): PersistedMeta {
  try {
    const raw = storage.getItem(V2_STATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedMeta> | null;
      if (parsed && typeof parsed === "object") {
        const defaults = createDefaultMeta();
        const legacyMuted = Boolean(parsed.muted);
        const musicMuted =
          typeof parsed.musicMuted === "boolean" ? parsed.musicMuted : legacyMuted;
        const sfxMuted =
          typeof parsed.sfxMuted === "boolean" ? parsed.sfxMuted : legacyMuted;
        const musicVolume =
          typeof parsed.musicVolume === "number" && Number.isFinite(parsed.musicVolume)
            ? Math.max(0, Math.min(1, parsed.musicVolume))
            : defaults.musicVolume;
        const sfxVolume =
          typeof parsed.sfxVolume === "number" && Number.isFinite(parsed.sfxVolume)
            ? Math.max(0, Math.min(1, parsed.sfxVolume))
            : defaults.sfxVolume;
        return {
          version: 2,
          normalHighScore: safeNumber(parsed.normalHighScore),
          hardHighScore: safeNumber(parsed.hardHighScore),
          dailyHighScores:
            parsed.dailyHighScores && typeof parsed.dailyHighScores === "object"
              ? { ...parsed.dailyHighScores }
              : {},
          stats: {
            ...defaults.stats,
            ...(parsed.stats && typeof parsed.stats === "object" ? parsed.stats : {}),
          },
          muted: musicMuted && sfxMuted,
          musicMuted,
          sfxMuted,
          musicVolume,
          sfxVolume,
        };
      }
    }
    const migrated = migrateV1Storage(storage);
    if (migrated) {
      savePersistedMeta(migrated, storage);
      return migrated;
    }
  } catch {
    // Ignore storage access errors (private browsing, quota, etc.)
  }
  return createDefaultMeta();
}

export function savePersistedMeta(meta: PersistedMeta, storage: Storage = localStorage): void {
  try {
    storage.setItem(V2_STATS_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage access errors
  }
}

function isValidGameState(value: unknown): value is GameState {
  if (!value || typeof value !== "object") return false;
  const s = value as Partial<GameState>;
  return (
    s.version === 2 &&
    (s.mode === "normal" || s.mode === "hard" || s.mode === "daily") &&
    Array.isArray(s.board) &&
    s.board.length === BOARD_SIZE &&
    Array.isArray(s.river) &&
    s.river.length === RIVER_SIZE &&
    Array.isArray(s.hand) &&
    Array.isArray(s.deck) &&
    Array.isArray(s.modifierBag) &&
    typeof s.score === "number" &&
    typeof s.turn === "number" &&
    typeof s.rngState === "number" &&
    typeof s.isGameOver === "boolean"
  );
}

export function loadActiveRun(storage: Storage = localStorage): GameState | null {
  try {
    const raw = storage.getItem(V2_ACTIVE_RUN_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidGameState(parsed) || parsed.isGameOver) return null;
    // Gracefully backfill v2.3 fields on resumed v2.2 saves
    if (typeof parsed.streak !== "number") parsed.streak = 0;
    if (typeof parsed.bonusTileIndex !== "number") parsed.bonusTileIndex = CENTER_TILE_INDEX;
    if (typeof parsed.runMaxStreak !== "number") parsed.runMaxStreak = 0;
    if (typeof parsed.runOrdersCompleted !== "number") parsed.runOrdersCompleted = 0;
    if (!parsed.activeOrder) {
      const pick = pickNextOrder(parsed.rngState, parsed.nextIdSeq || 0);
      parsed.activeOrder = pick.order;
      parsed.rngState = pick.rngState;
      parsed.nextIdSeq = pick.idSeq;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveRun(state: GameState | null, storage: Storage = localStorage): void {
  try {
    if (!state || state.isGameOver) {
      storage.removeItem(V2_ACTIVE_RUN_KEY);
    } else {
      storage.setItem(V2_ACTIVE_RUN_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage access errors
  }
}

export function getBestScoreForMode(
  meta: PersistedMeta,
  mode: GameMode,
  seedLabel?: string,
): number {
  if (mode === "hard") return meta.hardHighScore;
  if (mode === "daily") {
    return seedLabel ? meta.dailyHighScores[seedLabel] ?? 0 : 0;
  }
  return meta.normalHighScore;
}

export function mergeRunIntoMeta(
  meta: PersistedMeta,
  state: GameState,
  deltaCardsCleared: number,
  deltaHandsMatched: number,
  incrementGamesPlayed = false,
  deltaOrders = 0,
): PersistedMeta {
  const nextDaily = { ...meta.dailyHighScores };
  let normalHighScore = meta.normalHighScore;
  let hardHighScore = meta.hardHighScore;

  if (state.mode === "hard") {
    hardHighScore = Math.max(hardHighScore, state.score);
  } else if (state.mode === "daily") {
    const prev = nextDaily[state.seedLabel] ?? 0;
    if (state.score > prev) {
      nextDaily[state.seedLabel] = state.score;
    }
  } else {
    normalHighScore = Math.max(normalHighScore, state.score);
  }

  let bestHandRank = meta.stats.bestHandRank;
  let bestHandName = meta.stats.bestHandName;
  let bestHandScore = meta.stats.bestHandScore;
  if (state.runBestHand && state.runBestHand.score > bestHandScore) {
    bestHandRank = state.runBestHand.handRank;
    bestHandName = state.runBestHand.handName;
    bestHandScore = state.runBestHand.score;
  }

  return {
    ...meta,
    normalHighScore,
    hardHighScore,
    dailyHighScores: nextDaily,
    stats: {
      longestCombo: Math.max(meta.stats.longestCombo, state.runLongestCombo),
      highestScoringTurn: Math.max(meta.stats.highestScoringTurn, state.runHighestTurn),
      bestHandRank,
      bestHandName,
      bestHandScore,
      totalCardsCleared: meta.stats.totalCardsCleared + deltaCardsCleared,
      totalHandsMatched: meta.stats.totalHandsMatched + deltaHandsMatched,
      totalGamesPlayed: meta.stats.totalGamesPlayed + (incrementGamesPlayed ? 1 : 0),
      bestStreak: Math.max(meta.stats.bestStreak || 0, state.runMaxStreak || 0),
      totalOrdersCompleted: (meta.stats.totalOrdersCompleted || 0) + deltaOrders,
    },
  };
}
