import { useMemo } from "preact/hooks";
import { suitShapes } from "./icons.js";
import { animationConfig } from "./animationConfig.js";
import numbersImg from "./assets/numbers.png";

export const PlayingCard = ({
  // Original props
  suit, // Now derived from cardData
  value, // Now derived from cardData
  selected,
  matched,
  // New animation-related props
  transformStyle,
  fallDuration,
  startY,
  animationType,
  cardData, // Contains the actual card {suit, value} and possibly other animation info
  id, // Unique ID for the DOM element for debugging/targeting
  onDragOver,
  onDrop,
  ...buttonProps
}) => {
  const selectedClass = selected ? "selected" : "";
  const matchedClass = matched ? "matched" : ""; // This will likely need animation too, but for now we keep it.

  // Use cardData for rendering, falling back to original suit/value for existing cards not in pendingAnimations
  const displaySuit = cardData ? cardData.suit : suit;
  const displayValue = cardData ? cardData.value : value;

  const animationClass = animationType ? `card--${animationType}` : '';

  const rotation = useMemo(() => (Math.random() * 4 - 2).toFixed(2), []);
  const style = {
    '--card-rot': `${rotation}deg`,
  };

  if (matched) {
    style['--match-color'] = animationConfig.matchHighlightColor;
    style['--match-scale'] = animationConfig.matchZoomScale;
    style.transition = `all ${animationConfig.matchHighlightDuration}ms ease-out`;
  }

  if (animationType === 'fall') {
    style['--fall-duration'] = `${fallDuration || animationConfig.gravityFallDuration}ms`;
    style['--fall-distance'] = transformStyle; // pass the pure numeric value
  } else if (transformStyle) {
    style.transform = `${transformStyle} rotate(${rotation}deg)`;
  }

  const spriteX = (displaySuit / 3) * 100;
  const spriteY = (displayValue / 12) * 100;

  return (
    <button
      id={id} // Add id for easier targeting
      className={`card value-${displayValue} suit-${displaySuit} ${selectedClass} ${matchedClass} ${animationClass}`}
      style={style}
      onDragOver={onDragOver}
      onDrop={onDrop}
      {...buttonProps}
    >
      <div 
        className="value-sprite"
        style={{
          backgroundImage: `url(${numbersImg})`,
          backgroundSize: '400% 1300%',
          backgroundPosition: `${spriteX}% ${spriteY}%`
        }}
      />
      <span className="suit">{suitShapes[displaySuit]}</span>
    </button>
  );
};
