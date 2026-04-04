import { useEffect, useState, useRef } from "preact/hooks"; // Add useState, useRef

import { useGameDispatch, useGameState } from "./gameStore.js";
import { PlayingCard } from "./playingCard";
import { ModifierCard } from "./modifierCard";
import { coordsToIndex, indexToCoords } from "./helpers.js"; // Import coordsToIndex, indexToCoords

export const Game = () => {
  const dispatch = useGameDispatch();
  const state = useGameState();

  console.warn("GAME COMPONENT RENDER:", state.phase, state.pendingAnimations?.length);

  const [isAnimating, setIsAnimating] = useState(false);
  const animationTimeoutRef = useRef(null);

  const [isDevMode, setIsDevMode] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('dev') === 'true') {
      setIsDevMode(true);
    }
  }, []);

  // Map pendingAnimations for easier lookup by card index
  // Each animation object in pendingAnimations already contains 'to' (row, col)
  const animationMap = useRef({});

  useEffect(() => {
    // Clear any previous animation timeout
    if (animationTimeoutRef.current) {
      clearTimeout(animationTimeoutRef.current);
    }

    if (state.pendingAnimations && state.pendingAnimations.length > 0) {
      setIsAnimating(true);
      // Rebuild animationMap
      animationMap.current = {};
      state.pendingAnimations.forEach(anim => {
        const index = coordsToIndex(anim.to.row, anim.to.col);
        animationMap.current[index] = anim;
      });


      // Determine animation duration.
      // For now, a fixed duration. Will need to be more precise later.
      const animationDuration = 700; // e.g., 500ms fall + 200ms for new appearance

      animationTimeoutRef.current = setTimeout(() => {
        dispatch({ type: "clearAnimations" });
        setIsAnimating(false);
        animationMap.current = {}; // Clear map after dispatch
      }, animationDuration);
    } else if (isAnimating) { // If animations just finished (pendingAnimations became empty)
      setIsAnimating(false);
      animationMap.current = {}; // Clear map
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
      timeout = setTimeout(() => dispatch({ type: "swapCards" }), 500);
    } else if (state.phase === "swap_animating") {
      // Wait for the animation (700ms) plus a tiny buffer before scoring
      timeout = setTimeout(() => dispatch({ type: "scoreBoard" }), 750);
    } else if (state.phase === "score") {
      timeout = setTimeout(() => dispatch({ type: "scoreBoard" }), 500);
    } else if (state.phase === "gravity") {
      console.error("PHASE EFFECT: TRIGGERING GRAVITY ACTION");
      timeout = setTimeout(() => dispatch({ type: "gravity" }), 100);
    } else if (state.phase === "deal") {
      const hasPendingAnims = !!(state.pendingAnimations && state.pendingAnimations.length > 0);
      if (!hasPendingAnims) {
        console.warn("PHASE EFFECT: No pending animations, dealing cards.");
        timeout = setTimeout(() => dispatch({ type: "dealCards" }), 50);
      } else {
        console.warn("PHASE EFFECT: Waiting for animations before dealing.");
      }
    }
    return () => clearTimeout(timeout);
  }, [state.phase, !!(state.pendingAnimations && state.pendingAnimations.length > 0)]);

  return (
    <div>
      {isDevMode && (
        <div style={{ position: "absolute", top: 10, left: 10, background: "red", color: "white", padding: "4px 8px", fontWeight: "bold", borderRadius: "4px", zIndex: 1000 }}>
          DEV MODE ACTIVE
        </div>
      )}
      <div className="score">Score {state.score}</div>
      <div className="board">
        {state.board.map((playingCard, i) => {
          const cardAnimation = animationMap.current[i];
          let animationProps = {};

          if (cardAnimation) {
            // This card is involved in an animation
            if (cardAnimation.type === 'fall') {
              // Calculate relative offset: (Old Row - New Row)
              // If it moved from Row 0 to Row 2, distance is -2.
              const fallDistance = cardAnimation.from.row - cardAnimation.to.row;
              animationProps = {
                transformStyle: `translateY(${fallDistance * 100}%)`,
                animationType: 'fall',
              };
            } else if (cardAnimation.type === 'new') {
              // New cards always come from above the board
              animationProps = {
                transformStyle: `translateY(-500%)`, // Start well above the 5x5 grid
                animationType: 'new',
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
                if (!isAnimating) {
                  dispatch({ type: "selectCardOnBoard", payload: { index: i } })
                }
              }}
              // Pass animation props
              {...animationProps}
              // The actual card data for rendering, either from state.board or from animation data if 'new'
              cardData={cardAnimation?.type === 'new' ? cardAnimation.card : playingCard}
              id={playingCard.id || `card-${i}`} // Unique ID for each DOM element
            />
          );
        })}
      </div>
      <div className="hand">
        {state.hand.map((modifierCard, i) => (
          <ModifierCard
            key={i}
            title={modifierCard.title}
            label={modifierCard.label}
            type={modifierCard.type}
            selected={i === state.selectedCardInHandIndex}
            onClick={() =>
              !isAnimating &&
              dispatch({ type: "selectCardInHand", payload: { index: i } })
            }
          />
        ))}
      </div>
      <div className="actions">
        <button
          className="quit"
          onClick={() => {
            !isAnimating && dispatch({ type: "quitGame" });
          }}
        >
          Quit
        </button>
      </div>
    </div>
  );
};
