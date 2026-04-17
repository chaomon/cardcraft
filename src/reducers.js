import {
  dealBoardFromNewDeck,
  dealInitialHand,
  dealRandomCard,
  getCardHistogram,
  getRandomModifierCard,
  indexToCoords,
  applyGravityAndDealNewCards,
  isHandMatch,
  evaluateHand,
} from "./helpers";
import {
  handScores,
  matchingSetLabels,
  matchingSets,
  maximumHandSize,
  playingCardPropLengths,
  playingCardSuitLabels,
  playingCardValueLabels,
  sizeOfSingleMatchingSet,
} from "./constants";

const logMatchingSet = (
  turn,
  i,
  cards,
  handName
) => {
  console.log(
    `Turn ${turn}`,
    matchingSetLabels[i],
    cards
      .map(
        ({ suit, value }) =>
          `${playingCardValueLabels[value]}${playingCardSuitLabels[suit]}`
      )
      .join(" "),
    handName
  );
};

export const reducers = (state, action) => {
  console.warn("REDUCER ACTION:", action.type, "PHASE:", state.phase); // Use warn to avoid stripping
  
  const stats = state.stats || {
    longestCombo: 0,
    highestScoringTurn: 0,
    best5CardMatch: null,
    best5CardMatchScore: 0,
    totalCardsUsed: 0,
    totalGamesPlayed: 0,
  };
  const currentTurnScore = state.currentTurnScore || 0;

  switch (action.type) {
    case "startGame":
      console.warn("REDUCER: Starting Game - pendingAnimations initialized");
      const mode = action.payload?.mode || "normal";
      return {
        ...state,
        scene: "game",
        phase: "select",
        mode,
        score: 0,
        turn: 1,
        hand: dealInitialHand(),
        ...dealBoardFromNewDeck(mode),
        matchedCardIndexes: new Set(),
        selectedCardInHandIndex: null,
        selectedCardOnBoardIndex: null,
        secondSelectedCardOnBoardIndex: null,
        pendingAnimations: [], // Initialize pendingAnimations
        matchHistory: [],
        comboMultiplier: 0,
        currentTurnScore: 0,
        specialGauge: 0,
        specialActive: false,
        stats: {
          ...stats,
          totalGamesPlayed: stats.totalGamesPlayed + 1,
        },
        isChangelogOpen: false,
        isHowToPlayOpen: false,
        isStatsOpen: false,
      };
    case "selectCardInHand":
      if (state.selectedCardInHandIndex === action.payload.index) {
        return {
          ...state,
          selectedCardInHandIndex: null,
          selectedCardOnBoardIndex: null,
          secondSelectedCardOnBoardIndex: null,
          phase: "select",
        };
      }
      if (state.phase === "select") {
        return {
          ...state,
          selectedCardInHandIndex: action.payload.index,
        };
      }
      return state;
    case "activateSpecial":
      if (state.phase === "select" && state.specialGauge >= 100) {
        return {
          ...state,
          phase: "special_active",
          specialActive: true,
          selectedCardInHandIndex: null,
          selectedCardOnBoardIndex: null,
        };
      }
      return state;
    case "selectCardOnBoard":
      if (state.phase === "special_active") {
        return {
          ...state,
          phase: "match_animating",
          matchedCardIndexes: new Set([action.payload.index]),
          specialGauge: 0,
          specialActive: false,
        };
      }
      if (state.phase === "select" && state.selectedCardInHandIndex !== null) {
        const modifierCard = state.hand[state.selectedCardInHandIndex];
        if (modifierCard.type === "swap") {
          return {
            ...state,
            phase: "swap_second_card",
            selectedCardOnBoardIndex: action.payload.index,
          };
        }
        return {
          ...state,
          phase: "modify",
          selectedCardOnBoardIndex: action.payload.index,
        };
      }
      if (
        state.phase === "swap_second_card" &&
        state.selectedCardOnBoardIndex !== null
      ) {
        if (state.selectedCardOnBoardIndex === action.payload.index) {
          return state;
        }
        return {
          ...state,
          phase: "swap",
          secondSelectedCardOnBoardIndex: action.payload.index,
        };
      }
      return state;
    case "swapCards":
      if (
        state.phase === "swap" &&
        state.selectedCardOnBoardIndex !== null &&
        state.secondSelectedCardOnBoardIndex !== null &&
        state.selectedCardInHandIndex !== null
      ) {
        const newBoard = [...state.board];
        const newHand = [...state.hand];

        const firstCard = newBoard[state.selectedCardOnBoardIndex];
        const secondCard = newBoard[state.secondSelectedCardOnBoardIndex];

        const firstCoords = indexToCoords(state.selectedCardOnBoardIndex);
        const secondCoords = indexToCoords(state.secondSelectedCardOnBoardIndex);

        newBoard[state.selectedCardOnBoardIndex] = secondCard;
        newBoard[state.secondSelectedCardOnBoardIndex] = firstCard;

        newHand.splice(state.selectedCardInHandIndex, 1);

        return {
          ...state,
          phase: "swap_animating",
          board: newBoard,
          hand: newHand,
          selectedCardOnBoardIndex: null,
          secondSelectedCardOnBoardIndex: null,
          selectedCardInHandIndex: null,
          pendingAnimations: [
            { type: 'swap', card: firstCard, from: firstCoords, to: secondCoords },
            { type: 'swap', card: secondCard, from: secondCoords, to: firstCoords }
          ]
        };
      }
      return state;
    case "devCycleCard": {
      const { index, prop, direction = 1 } = action.payload;
      const boardCopy = [...state.board];
      const cardCopy = { ...boardCopy[index] };
      cardCopy[prop] += direction;
      if (cardCopy[prop] >= playingCardPropLengths[prop]) {
        cardCopy[prop] = 0;
      } else if (cardCopy[prop] < 0) {
        cardCopy[prop] = playingCardPropLengths[prop] - 1;
      }
      boardCopy[index] = cardCopy;
      return {
        ...state,
        board: boardCopy,
        phase: "score" // Trigger score check after dev change
      };
    }
    case "applyModifierFromDrag": {
      if (state.phase === "select" || state.phase === "modify") {
        const { modifierIndex, boardIndex } = action.payload;
        const modifyingCard = state.hand[modifierIndex];
        
        if (!modifyingCard) return state;

        if (modifyingCard.type === "swap") {
          return {
            ...state,
            phase: "swap_second_card",
            selectedCardInHandIndex: modifierIndex,
            selectedCardOnBoardIndex: boardIndex,
          };
        }

        const newBoard = [...state.board];
        const newHand = [...state.hand];
        const playingCardCopy = { ...newBoard[boardIndex] };
        
        playingCardCopy[modifyingCard.modifyProp] += modifyingCard.modifyAmount;
        if (
          playingCardCopy[modifyingCard.modifyProp] >=
          playingCardPropLengths[modifyingCard.modifyProp]
        ) {
          playingCardCopy[modifyingCard.modifyProp] -=
            playingCardPropLengths[modifyingCard.modifyProp];
        }
        if (playingCardCopy[modifyingCard.modifyProp] < 0) {
          playingCardCopy[modifyingCard.modifyProp] +=
            playingCardPropLengths[modifyingCard.modifyProp];
        }
        newBoard.splice(boardIndex, 1, playingCardCopy);
        newHand.splice(modifierIndex, 1);
        return {
          ...state,
          phase: "score",
          board: newBoard,
          hand: newHand,
          selectedCardOnBoardIndex: null,
          selectedCardInHandIndex: null,
        };
      }
      return state;
    }
    case "modifyCard":
      if (
        state.phase === "modify" &&
        state.selectedCardOnBoardIndex !== null &&
        state.selectedCardInHandIndex !== null
      ) {
        const newBoard = [...state.board];
        const newHand = [...state.hand];
        const playingCardCopy = { ...newBoard[state.selectedCardOnBoardIndex] };
        const modifyingCard = newHand[state.selectedCardInHandIndex];
        playingCardCopy[modifyingCard.modifyProp] += modifyingCard.modifyAmount;
        if (
          playingCardCopy[modifyingCard.modifyProp] >=
          playingCardPropLengths[modifyingCard.modifyProp]
        ) {
          playingCardCopy[modifyingCard.modifyProp] -=
            playingCardPropLengths[modifyingCard.modifyProp];
        }
        if (playingCardCopy[modifyingCard.modifyProp] < 0) {
          playingCardCopy[modifyingCard.modifyProp] +=
            playingCardPropLengths[modifyingCard.modifyProp];
        }
        newBoard.splice(state.selectedCardOnBoardIndex, 1, playingCardCopy);
        newHand.splice(state.selectedCardInHandIndex, 1);
        return {
          ...state,
          phase: "score",
          board: newBoard,
          hand: newHand,
          selectedCardOnBoardIndex: null,
          selectedCardInHandIndex: null,
        };
      }
      return state;
    case "scoreBoard":
      if (
        state.phase === "score" ||
        state.phase === "swap_animating" ||
        state.phase === "gravity_animating"
      ) {
        const matchedCardIndexes = new Set();
        const newHistoryEntries = [];
        const nextComboMultiplier = state.comboMultiplier + 1;
        let matchFoundInThisPass = false;
        let passScore = 0;
        
        let bestMatchName = stats.best5CardMatch;
        let bestMatchScore = stats.best5CardMatchScore;

        for (let i = 0; i < matchingSets.length; i++) {
          const matchingSet = matchingSets[i];
          const cards = matchingSet.map((cardIndex) => state.board[cardIndex]);

          const evaluation = evaluateHand(cards, state.mode);

          if (evaluation.isMatch) {
            matchFoundInThisPass = true;
            
            let handName = "Match";
            let baseScore = 0;

            if (evaluation.hasRoyalFlush) { handName = "Royal Flush"; baseScore = handScores.ROYAL_FLUSH; }
            else if (evaluation.hasStraightFlush) { handName = "Straight Flush"; baseScore = handScores.STRAIGHT_FLUSH; }
            else if (evaluation.hasFourOfAKind) { handName = "Four of a Kind"; baseScore = handScores.FOUR_OF_A_KIND; }
            else if (evaluation.hasFullHouse) { handName = "Full House"; baseScore = handScores.FULL_HOUSE; }
            else if (evaluation.hasFlush) { handName = "Flush"; baseScore = handScores.FLUSH; }
            else if (evaluation.hasStraight) { handName = "Straight"; baseScore = handScores.STRAIGHT; }
            else if (evaluation.hasTwoPair && state.mode !== "hard") { handName = "Two Pair"; baseScore = handScores.TWO_PAIR; }

            if (baseScore > bestMatchScore) {
              bestMatchScore = baseScore;
              bestMatchName = handName;
            }

            const entryScore = baseScore * nextComboMultiplier;
            passScore += entryScore;

            newHistoryEntries.push({
              id: Date.now() + Math.random(),
              name: handName,
              score: entryScore,
              multiplier: nextComboMultiplier,
              cards: cards,
            });

            logMatchingSet(
              state.turn,
              i,
              cards,
              handName
            );
            for (let cardIndex of matchingSet) {
              matchedCardIndexes.add(cardIndex);
            }
          }
        }
        
        const nextHistory = matchFoundInThisPass 
          ? [...(state.matchHistory || []), ...newHistoryEntries].slice(-5)
          : state.matchHistory || [];

        const newStats = {
          ...stats,
          longestCombo: Math.max(stats.longestCombo, matchFoundInThisPass ? nextComboMultiplier : 0),
          best5CardMatch: bestMatchName,
          best5CardMatchScore: bestMatchScore,
          totalCardsUsed: stats.totalCardsUsed + matchedCardIndexes.size,
        };

        const nextScore = state.score + passScore;
        const nextSpecialGauge = Math.min(100, (state.specialGauge || 0) + (passScore / 20));
        const isHard = state.mode === "hard";
        const newHighScore = isHard
          ? state.highScore
          : Math.max(state.highScore || 0, nextScore);
        const newHardHighScore = isHard
          ? Math.max(state.hardHighScore || 0, nextScore)
          : state.hardHighScore;

        return {
          ...state,
          matchedCardIndexes,
          matchHistory: nextHistory,
          comboMultiplier: matchFoundInThisPass ? nextComboMultiplier : 0,
          score: nextScore,
          highScore: newHighScore,
          hardHighScore: newHardHighScore,
          specialGauge: nextSpecialGauge,
          phase: matchedCardIndexes.size > 0 ? "match_animating" : (state.hand.length === 0 ? "game_over" : "deal"), // New phase for game_over or gravity/deal
          stats: newStats,
          currentTurnScore: currentTurnScore + passScore,
        };
      }
      return state;
    case "gravity": // New case for gravity effect
      if (state.phase === "match_animating") {
        console.error("REDUCER: ENTERED GRAVITY PHASE"); // Use error for high visibility
        const boardWithNulls = [...state.board];
        for (let clearedCardIndex of state.matchedCardIndexes) {
          boardWithNulls[clearedCardIndex] = null; // Mark cleared cards as null
        }

        const {
          newBoard: boardAfterGravityAndNewCards,
          newDeck: deckAfterGravity,
          newPreviewRow: previewRowAfterGravity,
          animations: cardsToAnimate,
          previewAnimations
        } = applyGravityAndDealNewCards(boardWithNulls, state.deck, state.previewRow || []);

        const handWithAwardedModifierCards = [...state.hand];
        const maxHandSize = state.mode === "hard" ? 5 : maximumHandSize;

        if (
          state.matchedCardIndexes.size > 0 &&
          handWithAwardedModifierCards.length < maxHandSize
        ) {
          handWithAwardedModifierCards.push(getRandomModifierCard());
        }
        if (
          state.matchedCardIndexes.size > sizeOfSingleMatchingSet &&
          handWithAwardedModifierCards.length < maxHandSize
        ) {
          handWithAwardedModifierCards.push(getRandomModifierCard());
        }

        return {
          ...state,
          phase: "gravity_animating",
          board: boardAfterGravityAndNewCards,
          previewRow: previewRowAfterGravity,
          deck: deckAfterGravity,
          hand: handWithAwardedModifierCards, // Award modifiers here now
          pendingAnimations: [...cardsToAnimate, ...previewAnimations],
          matchedCardIndexes: new Set(), // Clear the matching state early
        };
      }
      return state;
    case "dealCards":
      if (state.phase === "deal") {
        return {
          ...state,
          turn: state.turn + 1,
          phase: "select",
          pendingAnimations: [],
          stats: {
            ...stats,
            highestScoringTurn: Math.max(stats.highestScoringTurn, currentTurnScore),
          },
          currentTurnScore: 0,
        };
      }
      return state;
    case "clearAnimations":
      return {
        ...state,
        pendingAnimations: [],
      };
    case "toggleChangelog":
      return {
        ...state,
        isChangelogOpen: !state.isChangelogOpen,
      };
    case "toggleHowToPlay":
      return {
        ...state,
        isHowToPlayOpen: !state.isHowToPlayOpen,
      };
    case "toggleStats":
      return {
        ...state,
        isStatsOpen: !state.isStatsOpen,
      };
    case "quitGame":
      return { ...state, scene: "initial" };
    default:
      throw new Error(`Unrecognized action type: ${action.type}`);
  }
};
