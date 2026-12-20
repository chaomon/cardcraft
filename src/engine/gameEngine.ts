import { getCraftRecipe } from "./crafting";
import { doesWaveSatisfyOrder, pickNextOrder } from "./orders";
import { evaluateFiveCardHand, findAllMatchingLines } from "./poker";
import { hashSeed, nextInt, shuffle } from "./rng";
import {
  BOARD_COLS,
  BOARD_ROWS,
  BOARD_SIZE,
  CENTER_TILE_INDEX,
  MATCHING_LINES,
  MAX_CASCADE_WAVES,
  MAX_HISTORY_ENTRIES,
  MODIFIER_TEMPLATES,
  RANK_COUNT,
  RIVER_SIZE,
  SUIT_COUNT,
  areAdjacent,
  coordsToIndex,
  getRuleSet,
  getStreakMultiplier,
  wrapRank,
  wrapSuit,
} from "./rules";
import type {
  ActionResult,
  GameEvent,
  GameMode,
  GameState,
  GravityFall,
  MatchHistoryEntry,
  ModifierCard,
  ModifierKind,
  Perk,
  PlayingCard,
  Rank,
  RiverDeal,
  RuleSet,
  Suit,
} from "./types";

interface IdGen {
  seq: number;
}

function nextCardId(gen: IdGen, prefix: string): string {
  gen.seq += 1;
  return `${prefix}-${gen.seq}`;
}

function createShuffledDeck(rngState: number, gen: IdGen): [PlayingCard[], number] {
  const deck: PlayingCard[] = [];
  for (let s = 0; s < SUIT_COUNT; s++) {
    for (let r = 0; r < RANK_COUNT; r++) {
      deck.push({
        id: nextCardId(gen, "c"),
        suit: s as Suit,
        rank: r as Rank,
      });
    }
  }
  return shuffle(deck, rngState);
}

function drawPlayingCard(
  deck: PlayingCard[],
  rngState: number,
  gen: IdGen,
): [PlayingCard, PlayingCard[], number] {
  let workingDeck = deck.slice();
  let state = rngState;
  if (workingDeck.length === 0) {
    [workingDeck, state] = createShuffledDeck(state, gen);
  }
  const card = workingDeck.pop()!;
  return [card, workingDeck, state];
}

export function createModifierCard(kind: ModifierKind, gen: IdGen): ModifierCard {
  const template = MODIFIER_TEMPLATES[kind];
  return {
    id: nextCardId(gen, "m"),
    kind: template.kind,
    label: template.label,
    title: template.title,
    category: template.category,
    amount: template.amount,
  };
}

function drawModifier(
  bag: ModifierKind[],
  ruleSet: RuleSet,
  rngState: number,
  gen: IdGen,
): [ModifierCard, ModifierKind[], number] {
  let workingBag = bag.slice();
  let state = rngState;
  if (workingBag.length === 0) {
    [workingBag, state] = shuffle(ruleSet.modifierBagTemplate, state);
  }
  const kind = workingBag.pop()!;
  return [createModifierCard(kind, gen), workingBag, state];
}

function boardHasMatch(board: readonly PlayingCard[], ruleSet: RuleSet): boolean {
  for (const line of MATCHING_LINES) {
    const cards = line.cardIndices.map((idx) => board[idx]);
    if (evaluateFiveCardHand(cards, ruleSet) !== null) {
      return true;
    }
  }
  return false;
}

function scrubInitialMatches(board: PlayingCard[], ruleSet: RuleSet): void {
  for (let pass = 0; pass < 40; pass++) {
    let changed = false;
    for (const line of MATCHING_LINES) {
      const cards = line.cardIndices.map((idx) => board[idx]);
      if (evaluateFiveCardHand(cards, ruleSet) !== null) {
        const targetIdx = line.cardIndices[pass % line.cardIndices.length];
        const card = board[targetIdx];
        board[targetIdx] = {
          ...card,
          rank: wrapRank(card.rank + 1 + (pass % 3)),
          suit: wrapSuit(card.suit + 1),
        };
        changed = true;
      }
    }
    if (!changed) return;
  }
}

