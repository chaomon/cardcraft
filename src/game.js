import { useEffect, useState, useRef } from "preact/hooks"; // Add useState, useRef

import { useGameDispatch, useGameState } from "./gameStore.js";
import { PlayingCard } from "./playingCard";
import { ModifierCard } from "./modifierCard";
import { coordsToIndex, indexToCoords } from "./helpers.js"; // Import coordsToIndex, indexToCoords

export const Game = () => {
  const dispatch = useGameDispatch();
  const state = useGameState();

  const [isAnimating, setIsAnimating] = useState(false);
  const animationTimeoutRef = useRef(null);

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
    let timeout;
    if (state.phase === "modify") {
      timeout = setTimeout(() => dispatch({ type: "modifyCard" }), 500);
    }
    if (state.phase === "score") {
      timeout = setTimeout(() => dispatch({ type: "scoreBoard" }), 500);
    }
    // No longer need a timeout for "deal" here, as "deal" is triggered after "gravity"
    // and "gravity" phase now sets up pendingAnimations which will handle the timing.
    // If state.phase === "deal" and pendingAnimations is empty, it means no sets were found,
    // or animations are already complete, and we should transition to select.
    if (state.phase === "deal" && !state.pendingAnimations.length) {
      // Small delay to ensure state updates propagate if no animations
      timeout = setTimeout(() => dispatch({ type: "dealCards" }), 50);
    }
    if (state.phase === "gravity") {
        // No explicit timeout needed here, gravity reducer prepares animations
        // The animation useEffect will pick it up
    }
    return () => clearTimeout(timeout);
  }, [state.phase, state.pendingAnimations.length]); // Add pendingAnimations.length to dependencies

  return (
    <div>
      <div className="score">Score {state.score}</div>
      <div className="board">
        {state.board.map((playingCard, i) => {
          const cardAnimation = animationMap.current[i];
          let animationProps = {};

          if (cardAnimation) {
            // This card is involved in an animation
            if (cardAnimation.type === 'fall') {
              // Calculate how many grid units it needs to fall
              const fallDistance = cardAnimation.to.row - cardAnimation.from.row;
              animationProps = {
                transformStyle: `translateY(${fallDistance * 100}%)`, // Assuming 100% per grid unit
                animationType: 'fall',
                fromCoords: cardAnimation.from,
                toCoords: cardAnimation.to,
              };
            } else if (cardAnimation.type === 'new') {
              // New card appearing from above
              animationProps = {
                transformStyle: `translateY(-100%)`, // Start above
                animationType: 'new',
                toCoords: cardAnimation.to,
                // The actual card object might be needed for rendering
                // if it's different from the one in state.board[i] during animation
                // For 'new' cards, cardAnimation.card holds the new card data
                // For 'fall' cards, playingCard holds the card data
              };
            }
          }

          return (
            <PlayingCard
              key={i} // Key is the board position index
              suit={playingCard.suit}
              value={playingCard.value}
              selected={i === state.selectedCardOnBoardIndex}
              matched={state.matchedCardIndexes.has(i)}
              onClick={() =>
                !isAnimating &&
                dispatch({ type: "selectCardOnBoard", payload: { index: i } })
              }
              // Pass animation props
              {...animationProps}
              // The actual card data for rendering, either from state.board or from animation data if 'new'
              cardData={cardAnimation?.type === 'new' ? cardAnimation.card : playingCard}
              id={`card-${i}`} // Unique ID for each DOM element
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
