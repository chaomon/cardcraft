import { useEffect } from "preact/hooks";

import { useGameDispatch, useGameState } from "./gameStore.js";
import { PlayingCard } from "./playingCard";
import { ModifierCard } from "./modifierCard";

export const Game = () => {
  const dispatch = useGameDispatch();
  const state = useGameState();
  useEffect(() => {
    let timeout;
    if (state.phase === "modify") {
      timeout = setTimeout(() => dispatch({ type: "modifyCard" }), 500);
    }
    if (state.phase === "score") {
      timeout = setTimeout(() => dispatch({ type: "scoreBoard" }), 500);
    }
    if (state.phase === "deal") {
      timeout = setTimeout(() => dispatch({ type: "dealCards" }), 500);
    }
    return () => clearTimeout(timeout);
  }, [state.phase]);
  return (
    <div>
      <div className="score">Score {state.score}</div>
      <div className="board">
        {state.board.map((playingCard, i) => (
          <PlayingCard
            suit={playingCard.suit}
            value={playingCard.value}
            selected={i === state.selectedCardOnBoardIndex}
            matched={state.matchedCardIndexes.has(i)}
            onClick={() =>
              dispatch({ type: "selectCardOnBoard", payload: { index: i } })
            }
          />
        ))}
      </div>
      <div className="hand">
        {state.hand.map((modifierCard, i) => (
          <ModifierCard
            title={modifierCard.title}
            label={modifierCard.label}
            type={modifierCard.type}
            selected={i === state.selectedCardInHandIndex}
            onClick={() =>
              dispatch({ type: "selectCardInHand", payload: { index: i } })
            }
          />
        ))}
      </div>
      <div className="actions">
        <button
          className="quit"
          onClick={() => {
            dispatch({ type: "quitGame" });
          }}
        >
          Quit
        </button>
      </div>
    </div>
  );
};
