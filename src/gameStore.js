import { createContext } from "preact";
import { useReducer, useContext } from "preact/hooks";

import { reducers } from "./reducers";
import { dealRandomCard } from "./helpers.js";

const gameStateVersion = 1;
const gameStateKey = "gameState";

const defaultGameState = {
  version: gameStateVersion,
  scene: "initial",
  phase: null,
  matchedCardIndexes: null,
  score: null,
  highScore: 0,
  hardHighScore: 0,
  mode: "normal",
  turn: null,
  board: null,
  previewRow: null,
  hand: null,
  deck: null,
  selectedCardInHandIndex: null,
  selectedCardOnBoardIndex: null,
  pendingAnimations: [], // New property for animation data
  matchHistory: [],
  comboMultiplier: 0,
  currentTurnScore: 0,
  specialGauge: 0,
  specialActive: false,
  stats: {
    longestCombo: 0,
    highestScoringTurn: 0,
    best5CardMatch: null,
    best5CardMatchScore: 0,
    totalCardsUsed: 0,
    totalGamesPlayed: 0,
  },
};

const gameStateContext = createContext(defaultGameState);
export const useGameState = () => useContext(gameStateContext);

const gameDispatchContext = createContext((_) => {});
export const useGameDispatch = () => useContext(gameDispatchContext);

export const GameStoreProvider = ({ children }) => {
  const rawGameState = localStorage.getItem(gameStateKey);
  let parsedGameState;
  try {
    parsedGameState = JSON.parse(rawGameState);
    // TODO Iterate over known Sets converting Arrays to Sets
    if (parsedGameState?.matchedCardIndexes) {
      parsedGameState.matchedCardIndexes = new Set(
        parsedGameState.matchedCardIndexes
      );
    }
  } catch (e) {
    console.error(e);
  }
  let initialGameState =
    parsedGameState?.version === gameStateVersion
      ? parsedGameState
      : defaultGameState;

  // Migrate older saves that are missing previewRow
  if (
    initialGameState !== defaultGameState &&
    initialGameState.scene === "game" &&
    !initialGameState.previewRow
  ) {
    let currentDeck = initialGameState.deck || [];
    const newPreviewRow = [];
    for (let i = 0; i < 5; i++) {
      let card;
      [card, currentDeck] = dealRandomCard(currentDeck);
      newPreviewRow.push(card);
    }
    initialGameState.previewRow = newPreviewRow;
    initialGameState.deck = currentDeck;
  }

  const savingReducers = (state, action) => {
    const newState = reducers(state, action);
    const stateToSave = Object.assign({}, newState);
    // TODO Iterate over known Sets converting Sets to Arrays
    stateToSave.matchedCardIndexes = Array.from(
      stateToSave.matchedCardIndexes.values()
    );
    localStorage.setItem(gameStateKey, JSON.stringify(stateToSave));
    return newState;
  };
  const [state, dispatch] = useReducer(savingReducers, initialGameState);
  return (
    <gameStateContext.Provider value={state}>
      <gameDispatchContext.Provider value={dispatch}>
        {children}
      </gameDispatchContext.Provider>
    </gameStateContext.Provider>
  );
};
