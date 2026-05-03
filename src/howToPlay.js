import { useGameDispatch, useGameState } from "./gameStore.js";
import { maximumHandSize } from "./constants.js";

export const HowToPlayModal = () => {
  const dispatch = useGameDispatch();
  const state = useGameState();
  const isHard = state.mode === "hard";
  const currentMaxHandSize = isHard ? 5 : maximumHandSize;

  return (
    <div
      className="modal-backdrop"
      onClick={() => dispatch({ type: "toggleHowToPlay" })}
    >
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>How to Play</h2>
          {isHard && <span className="hard-badge">💀 HARD MODE</span>}
          <button className="close-button" onClick={() => dispatch({ type: "toggleHowToPlay" })}>
            ×
          </button>
        </div>
        <div className="modal-body">
          <h3>Game Rules</h3>
          <p>
            Select modifier cards from your hand and apply them to the board cards. You can click to select or drag and drop modifiers directly onto board cards (supports touch and mouse)!
            Match 5-card hands in rows, columns, or diagonals. Swap adjacent cards using the swap modifier.
            You can hold up to {currentMaxHandSize} modifier cards at a time.
          </p>
          {isHard && (
            <div className="hand-limit-notice">
              ⚠️ Hard Mode: Max hand size reduced to 5
            </div>
          )}

          <h3>Objective</h3>
          <p>
            Score as many points as possible by matching poker hands. Once a match is made, the cards disappear, and new cards fall from above.
          </p>

          <h3>Scoring</h3>
          <ul className="scoring-table">
            <li><strong>Royal Flush:</strong> 10000 pts</li>
            <li><strong>Straight Flush:</strong> 6000 pts</li>
            <li><strong>Four of a Kind:</strong> 3000 pts</li>
            <li><strong>Full House:</strong> 1000 pts</li>
            <li><strong>Flush:</strong> 500 pts</li>
            <li><strong>Straight:</strong> 100 pts</li>
            <li className={isHard ? "disabled" : ""}><strong>Two Pair:</strong> 10 pts</li>
          </ul>

          <h3>Combos & Multipliers</h3>
          <p>
            Making consecutive matches in a single chain increases your multiplier, awarding extra points for each subsequent match. 
            The first set of matches in a turn awards a 1x multiplier. Matches formed by falling cards in the next cascade increase the multiplier by 1 (2x, 3x, etc.). Multiple matches made simultaneously all receive the current cascade's multiplier!
          </p>

          <h3>Special Ability</h3>
          <p>
            As you score points, your Special Gauge will fill up. Once it reaches 100%, you can click the "💥" button on the side of the board and select any card on the board to instantly remove it, triggering a gravity cascade!
          </p>
        </div>
      </div>
    </div>
  );
};
