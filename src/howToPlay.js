import { useGameDispatch } from "./gameStore.js";

export const HowToPlayModal = () => {
  const dispatch = useGameDispatch();

  return (
    <div
      className="modal-backdrop"
      onClick={() => dispatch({ type: "toggleHowToPlay" })}
    >
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>How to Play</h2>
          <button className="close-button" onClick={() => dispatch({ type: "toggleHowToPlay" })}>
            ×
          </button>
        </div>
        <div className="modal-body">
          <h3>Game Rules</h3>
          <p>
            Select modifier cards from your hand and apply them to the board cards.
            Match 5-card hands in rows, columns, or diagonals. Swap adjacent cards using the swap modifier.
          </p>

          <h3>Objective</h3>
          <p>
            Score as many points as possible by matching poker hands. Once a match is made, the cards disappear, and new cards fall from above.
          </p>

          <h3>Scoring</h3>
          <ul className="scoring-table">
            <li><strong>Royal Flush:</strong> 1000 pts</li>
            <li><strong>Straight Flush:</strong> 500 pts</li>
            <li><strong>Four of a Kind:</strong> 250 pts</li>
            <li><strong>Full House:</strong> 150 pts</li>
            <li><strong>Flush:</strong> 100 pts</li>
            <li><strong>Straight:</strong> 75 pts</li>
            <li><strong>Two Pair:</strong> 50 pts</li>
          </ul>

          <h3>Combos & Multipliers</h3>
          <p>
            Making consecutive matches in a single chain increases your multiplier, awarding extra points for each subsequent match.
          </p>
        </div>
      </div>
    </div>
  );
};
