import { useGameState, useGameDispatch } from "./gameStore.js";

export const StatsModal = () => {
  const state = useGameState();
  const dispatch = useGameDispatch();

  if (!state.isStatsOpen) return null;

  const stats = state.stats || {};

  return (
    <div className="modal-backdrop stats-backdrop" onClick={() => dispatch({ type: "toggleStats" })}>
      <div className="modal-content stats-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>📊 Statistics</h2>
          <button className="close-button" onClick={() => dispatch({ type: "toggleStats" })}>×</button>
        </div>
        <div className="modal-body">
          <ul className="stats-list">
            <li><span>🏆 Top Score</span> <span>{state.highScore || 0}</span></li>
            {state.hardHighScore > 0 && <li><span>💀 Hard Top Score</span> <span>{state.hardHighScore || 0}</span></li>}
            <li><span>🔥 Longest Combo</span> <span>{stats.longestCombo || 0}</span></li>
            <li><span>📈 Highest Scoring Turn</span> <span>{stats.highestScoringTurn || 0}</span></li>
            <li><span>⭐ Best 5-Card Match</span> <span>{stats.best5CardMatch || "None"}</span></li>
            <li><span>🃏 Total Cards Used</span> <span>{stats.totalCardsUsed || 0}</span></li>
            <li><span>🎮 Total Games Played</span> <span>{stats.totalGamesPlayed || 0}</span></li>
          </ul>
        </div>
      </div>
    </div>
  );
};
