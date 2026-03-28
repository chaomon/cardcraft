import {
  modifierCards,
  numCardsInInitialHand,
  numCardsOnBoard,
  playingCardPropLengths,
} from "./constants";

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
