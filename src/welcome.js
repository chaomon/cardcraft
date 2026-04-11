import { useGameDispatch, useGameState } from './gameStore.js';

export const Welcome = () => {
  const dispatch = useGameDispatch();
  const state = useGameState();
  
  return (
    <div className="welcome">
      <div className="welcome-content">
        {state.highScore > 0 && (
          <div className="welcome-high-score" title="Best Score">
            ⭐ Best {state.highScore}
          </div>
        )}
        <button
          className="play-button"
          autoFocus={true}
          onClick={() => {
            dispatch({ type: "startGame" });
          }}
        >
          Play
        </button>
      </div>
    </div>
  );
};
