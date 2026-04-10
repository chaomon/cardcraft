import { useGameState } from "./gameStore.js";
import { playingCardSuitLabels, playingCardValueLabels } from "./constants.js";

export const MatchHistory = () => {
  const state = useGameState();
  const history = state.matchHistory || [];
  const reversedHistory = [...history].reverse();

  if (history.length === 0) return null;

  return (
    <div className="match-history">
      <div className="history-list">
        {reversedHistory.map((entry) => (
          <div key={entry.id} className="history-entry">
            <div className="history-header">
              <span className="hand-name">{entry.name}</span>
              {entry.multiplier > 1 && (
                <span className="combo-badge">Combo x{entry.multiplier}</span>
              )}
              <span className="hand-score">+{entry.score} pts</span>
            </div>
            <div className="mini-cards">
              {entry.cards.map((card, idx) => (
                <span key={idx} className={`mini-card suit-${card.suit}`}>
                  {playingCardValueLabels[card.value]}
                  {playingCardSuitLabels[card.suit]}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};