import {
  dealBoardFromNewDeck,
  dealInitialHand,
  dealRandomCard,
  getCardHistogram,
  getRandomModifierCard,
  indexToCoords,
  applyGravityAndDealNewCards,
  isHandMatch,
} from "./helpers";
import {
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
  hasFlush,
  hasFourOfAKind,
  hasFullHouse,
  hasTwoPair,
  hasStraight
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
    (hasFlush && "Flush") ||
      (hasFourOfAKind && "Four-of-a-kind") ||
      (hasFullHouse && "Full House") ||
      (hasTwoPair && "Two Pair") ||
      (hasStraight && "Straight")
  );
};

export const reducers = (state, action) => {
  console.warn("REDUCER ACTION:", action.type, "PHASE:", state.phase); // Use warn to avoid stripping
  switch (action.type) {
    case "startGame":
      console.warn("REDUCER: Starting Game - pendingAnimations initialized");
      return {
        ...state,
        scene: "game",
        phase: "select",
        score: 0,
        turn: 1,
        hand: dealInitialHand(),
        ...dealBoardFromNewDeck(),
        matchedCardIndexes: new Set(),
        selectedCardInHandIndex: null,
        selectedCardOnBoardIndex: null,
        secondSelectedCardOnBoardIndex: null,
        pendingAnimations: [], // Initialize pendingAnimations
        matchHistory: [],
        comboMultiplier: 0,
      };
    case "selectCardInHand":
      if (state.phase === "select") {
        return {
          ...state,
          selectedCardInHandIndex: action.payload.index,
        };
      }
      return state;
    case "selectCardOnBoard":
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

        for (let i = 0; i < matchingSets.length; i++) {
          const matchingSet = matchingSets[i];
          const cards = matchingSet.map((cardIndex) => state.board[cardIndex]);

          if (isHandMatch(cards)) {
            matchFoundInThisPass = true;
            const cardHistogram = getCardHistogram(cards);
            const valueCounts = Object.values(cardHistogram.values).sort(
              (a, b) => b - a
            );
            const valueTypes = Object.keys(cardHistogram.values)
              .map((value) => Number(value))
              .sort((a, b) => b - a);
            const suitCounts = Object.values(cardHistogram.suits).sort(
              (a, b) => b - a
            );
            const hasFlush = suitCounts[0] === 5;
            const hasFourOfAKind = valueCounts[0] >= 4;
            const hasFullHouse = valueCounts[0] === 3 && valueCounts[1] === 2;
            const hasTwoPair = valueCounts[0] === 2 && valueCounts[1] === 2;
            const isNormalStraight =
              valueTypes.length === 5 && valueTypes[0] - valueTypes[4] === 4;
            const isAceHighStraight =
              valueTypes.length === 5 &&
              valueTypes[0] === 12 &&
              valueTypes[1] === 11 &&
              valueTypes[2] === 10 &&
              valueTypes[3] === 9 &&
              valueTypes[4] === 0;
            const hasStraight = isNormalStraight || isAceHighStraight;

            const handName = (hasFlush && "Flush") ||
              (hasFourOfAKind && "Four-of-a-kind") ||
              (hasFullHouse && "Full House") ||
              (hasTwoPair && "Two Pair") ||
              (hasStraight && "Straight") || "Match";

            newHistoryEntries.push({
              id: Date.now() + Math.random(),
              name: handName,
              score: 5 * nextComboMultiplier,
              multiplier: nextComboMultiplier,
              cards: cards,
            });

            logMatchingSet(
              state.turn,
              i,
              cards,
              hasFlush,
              hasFourOfAKind,
              hasFullHouse,
              hasTwoPair,
              hasStraight
            );
            for (let cardIndex of matchingSet) {
              matchedCardIndexes.add(cardIndex);
            }
          }
        }
        
        const nextHistory = matchFoundInThisPass 
          ? [...(state.matchHistory || []), ...newHistoryEntries].slice(-5)
          : state.matchHistory || [];

        return {
          ...state,
          matchedCardIndexes,
          matchHistory: nextHistory,
          comboMultiplier: matchFoundInThisPass ? nextComboMultiplier : 0,
          score: state.score + matchedCardIndexes.size * (matchFoundInThisPass ? nextComboMultiplier : 1),
          phase: matchedCardIndexes.size > 0 ? "gravity" : "deal", // New phase for gravity
        };
      }
      return state;
    case "gravity": // New case for gravity effect
      if (state.phase === "gravity") {
        console.error("REDUCER: ENTERED GRAVITY PHASE"); // Use error for high visibility
        const boardWithNulls = [...state.board];
        for (let clearedCardIndex of state.matchedCardIndexes) {
          boardWithNulls[clearedCardIndex] = null; // Mark cleared cards as null
        }

        const {
          newBoard: boardAfterGravityAndNewCards,
          newDeck: deckAfterGravity,
          animations: cardsToAnimate,
        } = applyGravityAndDealNewCards(boardWithNulls, state.deck);

        const handWithAwardedModifierCards = [...state.hand];
        if (state.matchedCardIndexes.size > 0) {
          handWithAwardedModifierCards.push(getRandomModifierCard());
        }
        if (
          state.matchedCardIndexes.size > sizeOfSingleMatchingSet &&
          handWithAwardedModifierCards.length < maximumHandSize
        ) {
          handWithAwardedModifierCards.push(getRandomModifierCard());
        }

        return {
          ...state,
          phase: "gravity_animating",
          board: boardAfterGravityAndNewCards,
          deck: deckAfterGravity,
          hand: handWithAwardedModifierCards, // Award modifiers here now
          pendingAnimations: cardsToAnimate,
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
        };
      }
      return state;
    case "clearAnimations":
      return {
        ...state,
        pendingAnimations: [],
      };
    case "quitGame":
      return { ...state, scene: "initial" };
    default:
      throw new Error(`Unrecognized action type: ${action.type}`);
  }
};
