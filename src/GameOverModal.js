import { useGameState, useGameDispatch } from "./gameStore.js";

export const GameOverModal = () => {
  const state = useGameState();
  const dispatch = useGameDispatch();

  if (state.phase !== "game_over") return null;

  const isHard = state.mode === "hard";
  const isNewHighScore = isHard
    ? state.score >= state.hardHighScore && state.score > 0
    : state.score >= state.highScore && state.score > 0;

  return (
    <div className="modal-backdrop game-over-backdrop">
      <div className="modal-content game-over-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Game Over!</h2>
          {isHard && <span className="hard-badge">HARD MODE</span>}
        </div>
        <div className="modal-body">
          <p style={{ textAlign: 'center', fontSize: '18px' }}>No modifiers left and no matches possible.</p>
          <div className="final-score-display">
            <h3>Final Score: {state.score}</h3>
            {isNewHighScore && (
              <div className="new-high-score-badge">New High Score!</div>
            )}
          </div>
          <button 
            className="play-button new-game-button"
            onClick={() => dispatch({ type: "startGame", payload: { mode: state.mode } })}
          >
            New Game
          </button>
          <button 
            className="quit"
            style={{ width: '100%', marginTop: '10px' }}
            onClick={() => dispatch({ type: "quitGame" })}
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
