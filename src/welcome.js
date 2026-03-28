import { useGameDispatch } from './gameStore.js';

export const Welcome = () => {
  const dispatch = useGameDispatch();
  return (
    <div className="welcome">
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
  );
};
