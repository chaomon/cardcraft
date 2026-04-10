export const handScores = {
  TWO_PAIR: 10,
  STRAIGHT: 100,
  FLUSH: 500,
  FULL_HOUSE: 1000,
  FOUR_OF_A_KIND: 3000,
  STRAIGHT_FLUSH: 6000,
  ROYAL_FLUSH: 10000,
};

export const playingCardSuitLabels = ["♠", "♥", "♣", "♦"];

export const playingCardValueLabels = [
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

export const playingCardPropLengths = {
  suit: 4,
  value: 13,
};

export const matchingSets = [
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19],
  [20, 21, 22, 23, 24],
  [0, 5, 10, 15, 20],
  [1, 6, 11, 16, 21],
  [2, 7, 12, 17, 22],
  [3, 8, 13, 18, 23],
  [4, 9, 14, 19, 24],
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

export const matchingSetLabels = [
  "R1",
  "R2",
  "R3",
  "R4",
  "R5",
  "C1",
  "C2",
  "C3",
  "C4",
  "C5",
  "ND",
  "PD",
];

export const maximumHandSize = 6;

export const numCardsInInitialHand = 4;

export const numCardsOnBoard = 25;

export const sizeOfSingleMatchingSet = 5;

export const modifierCards = [
  {
    title: "subtract 3",
    label: "-3",
    type: "",
    modifyProp: "value",
    modifyAmount: -3,
  },
  {
    title: "subtract 2",
    label: "-2",
    type: "",
    modifyProp: "value",
    modifyAmount: -2,
  },
  {
    title: "subtract 1",
    label: "-1",
    type: "",
    modifyProp: "value",
    modifyAmount: -1,
  },
  {
    title: "add 3",
    label: "+3",
    type: "",
    modifyProp: "value",
    modifyAmount: 3,
  },
  {
    title: "add 2",
    label: "+2",
    type: "",
    modifyProp: "value",
    modifyAmount: 2,
  },
  {
    title: "add 1",
    label: "+1",
    type: "",
    modifyProp: "value",
    modifyAmount: 1,
  },
  {
    title: "rotate suit",
    label: "↻",
    type: "rotate-suit",
    modifyProp: "suit",
    modifyAmount: 1,
  },
  {
    title: "rotate suit reverse",
    label: "↺",
    type: "rotate-suit",
    modifyProp: "suit",
    modifyAmount: -1,
  },
  {
    title: "swap",
    label: "⇄",
    type: "swap",
  },
];
