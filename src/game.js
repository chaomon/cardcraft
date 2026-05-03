import { useEffect, useState, useRef } from "preact/hooks"; // Add useState, useRef

import { useGameDispatch, useGameState } from "./gameStore.js";
import { PlayingCard } from "./playingCard";
import { ModifierCard } from "./modifierCard";
import { MatchHistory } from "./MatchHistory";
import { ChangelogModal } from "./ChangelogModal";
import { HowToPlayModal } from "./howToPlay";
import { GameOverModal } from "./GameOverModal";
import { StatsModal } from "./StatsModal";
import { coordsToIndex, indexToCoords } from "./helpers.js"; // Import coordsToIndex, indexToCoords
import { animationConfig } from "./animationConfig.js";

export const Game = () => {
  const dispatch = useGameDispatch();
  const state = useGameState();

  console.warn("GAME COMPONENT RENDER:", state.phase, state.pendingAnimations?.length);

  const animationTimeoutRef = useRef(null);

  const [isDevMode, setIsDevMode] = useState(false);
  const [touchDragIndex, setTouchDragIndex] = useState(null);
  const [touchBoardIndex, setTouchBoardIndex] = useState(null);
  const [touchPos, setTouchPos] = useState({ x: 0, y: 0 });
  const [touchStartPos, setTouchStartPos] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('dev') === 'true') {
      setIsDevMode(true);
    }
  }, []);

  // Map pendingAnimations for easier lookup by card index
  // Each animation object in pendingAnimations already contains 'to' (row, col)
  const hasAnims = !!(state.pendingAnimations && state.pendingAnimations.length > 0);
  const animationMap = {};
  if (hasAnims) {
    state.pendingAnimations.forEach(anim => {
      const index = coordsToIndex(anim.to.row, anim.to.col);
      animationMap[index] = anim;
    });
  }

  useEffect(() => {
    // Clear any previous animation timeout
    if (animationTimeoutRef.current) {
      clearTimeout(animationTimeoutRef.current);
    }

    if (hasAnims) {
      // Determine animation duration.
      let animationDuration = 550; // Match CSS duration (0.5s) + small buffer
      if (state.phase === "gravity_animating") {
        let maxFallUnits = 0;
        state.pendingAnimations.forEach(anim => {
          if (anim.type === 'fall' || anim.type === 'new') {
            const distance = anim.to.row - anim.from.row;
            if (distance > maxFallUnits) maxFallUnits = distance;
          }
        });
        animationDuration = (maxFallUnits * animationConfig.gravityFallDurationPerUnit) + 100;
      }

      animationTimeoutRef.current = setTimeout(() => {
        dispatch({ type: "clearAnimations" });
      }, animationDuration);
    }

    return () => {
      if (animationTimeoutRef.current) {
        clearTimeout(animationTimeoutRef.current);
      }
    };
  }, [state.pendingAnimations]); // Watch for changes in pendingAnimations

  // Existing useEffect for game phases
  useEffect(() => {
    console.warn("PHASE EFFECT: Current Phase =", state.phase);
    let timeout;
    if (state.phase === "modify") {
      timeout = setTimeout(() => dispatch({ type: "modifyCard" }), 500);
    } else if (state.phase === "swap") {
      timeout = setTimeout(() => dispatch({ type: "swapCards" }), 300); // Reduced delay before starting swap
    } else if (state.phase === "swap_animating") {
      const hasPendingAnims = !!(state.pendingAnimations && state.pendingAnimations.length > 0);
      if (!hasPendingAnims) {
        console.warn("PHASE EFFECT: No pending animations, scoring board after swap.");
        timeout = setTimeout(() => dispatch({ type: "scoreBoard" }), 10); // Minimal delay
      } else {
        console.warn("PHASE EFFECT: Waiting for swap animations.");
      }
    } else if (state.phase === "score") {
      timeout = setTimeout(() => dispatch({ type: "scoreBoard" }), 300); // Reduced delay before scoring
    } else if (state.phase === "match_animating") {
      console.warn("PHASE EFFECT: Match animating, waiting for glow to finish before gravity.");
      timeout = setTimeout(() => dispatch({ type: "gravity" }), animationConfig.matchHighlightDuration + animationConfig.gravityAnticipationDelay);
    } else if (state.phase === "gravity_animating") {
      const hasPendingAnims = !!(state.pendingAnimations && state.pendingAnimations.length > 0);
      if (!hasPendingAnims) {
        console.warn("PHASE EFFECT: No pending animations, evaluating board after gravity.");
        timeout = setTimeout(() => dispatch({ type: "scoreBoard" }), 10); // Minimal delay
      } else {
        console.warn("PHASE EFFECT: Waiting for gravity animations.");
      }
    } else if (state.phase === "deal") {
      const hasPendingAnims = !!(state.pendingAnimations && state.pendingAnimations.length > 0);
      if (!hasPendingAnims) {
        console.warn("PHASE EFFECT: No pending animations, dealing cards.");
        timeout = setTimeout(() => dispatch({ type: "dealCards" }), 10); // Minimal delay
      } else {
        console.warn("PHASE EFFECT: Waiting for animations before dealing.");
      }
    }
    return () => clearTimeout(timeout);
  }, [state.phase, !!(state.pendingAnimations && state.pendingAnimations.length > 0)]);

  return (
    <div className="global-ui-theme">
      <div className="top-hud-bar">
        <div className="hud-left">
          <div className={`score-patch ${state.mode === 'hard' ? 'hard' : ''}`}>
            {isDevMode && (
              <div className="dev-mode-labels">
                <span className="dev-label-red">DEV</span>
                <span className="dev-label-green">MODE</span>
              </div>
            )}
            <div className="score-label">{state.mode === 'hard' ? 'HARD ' : ''}SCORE</div>
            <div className="score-number">{state.score}</div>
            <div className="best-score-label">
              ⭐ Best {state.mode === 'hard' ? (state.hardHighScore || 0) : (state.highScore || 0)}
            </div>
          </div>
          <div className="turn-postit">
            <div className="turn-label">TURN</div>
            <div className="turn-number">{state.turn}</div>
          </div>
          {state.comboMultiplier > 1 && (
            <div className="multiplier-postit">
              x{state.comboMultiplier}
            </div>
          )}
        </div>

        <div className="hud-right">
          <div className="actions-cardboard">
            <div className="action-buttons-row">
              <button 
                className="action-paper-btn" 
                onClick={() => dispatch({ type: "toggleStats" })}
                title="Statistics"
              >
                <span className="action-icon">📊</span>
              </button>
              <button 
                className="action-paper-btn" 
                onClick={() => dispatch({ type: "toggleChangelog" })}
                title="Changelog"
              >
                <span className="action-icon">📜</span>
              </button>
              <button 
                className="action-paper-btn" 
                onClick={() => dispatch({ type: "toggleHowToPlay" })}
                title="How to Play"
              >
                <span className="action-icon">❓</span>
              </button>
            </div>
            <div className="action-labels-tape">
              <span>STATS</span>
              <span>ITEMS</span>
              <span>HELP</span>
            </div>
          </div>
        </div>
      </div>
      
      <div className="board-container">
        <div className="board">
        <div className="cork-board-bg"></div>
        <div className="preview-overlay">
          <div className="preview-overlay-text">RIVER</div>
        </div>
        {state.previewRow && state.previewRow.map((playingCard, i) => {
          const previewIndex = coordsToIndex(-1, i);
          const cardAnimation = animationMap[previewIndex];
          let animationProps = {};
          if (cardAnimation && cardAnimation.type === 'new') {
            // new card from sky to preview: to.row is -1, from sky is -3
            const fallDistance = cardAnimation.to.row - cardAnimation.from.row;
            animationProps = {
              transformStyle: fallDistance,
              animationType: 'fall',
              fallDuration: fallDistance * animationConfig.gravityFallDurationPerUnit,
            };
          }
          return (
            <PlayingCard
              key={playingCard.id || `preview-${i}`}
              suit={playingCard.suit}
              value={playingCard.value}
              selected={false}
              matched={false}
              cardData={cardAnimation?.type === 'new' ? cardAnimation.card : playingCard}
              disabled={true}
              {...animationProps}
            />
          );
        })}
        {state.board.map((playingCard, i) => {
          const cardAnimation = animationMap[i];
          let animationProps = {};

          if (cardAnimation) {
            // This card is involved in an animation
            if (cardAnimation.type === 'fall' || cardAnimation.type === 'new') {
              const fallDistance = cardAnimation.to.row - cardAnimation.from.row;
              animationProps = {
                transformStyle: fallDistance,
                animationType: 'fall',
                fallDuration: fallDistance * animationConfig.gravityFallDurationPerUnit,
              };
            } else if (cardAnimation.type === 'swap') {
              // Calculate relative offset: (Old Coords - New Coords)
              const swapX = cardAnimation.from.col - cardAnimation.to.col;
              const swapY = cardAnimation.from.row - cardAnimation.to.row;
              
              animationProps = {
                transformStyle: `translate(${swapX * 100}%, ${swapY * 100}%)`,
                animationType: 'swap',
              };
            }
          }

          return (
            <PlayingCard
              key={playingCard.id || i} // Tracks the specific card for smooth animations
              suit={playingCard.suit}
              value={playingCard.value}
              selected={
                i === state.selectedCardOnBoardIndex ||
                i === state.secondSelectedCardOnBoardIndex
              }
              matched={state.matchedCardIndexes.has(i)}
              onTouchStart={(e) => {
                const touch = e.touches[0];
                setTouchBoardIndex(i);
                setTouchStartPos({ x: touch.clientX, y: touch.clientY });
              }}
              onTouchEnd={(e) => {
                if (touchBoardIndex === i) {
                  const touch = e.changedTouches[0];
                  const dx = touch.clientX - touchStartPos.x;
                  const dy = touch.clientY - touchStartPos.y;
                  const isTap = Math.abs(dx) <= 10 && Math.abs(dy) <= 10;
                  if (isTap) {
                    if (e.cancelable) e.preventDefault();
                    if (!hasAnims) {
                      dispatch({ type: "selectCardOnBoard", payload: { index: i } });
                    }
                  }
                  setTouchBoardIndex(null);
                }
              }}
              onClick={(e) => {
                if (isDevMode && e.shiftKey) {
                  dispatch({ type: "devCycleCard", payload: { index: i, prop: "value", direction: 1 } });
                  return;
                }
                if (isDevMode && e.altKey) {
                  dispatch({ type: "devCycleCard", payload: { index: i, prop: "suit", direction: 1 } });
                  return;
                }
                if (isDevMode && (e.metaKey || e.ctrlKey)) {
                  dispatch({ type: "devCycleCard", payload: { index: i, prop: "value", direction: -1 } });
                  return;
                }
                if (!hasAnims) {
                  dispatch({ type: "selectCardOnBoard", payload: { index: i } })
                }
              }}
              // Pass animation props
              {...animationProps}
              // The actual card data for rendering, either from state.board or from animation data if 'new'
              cardData={cardAnimation?.type === 'new' ? cardAnimation.card : playingCard}
              id={playingCard.id || `card-${i}`} // Unique ID for each DOM element
              data-board-index={i}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const modifierIndex = e.dataTransfer.getData('text/plain');
                if (modifierIndex !== '') {
                  dispatch({
                    type: "applyModifierFromDrag",
                    payload: { modifierIndex: parseInt(modifierIndex, 10), boardIndex: i }
                  });
                }
              }}
            />
          );
        })}
      </div>
      <div className="special-gauge-vertical-container">
        <div className="special-gauge-title-tape-vertical">SPECIAL</div>
        <div className="special-gauge-wooden-bg-vertical">
          <div className="special-gauge-wooden-fill-vertical" style={{ height: `${state.specialGauge || 0}%` }}></div>
        </div>
        <div className="special-gauge-markers-vertical">
          <span className="marker-tape-vertical">100%</span>
          <span className="marker-tape-vertical">50%</span>
          <span className="marker-tape-vertical">0%</span>
        </div>
        {state.specialGauge >= 100 && state.phase === "select" && (
          <button 
            className="special-button-wood-vertical"
            onClick={() => dispatch({ type: "activateSpecial" })}
          >
            💥
          </button>
        )}
        {state.phase === "special_active" && (
          <div className="special-active-text-wood-vertical">Select card to destroy</div>
        )}
      </div>
    </div>
    <div className="hand">
        {state.hand.map((modifierCard, i) => (
          <ModifierCard
            key={i}
            title={modifierCard.title}
            label={modifierCard.label}
            type={modifierCard.type}
            selected={i === state.selectedCardInHandIndex}
            draggable={true}
            onDragStart={(e) => {
              e.dataTransfer.setData('text/plain', i);
            }}
            onTouchStart={(e) => {
              // Prevent default to stop scrolling, but wait, if it's passive we might get a warning.
              // Actually React/Preact synthetic events might allow it if not passive.
              const touch = e.touches[0];
              setTouchDragIndex(i);
              setTouchPos({ x: touch.clientX, y: touch.clientY });
              setTouchStartPos({ x: touch.clientX, y: touch.clientY });
            }}
            onTouchMove={(e) => {
              if (touchDragIndex === i) {
                const touch = e.touches[0];
                const dx = touch.clientX - touchStartPos.x;
                const dy = touch.clientY - touchStartPos.y;
                if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
                  if (e.cancelable) {
                    e.preventDefault();
                  }
                }
                setTouchPos({ x: touch.clientX, y: touch.clientY });
              }
            }}
            onTouchEnd={(e) => {
              if (touchDragIndex === i) {
                const touch = e.changedTouches[0];
                const dx = touch.clientX - touchStartPos.x;
                const dy = touch.clientY - touchStartPos.y;
                const isTap = Math.abs(dx) <= 10 && Math.abs(dy) <= 10;

                if (isTap) {
                  if (e.cancelable) e.preventDefault();
                  if (!hasAnims) {
                    dispatch({ type: "selectCardInHand", payload: { index: i } });
                  }
                } else {
                  if (e.cancelable) e.preventDefault();
                  const element = document.elementFromPoint(touch.clientX, touch.clientY);
                  if (element) {
                    const cardElement = element.closest('[data-board-index]');
                    if (cardElement) {
                       const boardIndex = parseInt(cardElement.getAttribute('data-board-index'), 10);
                       if (!isNaN(boardIndex)) {
                         dispatch({
                           type: "applyModifierFromDrag",
                           payload: { modifierIndex: i, boardIndex }
                         });
                       }
                    }
                  }
                }
                setTouchDragIndex(null);
              }
            }}
            onClick={() =>
              !hasAnims &&
              dispatch({ type: "selectCardInHand", payload: { index: i } })
            }
          />
        ))}
      </div>
      {touchDragIndex !== null && state.hand[touchDragIndex] && (
        Math.abs(touchPos.x - touchStartPos.x) > 10 || Math.abs(touchPos.y - touchStartPos.y) > 10
      ) && (
        <div
          style={{
            position: 'fixed',
            left: touchPos.x,
            top: touchPos.y,
            transform: 'translate(-50%, -50%)',
            pointerEvents: 'none',
            zIndex: 1000,
            opacity: 0.8,
          }}
        >
          <ModifierCard
            title={state.hand[touchDragIndex].title}
            label={state.hand[touchDragIndex].label}
            type={state.hand[touchDragIndex].type}
          />
        </div>
      )}
      <MatchHistory />
      <div className="actions">
        <button
          className="quit"
          onClick={() => {
            !hasAnims && dispatch({ type: "quitGame" });
          }}
        >
          Quit
        </button>
      </div>
      {state.isChangelogOpen && <ChangelogModal />}
      {state.isHowToPlayOpen && <HowToPlayModal />}
      <GameOverModal />
      <StatsModal />
    </div>
  );
};
