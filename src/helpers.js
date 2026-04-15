import {
  modifierCards,
  numCardsInInitialHand,
  numCardsOnBoard,
  playingCardPropLengths,
  matchingSets,
} from "./constants";

export const coordsToIndex = (row, col) => row * 5 + col;

export const indexToCoords = (index) => ({
  row: Math.floor(index / 5),
  col: index % 5,
});

export const createDeckOfCards = () => {
  const deck = [];
  for (let suit = 0; suit < playingCardPropLengths.suit; suit++) {
    for (let value = 0; value < playingCardPropLengths.value; value++) {
      deck.push({ 
        suit, 
        value, 
        id: `card-${suit}-${value}-${Math.random().toString(36).substr(2, 9)}` 
      });
    }
  }
  return deck;
};

const getRandomIndex = (length) => {
  return Math.floor(Math.random() * length);
};

export const shuffleArray = (array) => {
  let currentIndex = array.length;
  let randomIndex;
  while (currentIndex !== 0) {
    randomIndex = getRandomIndex(currentIndex);
    currentIndex--;
    [array[currentIndex], array[randomIndex]] = [
      array[randomIndex],
      array[currentIndex],
    ];
  }
  return array;
};

export const dealRandomCard = (deckInPlay) => {
  const deck =
    deckInPlay.length > 0 ? deckInPlay : shuffleArray(createDeckOfCards());
  const [card] = deck.splice(getRandomIndex(deckInPlay.length), 1);
  return [card, deck];
};

export const getCardHistogram = (cards) =>
  cards.reduce(
    (histogram, card) => {
      if (!histogram.suits[card.suit]) {
        histogram.suits[card.suit] = 0;
      }
      if (!histogram.values[card.value]) {
        histogram.values[card.value] = 0;
      }
      histogram.suits[card.suit] += 1;
      histogram.values[card.value] += 1;
      return histogram;
    },
    { values: {}, suits: {} }
  );

export const evaluateHand = (cards, mode = "normal") => {
  const cardHistogram = getCardHistogram(cards);
  const valueCounts = Object.values(cardHistogram.values).sort((a, b) => b - a);
  const valueTypes = Object.keys(cardHistogram.values)
    .map((value) => Number(value))
    .sort((a, b) => b - a);
  const suitCounts = Object.values(cardHistogram.suits).sort((a, b) => b - a);
  
  const hasFlush = suitCounts[0] === 5;
  const hasFourOfAKind = valueCounts[0] >= 4;
  const hasFullHouse = valueCounts[0] === 3 && valueCounts[1] === 2;
  const hasTwoPair = valueCounts[0] === 2 && valueCounts[1] === 2;
  
  const isNormalStraight =
    valueTypes.length === 5 && valueTypes[0] - valueTypes[4] === 4;
  const isAceHighStraight =
    valueTypes.length === 5 &&
    valueTypes[0] === 12 && // K
    valueTypes[1] === 11 && // Q
    valueTypes[2] === 10 && // J
    valueTypes[3] === 9 && // 10
    valueTypes[4] === 0; // A
  const hasStraight = isNormalStraight || isAceHighStraight;
  
  const hasStraightFlush = hasStraight && hasFlush;
  const hasRoyalFlush = isAceHighStraight && hasFlush;

  const isMatch =
    hasFlush ||
    hasFourOfAKind ||
    hasFullHouse ||
    hasStraight ||
    (mode !== "hard" && hasTwoPair);

  return {
    hasRoyalFlush,
    hasStraightFlush,
    hasFourOfAKind,
    hasFullHouse,
    hasFlush,
    hasStraight,
    hasTwoPair,
    isMatch
  };
};

export const isHandMatch = (cards, mode = "normal") => evaluateHand(cards, mode).isMatch;

export const hasAnyMatches = (board, mode = "normal") => {
  for (let i = 0; i < matchingSets.length; i++) {
    const matchingSet = matchingSets[i];
    const cards = matchingSet.map((cardIndex) => board[cardIndex]);
    if (isHandMatch(cards, mode)) {
      return true;
    }
  }
  return false;
};

