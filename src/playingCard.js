import {
  playingCardSuitEmojiLabels,
  playingCardValueLabels,
} from "./constants";

export const PlayingCard = ({
  suit,
  value,
  selected,
  matched,
  ...buttonProps
}) => {
  const selectedClass = selected ? "selected" : "";
  const matchedClass = matched ? "matched" : "";
  return (
    <button
      className={`card value-${value} suit-${suit} ${selectedClass} ${matchedClass}`}
      {...buttonProps}
    >
      <span className="value">{playingCardValueLabels[value]}</span>
      <span className="suit">{playingCardSuitEmojiLabels[suit]}</span>
    </button>
  );
};