export function createGame(
  mode: GameMode,
  seedString?: string,
  activePerks: readonly Perk[] = [],
): GameState {
  const seedLabel =
    seedString ??
    (mode === "daily"
      ? `daily-${new Date().toISOString().slice(0, 10)}`
      : `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);

  const ruleSet = getRuleSet(mode);
  const gen: IdGen = { seq: 0 };
  let rngState = hashSeed(seedLabel);

  let deck: PlayingCard[] = [];
  let board: PlayingCard[] = [];

  for (let attempt = 0; attempt < 100; attempt++) {
    [deck, rngState] = createShuffledDeck(rngState, gen);
    board = [];
    for (let i = 0; i < BOARD_SIZE; i++) {
      board.push(deck.pop()!);
    }
    if (!boardHasMatch(board, ruleSet)) {
      break;
    }
  }

  if (boardHasMatch(board, ruleSet)) {
    scrubInitialMatches(board, ruleSet);
  }

  const river: PlayingCard[] = [];
  for (let col = 0; col < RIVER_SIZE; col++) {
    let card: PlayingCard;
    [card, deck, rngState] = drawPlayingCard(deck, rngState, gen);
    river.push(card);
  }

  let modifierBag: ModifierKind[] = [];
  const hand: ModifierCard[] = [];
  for (let i = 0; i < ruleSet.initialHandSize; i++) {
    let mod: ModifierCard;
    [mod, modifierBag, rngState] = drawModifier(modifierBag, ruleSet, rngState, gen);
    hand.push(mod);
  }

  const orderPick = pickNextOrder(rngState, gen.seq);
  rngState = orderPick.rngState;
  gen.seq = orderPick.idSeq;

  return {
    version: 2,
    mode,
    seedLabel,
    rngState,
    nextIdSeq: gen.seq,
    deck,
    board,
    river,
    hand,
    modifierBag,
    score: 0,
    turn: 1,
    specialGauge: 0,
    matchHistory: [],
    isGameOver: false,
    activePerks: activePerks.slice(),
    streak: 0,
    bonusTileIndex: CENTER_TILE_INDEX,
    activeOrder: orderPick.order,
    runBestHand: null,
    runLongestCombo: 0,
    runHighestTurn: 0,
    runCardsCleared: 0,
    runHandsMatched: 0,
    runMaxStreak: 0,
    runOrdersCompleted: 0,
  };
}

export function applyCardModification(
  card: PlayingCard,
  modifier: ModifierCard,
): PlayingCard {
  if (modifier.category === "value_pos" || modifier.category === "value_neg") {
    return {
      ...card,
      rank: wrapRank(card.rank + (modifier.amount ?? 0)),
    };
  }
  if (modifier.category === "suit") {
    return {
      ...card,
      suit: wrapSuit(card.suit + (modifier.amount ?? 0)),
    };
  }
  if (modifier.category === "wild") {
    return {
      ...card,
      isWild: true,
    };
  }
  return { ...card };
}

function applyGravityPass(
  boardInput: readonly (PlayingCard | null)[],
  riverInput: readonly PlayingCard[],
  deckInput: readonly PlayingCard[],
  rngStateInput: number,
  gen: IdGen,
): {
  board: PlayingCard[];
  river: PlayingCard[];
  deck: PlayingCard[];
  rngState: number;
  falls: GravityFall[];
  newRiver: RiverDeal[];
} {
  let deck = deckInput.slice();
  const river: (PlayingCard | null)[] = riverInput.slice();
  let rngState = rngStateInput;
  const falls: GravityFall[] = [];
  const newRiver: RiverDeal[] = [];

  const grid: (PlayingCard | null)[][] = Array.from({ length: BOARD_ROWS }, (_, r) =>
    Array.from({ length: BOARD_COLS }, (_, c) => boardInput[coordsToIndex(r, c)]),
  );

  for (let col = 0; col < BOARD_COLS; col++) {
    let writeRow = BOARD_ROWS - 1;

    for (let row = BOARD_ROWS - 1; row >= 0; row--) {
      const card = grid[row][col];
      if (card !== null) {
        if (row !== writeRow) {
          falls.push({
            card,
            fromRow: row,
            toRow: writeRow,
            col,
            source: "board",
          });
          grid[writeRow][col] = card;
          grid[row][col] = null;
        }
        writeRow -= 1;
      }
    }

    let skyOffset = 0;
    for (let row = writeRow; row >= 0; row--) {
      if (river[col] !== null) {
        const riverCard = river[col]!;
        river[col] = null;
        grid[row][col] = riverCard;
        falls.push({
          card: riverCard,
          fromRow: -1,
          toRow: row,
          col,
          source: "river",
        });
      } else {
        skyOffset += 1;
        let deckCard: PlayingCard;
        [deckCard, deck, rngState] = drawPlayingCard(deck, rngState, gen);
        grid[row][col] = deckCard;
        falls.push({
          card: deckCard,
          fromRow: -1 - skyOffset,
          toRow: row,
          col,
          source: "deck",
        });
      }
    }
  }

  const finalRiver: PlayingCard[] = [];
  for (let col = 0; col < BOARD_COLS; col++) {
    if (river[col] === null) {
      let drawn: PlayingCard;
      [drawn, deck, rngState] = drawPlayingCard(deck, rngState, gen);
      finalRiver.push(drawn);
      newRiver.push({ card: drawn, col });
    } else {
      finalRiver.push(river[col]!);
    }
  }

  const finalBoard: PlayingCard[] = new Array(BOARD_SIZE);
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      finalBoard[coordsToIndex(r, c)] = grid[r][c]!;
    }
  }

  return { board: finalBoard, river: finalRiver, deck, rngState, falls, newRiver };
}

function finalizeTurn(
  working: GameState,
  ruleSet: RuleSet,
  events: GameEvent[],
  gen: IdGen,
  turnScore: number,
  maxWave: number,
  bonusTileClaimed: boolean,
): ActionResult {
  const runHighestTurn = Math.max(working.runHighestTurn, turnScore);
  const runLongestCombo = Math.max(working.runLongestCombo, maxWave);

  // Hot-Hand Streak Heat: consecutive scoring turns build ×1.0 → ×3.0
  const nextStreak = maxWave > 0 ? working.streak + 1 : 0;
  const runMaxStreak = Math.max(working.runMaxStreak, nextStreak);

  // Relocate Bonus Star ×2 tile if claimed during this turn
  let bonusTileIndex = working.bonusTileIndex;
  let rngState = working.rngState;
  if (bonusTileClaimed) {
    let pick: number;
    [pick, rngState] = nextInt(rngState, BOARD_SIZE - 1);
    if (pick >= bonusTileIndex) pick += 1;
    events.push({ type: "BONUS_TILE_MOVED", fromIndex: bonusTileIndex, toIndex: pick });
    bonusTileIndex = pick;
  }

  const isGameOver =
    working.hand.length === 0 && working.specialGauge < ruleSet.snipCost;

  const finalState: GameState = {
    ...working,
    rngState,
    bonusTileIndex,
    streak: nextStreak,
    runMaxStreak,
    nextIdSeq: gen.seq,
    turn: isGameOver ? working.turn : working.turn + 1,
    isGameOver,
    runHighestTurn,
    runLongestCombo,
  };

  events.push({ type: "TURN_ENDED", turn: working.turn, turnScore });
  if (isGameOver) {
    events.push({
      type: "GAME_OVER",
      finalScore: finalState.score,
      reason: "no_actions",
    });
  }

  return { state: finalState, events };
}

function resolveCascades(
  initialState: GameState,
  ruleSet: RuleSet,
  events: GameEvent[],
  gen: IdGen,
): ActionResult {
  let working: GameState = {
    ...initialState,
    board: initialState.board.slice(),
    river: initialState.river.slice(),
    deck: initialState.deck.slice(),
    hand: initialState.hand.slice(),
    modifierBag: initialState.modifierBag.slice(),
    matchHistory: initialState.matchHistory.slice(),
  };

  const streakMult = getStreakMultiplier(working.streak);
  let turnScore = 0;
  let maxWave = 0;
  let bonusTileClaimed = false;

  for (let wave = 1; wave <= MAX_CASCADE_WAVES; wave++) {
    const matchedLines = findAllMatchingLines(
      working.board,
      ruleSet,
      wave,
      working.activePerks,
      streakMult,
      working.bonusTileIndex,
    );
    if (matchedLines.length === 0) break;

    maxWave = wave;
    const clearedSet = new Set<number>();
    let waveScore = 0;
    let maxHandReward = 0;
    let maxHandBaseScore = 0;
    let totalGaugeGain = 0;

    let runBestHand = working.runBestHand;
    const newEntries: MatchHistoryEntry[] = [];

    for (const line of matchedLines) {
      waveScore += line.finalScore;
      if (line.hasBonusTile) bonusTileClaimed = true;
      for (const idx of line.cardIndices) {
        clearedSet.add(idx);
      }

      const handReward = ruleSet.handModifierRewards[line.handRank];
      if (handReward > maxHandReward) {
        maxHandReward = handReward;
      }
      if (line.baseScore > maxHandBaseScore) {
        maxHandBaseScore = line.baseScore;
      }

      totalGaugeGain += ruleSet.handGaugeCharges[line.handRank];

      if (!runBestHand || line.baseScore > runBestHand.score) {
        runBestHand = {
          handRank: line.handRank,
          handName: line.handName,
          score: line.baseScore,
        };
      }

      newEntries.push({
        id: nextCardId(gen, "h"),
        turn: working.turn,
        handRank: line.handRank,
        handName: line.handName,
        score: line.finalScore,
        multiplier: wave,
        cards: line.cards.slice(),
      });
    }

    // Cross-match bonus: clearing 2+ lines in a single wave awards +1 extra modifier
    const rawModAward = maxHandReward + (matchedLines.length >= 2 ? 1 : 0);
    const spaceInHand = Math.max(0, ruleSet.maxHandSize - working.hand.length);
    const modsToDraw = Math.min(rawModAward, spaceInHand);

    const modifiersAwarded: ModifierCard[] = [];
    for (let i = 0; i < modsToDraw; i++) {
      // Full House+ upgrades the first reward ticket into a Golden Ticket (★ Wild or ⧉ Clone)!
      if (i === 0 && maxHandBaseScore >= 1200) {
        let pick: number;
        [pick, working.rngState] = nextInt(working.rngState, 2);
        const golden = createModifierCard(pick === 0 ? "wild" : "clone", gen);
        modifiersAwarded.push(golden);
        working.hand.push(golden);
      } else {
        let drawn: ModifierCard;
        [drawn, working.modifierBag, working.rngState] = drawModifier(
          working.modifierBag,
          ruleSet,
          working.rngState,
          gen,
        );
        modifiersAwarded.push(drawn);
        working.hand.push(drawn);
      }
    }

    const gaugeBefore = working.specialGauge;
    const gaugeAfter = Math.min(100, gaugeBefore + totalGaugeGain);
    const clearedIndices = Array.from(clearedSet).sort((a, b) => a - b);

    working.score += waveScore;
    turnScore += waveScore;
    working.specialGauge = gaugeAfter;
    working.runBestHand = runBestHand;
    working.runCardsCleared += clearedIndices.length;
    working.runHandsMatched += matchedLines.length;
    working.matchHistory = [...working.matchHistory, ...newEntries].slice(-MAX_HISTORY_ENTRIES);

    events.push({
      type: "MATCH_WAVE",
      wave,
      lines: matchedLines,
      clearedIndices,
      waveScore,
      gaugeBefore,
      gaugeAfter,
      modifiersAwarded,
    });

    // Check pinned Paper Order completion
    if (doesWaveSatisfyOrder(working.activeOrder, wave, matchedLines)) {
      const completedOrder = working.activeOrder;
      working.score += completedOrder.rewardPoints;
      turnScore += completedOrder.rewardPoints;
      working.runOrdersCompleted += 1;

      let rewardTicket: ModifierCard | null = null;
      let gaugeBonus = 0;
      if (working.hand.length < ruleSet.maxHandSize) {
        rewardTicket = createModifierCard(completedOrder.rewardTicket, gen);
        working.hand.push(rewardTicket);
      } else {
        gaugeBonus = 35;
        working.specialGauge = Math.min(100, working.specialGauge + gaugeBonus);
      }

      const nextPick = pickNextOrder(working.rngState, gen.seq, completedOrder.kind);
      working.rngState = nextPick.rngState;
      gen.seq = nextPick.idSeq;
      working.activeOrder = nextPick.order;

      events.push({
        type: "ORDER_COMPLETED",
        order: completedOrder,
        bonusPoints: completedOrder.rewardPoints,
        rewardTicket,
        gaugeBonus,
        nextOrder: nextPick.order,
      });
    }

    const boardWithNulls: (PlayingCard | null)[] = working.board.slice();
    for (const idx of clearedIndices) {
      boardWithNulls[idx] = null;
    }

    const grav = applyGravityPass(
      boardWithNulls,
      working.river,
      working.deck,
      working.rngState,
      gen,
    );
    working.board = grav.board;
    working.river = grav.river;
    working.deck = grav.deck;
    working.rngState = grav.rngState;

    events.push({
      type: "GRAVITY_STEP",
      falls: grav.falls,
      newRiver: grav.newRiver,
    });
  }

  return finalizeTurn(working, ruleSet, events, gen, turnScore, maxWave, bonusTileClaimed);
}

export function playValueOrSuitModifier(
  state: GameState,
  modifierIndex: number,
  boardIndex: number,
): ActionResult {
  if (state.isGameOver) return { state, events: [] };
  if (modifierIndex < 0 || modifierIndex >= state.hand.length) {
    return { state, events: [] };
  }
  if (boardIndex < 0 || boardIndex >= BOARD_SIZE) {
    return { state, events: [] };
  }

  const modifier = state.hand[modifierIndex];
  if (modifier.category === "swap" || modifier.category === "clone" || modifier.category === "wild") {
    return { state, events: [] };
  }

  const ruleSet = getRuleSet(state.mode);
  const gen: IdGen = { seq: state.nextIdSeq };
  const before = state.board[boardIndex];
  const after = applyCardModification(before, modifier);

  const nextBoard = state.board.slice();
  nextBoard[boardIndex] = after;

  const nextHand = state.hand.slice();
  nextHand.splice(modifierIndex, 1);

  const events: GameEvent[] = [
    {
      type: "CARD_MODIFIED",
      modifierId: modifier.id,
      modifierIndex,
      boardIndex,
      before,
      after,
    },
  ];

  const working: GameState = {
    ...state,
    board: nextBoard,
    hand: nextHand,
  };

  return resolveCascades(working, ruleSet, events, gen);
}

export function playWildModifier(
  state: GameState,
  modifierIndex: number,
  boardIndex: number,
): ActionResult {
  if (state.isGameOver) return { state, events: [] };
  if (modifierIndex < 0 || modifierIndex >= state.hand.length) {
    return { state, events: [] };
  }
  if (boardIndex < 0 || boardIndex >= BOARD_SIZE) {
    return { state, events: [] };
  }
  const modifier = state.hand[modifierIndex];
  if (modifier.category !== "wild") return { state, events: [] };

  const ruleSet = getRuleSet(state.mode);
  const gen: IdGen = { seq: state.nextIdSeq };
  const before = state.board[boardIndex];
  const after: PlayingCard = { ...before, isWild: true };

  const nextBoard = state.board.slice();
  nextBoard[boardIndex] = after;

  const nextHand = state.hand.slice();
  nextHand.splice(modifierIndex, 1);

  const events: GameEvent[] = [
    {
      type: "CARD_WILDED",
      modifierId: modifier.id,
      modifierIndex,
      boardIndex,
      before,
      after,
    },
  ];

  return resolveCascades({ ...state, board: nextBoard, hand: nextHand }, ruleSet, events, gen);
}

export function playCloneModifier(
  state: GameState,
  modifierIndex: number,
  sourceBoardIndex: number,
  targetBoardIndex: number,
): ActionResult {
  if (state.isGameOver) return { state, events: [] };
  if (modifierIndex < 0 || modifierIndex >= state.hand.length) {
    return { state, events: [] };
  }
  const modifier = state.hand[modifierIndex];
  if (modifier.category !== "clone") return { state, events: [] };
  if (!areAdjacent(sourceBoardIndex, targetBoardIndex)) return { state, events: [] };

  const ruleSet = getRuleSet(state.mode);
  const gen: IdGen = { seq: state.nextIdSeq };
  const source = state.board[sourceBoardIndex];
  const existingTarget = state.board[targetBoardIndex];
  const after: PlayingCard = {
    id: existingTarget.id,
    rank: source.rank,
    suit: source.suit,
    ...(source.isWild ? { isWild: true } : {}),
  };

  const nextBoard = state.board.slice();
  nextBoard[targetBoardIndex] = after;

  const nextHand = state.hand.slice();
  nextHand.splice(modifierIndex, 1);

  const events: GameEvent[] = [
    {
      type: "CARD_CLONED",
      modifierId: modifier.id,
      modifierIndex,
      sourceIndex: sourceBoardIndex,
      targetIndex: targetBoardIndex,
      source,
      after,
    },
  ];

  return resolveCascades({ ...state, board: nextBoard, hand: nextHand }, ruleSet, events, gen);
}

export function playSwapModifier(
  state: GameState,
  modifierIndex: number,
  firstBoardIndex: number,
  secondBoardIndex: number,
): ActionResult {
  if (state.isGameOver) return { state, events: [] };
  if (modifierIndex < 0 || modifierIndex >= state.hand.length) {
    return { state, events: [] };
  }
  const modifier = state.hand[modifierIndex];
  if (modifier.category !== "swap") {
    return { state, events: [] };
  }
  if (!areAdjacent(firstBoardIndex, secondBoardIndex)) {
    return { state, events: [] };
  }

  const ruleSet = getRuleSet(state.mode);
  const gen: IdGen = { seq: state.nextIdSeq };
  const nextBoard = state.board.slice();
  const cardA = nextBoard[firstBoardIndex];
  const cardB = nextBoard[secondBoardIndex];
  nextBoard[firstBoardIndex] = cardB;
  nextBoard[secondBoardIndex] = cardA;

  const nextHand = state.hand.slice();
  nextHand.splice(modifierIndex, 1);

  const events: GameEvent[] = [
    {
      type: "CARDS_SWAPPED",
      modifierId: modifier.id,
      modifierIndex,
      fromIndex: firstBoardIndex,
      toIndex: secondBoardIndex,
      cardA,
      cardB,
    },
  ];

  return resolveCascades({ ...state, board: nextBoard, hand: nextHand }, ruleSet, events, gen);
}

/**
 * In-Hand Ticket Crafting / Fusion: fuses two compatible modifier tickets into one upgraded ticket.
 * Does NOT advance the turn and does NOT break Streak Heat.
 */
export function craftHandModifiers(
  state: GameState,
  firstIndex: number,
  secondIndex: number,
): ActionResult {
  if (state.isGameOver) return { state, events: [] };
  if (
    firstIndex === secondIndex ||
    firstIndex < 0 ||
    firstIndex >= state.hand.length ||
    secondIndex < 0 ||
    secondIndex >= state.hand.length
  ) {
    return { state, events: [] };
  }

  const modA = state.hand[firstIndex];
  const modB = state.hand[secondIndex];
  const recipe = getCraftRecipe(modA, modB);
  if (!recipe) return { state, events: [] };

  const gen: IdGen = { seq: state.nextIdSeq };
  const crafted = createModifierCard(recipe.resultKind, gen);

  const low = Math.min(firstIndex, secondIndex);
  const high = Math.max(firstIndex, secondIndex);
  const nextHand = state.hand.slice();
  nextHand.splice(high, 1);
  nextHand.splice(low, 1, crafted);

  const nextState: GameState = {
    ...state,
    hand: nextHand,
    nextIdSeq: gen.seq,
  };

  return {
    state: nextState,
    events: [
      {
        type: "TICKETS_CRAFTED",
        firstIndex,
        secondIndex,
        consumedIds: [modA.id, modB.id],
        crafted,
      },
    ],
  };
}

/**
 * Special Ability (100% gauge): Destroy any single board card and run gravity.
 * Does NOT award a modifier unless the resulting cascade forms a real poker hand.
 */
export function useSpecialSnip(
  state: GameState,
  boardIndex: number,
): ActionResult {
  if (state.isGameOver) return { state, events: [] };
  const ruleSet = getRuleSet(state.mode);
  if (state.specialGauge < ruleSet.snipCost) {
    return { state, events: [] };
  }
  if (boardIndex < 0 || boardIndex >= BOARD_SIZE) {
    return { state, events: [] };
  }

  const gen: IdGen = { seq: state.nextIdSeq };
  const card = state.board[boardIndex];
  const boardWithNull: (PlayingCard | null)[] = state.board.slice();
  boardWithNull[boardIndex] = null;

  const grav = applyGravityPass(
    boardWithNull,
    state.river,
    state.deck,
    state.rngState,
    gen,
  );

  const events: GameEvent[] = [
    { type: "CARD_SNIPPED", boardIndex, card },
    { type: "GRAVITY_STEP", falls: grav.falls, newRiver: grav.newRiver },
  ];

  const working: GameState = {
    ...state,
    board: grav.board,
    river: grav.river,
    deck: grav.deck,
    rngState: grav.rngState,
    specialGauge: state.specialGauge - ruleSet.snipCost,
  };

  return resolveCascades(working, ruleSet, events, gen);
}

/**
 * Special Ability (50% gauge): Redraw entire modifier hand with fresh bag draws.
 * Does not end the turn, does not break Streak Heat, and does not clear the board.
 */
export function useSpecialRedraw(state: GameState): ActionResult {
  if (state.isGameOver) return { state, events: [] };
  const ruleSet = getRuleSet(state.mode);
  if (state.specialGauge < ruleSet.redrawCost || state.hand.length === 0) {
    return { state, events: [] };
  }

  const gen: IdGen = { seq: state.nextIdSeq };
  const discardedIds = state.hand.map((m) => m.id);
  const redrawCount = state.hand.length;
  let bag = state.modifierBag.slice();
  let rngState = state.rngState;
  const drawn: ModifierCard[] = [];

  for (let i = 0; i < redrawCount; i++) {
    let mod: ModifierCard;
    [mod, bag, rngState] = drawModifier(bag, ruleSet, rngState, gen);
    drawn.push(mod);
  }

  const nextState: GameState = {
    ...state,
    hand: drawn,
    modifierBag: bag,
    rngState,
    nextIdSeq: gen.seq,
    specialGauge: state.specialGauge - ruleSet.redrawCost,
  };

  return {
    state: nextState,
    events: [{ type: "HAND_REDRAWN", discardedIds, drawn }],
  };
}

export function devMutateCard(
  state: GameState,
  boardIndex: number,
  prop: "rank" | "suit",
  delta: number,
): ActionResult {
  if (boardIndex < 0 || boardIndex >= BOARD_SIZE) return { state, events: [] };
  const nextBoard = state.board.slice();
  const card = nextBoard[boardIndex];
  nextBoard[boardIndex] =
    prop === "rank"
      ? { ...card, rank: wrapRank(card.rank + delta) }
      : { ...card, suit: wrapSuit(card.suit + delta) };

  return {
    state: { ...state, board: nextBoard },
    events: [],
  };
}