export const dealBoardFromNewDeck = (mode = "normal") => {
  let board = [];
  let deck = [];
  let previewRow = [];
  
  // Try generating a board until it has no matches
  let attempts = 0;
  while (attempts < 100) {
    board = [];
    previewRow = [];
    deck = shuffleArray(createDeckOfCards());
    for (let i = 0; i < numCardsOnBoard; i++) {
      board.push(deck.pop());
    }
    if (!hasAnyMatches(board, mode)) {
      for (let i = 0; i < 5; i++) {
        previewRow.push(deck.pop());
      }
      break;
    }
    attempts++;
  }
  return { deck, board, previewRow };
};

export const getRandomModifierCard = () =>
  modifierCards[getRandomIndex(modifierCards.length)];

export const dealInitialHand = () => {
  const hand = [];
  for (let i = 0; i < numCardsInInitialHand; i++) {
    hand.push(getRandomModifierCard());
  }
  return hand;
};

export const applyGravityAndDealNewCards = (board1D, deckInPlay, previewRowInPlay, numCols = 5) => {
  const animations = [];
  let currentDeck = [...deckInPlay];
  let currentPreviewRow = [...previewRowInPlay];
  const boardSize = board1D.length;
  const numRows = boardSize / numCols;

  // Convert 1D board to 2D for easier column processing
  const board2D = Array.from({ length: numRows }, (_, r) =>
    Array.from({ length: numCols }, (_, c) => board1D[coordsToIndex(r, c)])
  );

  // Apply gravity and collect movements
  for (let col = 0; col < numCols; col++) {
    let emptyRow = numRows - 1; // Start checking from bottom
    for (let row = numRows - 1; row >= 0; row--) {
      if (board2D[row][col] !== null) {
        if (row !== emptyRow) {
          // Card needs to fall
          animations.push({
            type: 'fall',
            card: board2D[row][col], // Card object that is falling
            from: { row, col },
            to: { row: emptyRow, col },
          });
          board2D[emptyRow][col] = board2D[row][col];
          board2D[row][col] = null; // Original position becomes empty
        }
        emptyRow--; // Move up to find the next potential empty spot
      }
    }

    // Fill remaining empty slots at the top with new cards
    const numNewCards = emptyRow + 1;
    for (let row = emptyRow; row >= 0; row--) {
      let newCard;
      let sourceZone = 'sky';
      if (currentPreviewRow[col]) {
        newCard = currentPreviewRow[col];
        currentPreviewRow[col] = null;
        sourceZone = 'preview';
      } else {
        [newCard, currentDeck] = dealRandomCard(currentDeck);
      }
      board2D[row][col] = newCard;
      
      // Calculate starting row for consistent stack falling
      // If we have numNewCards, they should start at row -1, -2, ... -numNewCards
      // so that they are evenly spaced and all fall the same distance.
      // The bottom-most new card (at row 'emptyRow') starts at row -1.
      const startingRow = -1 - (emptyRow - row);

      animations.push({
        type: 'new',
        card: newCard,
        from: { row: startingRow, col },
        to: { row, col },
        sourceZone,
        id: newCard.id
      });
    }
  }

  const previewAnimations = [];
  // Refill the preview row for columns that were used
  for (let col = 0; col < numCols; col++) {
    if (!currentPreviewRow[col]) {
      let newCard;
      [newCard, currentDeck] = dealRandomCard(currentDeck);
      currentPreviewRow[col] = newCard;
      previewAnimations.push({
        type: 'new',
        card: newCard,
        from: { row: -3, col },
        to: { row: -1, col },
        sourceZone: 'sky',
        id: newCard.id
      });
    }
  }

  // Convert 2D board back to 1D
  const newBoard1D = Array.from({ length: boardSize }, (_, i) => {
    const { row, col } = indexToCoords(i);
    return board2D[row][col];
  });

  return { newBoard: newBoard1D, newDeck: currentDeck, newPreviewRow: currentPreviewRow, animations, previewAnimations };
};
