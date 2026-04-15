import { useGameState } from "./gameStore.js";
import { suitShapes } from "./icons.js";
import numbersImg from "./assets/numbers.png";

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
              {entry.cards.map((card, idx) => {
                const spriteX = (card.suit / 3) * 100;
                const spriteY = (card.value / 12) * 100;
                return (
                  <span key={idx} className={`mini-card suit-${card.suit}`}>
                    <div 
                      style={{
                        width: '12px',
                        height: '12px',
                        backgroundImage: `url(${numbersImg})`,
                        backgroundSize: '400% 1300%',
                        backgroundPosition: `${spriteX}% ${spriteY}%`,
                        backgroundRepeat: 'no-repeat'
                      }}
                    />
                    <span className="suit-icon">{suitShapes[card.suit]}</span>
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};