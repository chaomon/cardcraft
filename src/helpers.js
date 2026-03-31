import {
  modifierCards,
  numCardsInInitialHand,
  numCardsOnBoard,
  playingCardPropLengths,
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
      deck.push({ suit, value });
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

export const dealBoardFromNewDeck = () => {
  const board = [];
  let deck = [];
  let card;
  for (let i = 0; i < numCardsOnBoard; i++) {
    [card, deck] = dealRandomCard(deck);
    board.push(card);
  }
  return { deck, board };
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

export const getCardHistogram = cards => cards.reduce(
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

export const applyGravityAndDealNewCards = (board1D, deckInPlay, numCols = 5) => {
  const animations = [];
  let currentDeck = [...deckInPlay];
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
    for (let row = emptyRow; row >= 0; row--) {
      if (board2D[row][col] === null) {
        let newCard;
        [newCard, currentDeck] = dealRandomCard(currentDeck);
        board2D[row][col] = newCard;
        animations.push({
          type: 'new',
          card: newCard,
          to: { row, col },
          // A 'from' position will be implicitly above the board for animation
          // We can use a unique ID for each card to help with rendering keys later
          id: `${newCard.suit}-${newCard.value}-${Math.random()}` // temp ID for animation
        });
      }
    }
  }

  // Convert 2D board back to 1D
  const newBoard1D = Array.from({ length: boardSize }, (_, i) => {
    const { row, col } = indexToCoords(i);
    return board2D[row][col];
  });

  return { newBoard: newBoard1D, newDeck: currentDeck, animations };
};
