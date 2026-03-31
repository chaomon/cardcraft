import {
  dealBoardFromNewDeck,
  dealInitialHand,
  dealRandomCard,
  getCardHistogram,
  getRandomModifierCard,
  indexToCoords,
  applyGravityAndDealNewCards, // Import the new helper function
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
  switch (action.type) {
    case "startGame":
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
        pendingAnimations: [], // Initialize pendingAnimations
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
        return {
          ...state,
          phase: "modify",
          selectedCardOnBoardIndex: action.payload.index,
        };
      }
      return state;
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
      if (state.phase === "score") {
        const matchedCardIndexes = new Set();
        for (let i = 0; i < matchingSets.length; i++) {
          const matchingSet = matchingSets[i];
          const cards = matchingSet.map((cardIndex) => state.board[cardIndex]);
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
          const hasStraight =
            valueTypes.length === 5 && valueTypes[0] - valueTypes[4] === 4;
          if (
            hasFlush ||
            hasFourOfAKind ||
            hasFullHouse ||
            hasTwoPair ||
            hasStraight
          ) {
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
        return {
          ...state,
          matchedCardIndexes,
          score: state.score + matchedCardIndexes.size,
          phase: matchedCardIndexes.size > 0 ? "gravity" : "deal", // New phase for gravity
        };
      }
      return state;
    case "gravity": // New case for gravity effect
      if (state.phase === "gravity") {
        const boardWithNulls = [...state.board];
        for (let clearedCardIndex of state.matchedCardIndexes) {
          boardWithNulls[clearedCardIndex] = null; // Mark cleared cards as null
        }

        const {
          newBoard: boardAfterGravityAndNewCards,
          newDeck: deckAfterGravity,
          animations: cardsToAnimate,
        } = applyGravityAndDealNewCards(boardWithNulls, state.deck);

        return {
          ...state,
          phase: "deal", // Proceed to deal phase after gravity (or this temporary fill)
          board: boardAfterGravityAndNewCards,
          deck: deckAfterGravity,
          pendingAnimations: cardsToAnimate,
          // matchedCardIndexes will be cleared in dealCards now.
        };
      }
      return state;
    case "dealCards":
      if (state.phase === "deal") {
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
          hand: handWithAwardedModifierCards,
          matchedCardIndexes: new Set(), // Clear matched indexes here
          turn: state.turn + 1,
          phase: "select",
          pendingAnimations: [], // Clear animations once they are processed by UI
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
