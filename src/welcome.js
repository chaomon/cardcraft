import { useGameDispatch, useGameState } from './gameStore.js';

export const Welcome = () => {
  const dispatch = useGameDispatch();
  const state = useGameState();
  
  return (
    <div className="welcome">
      <div className="welcome-content">
        <div className="welcome-high-scores">
          {state.highScore > 0 && (
            <div className="welcome-high-score" title="Best Score">
              ⭐ Best {state.highScore}
            </div>
          )}
          {state.hardHighScore > 0 && (
            <div className="welcome-high-score hard" title="Best Hard Mode Score">
              💀 Hard Best {state.hardHighScore}
            </div>
          )}
        </div>
        <button
          className="play-button"
          autoFocus={true}
          onClick={() => {
            dispatch({ type: "startGame", payload: { mode: "normal" } });
          }}
        >
          Play
        </button>
        <button
          className="play-button hard-mode"
          onClick={() => {
            dispatch({ type: "startGame", payload: { mode: "hard" } });
          }}
        >
          💀 Hard Mode
        </button>
      </div>
    </div>
  );
};
