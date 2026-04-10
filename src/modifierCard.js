import { playingCardSuitLabels } from "./constants";

export const ModifierCard = ({
  label,
  title,
  selected,
  type,
  draggable,
  onDragStart,
  ...buttonProps
}) => (
  <button
    className={`card modifier ${selected ? "selected" : ""}`}
    title={title}
    draggable={draggable}
    onDragStart={onDragStart}
    {...buttonProps}
  >
    {type === "rotate-suit" && (
      <span className="suit-corners">
        {playingCardSuitLabels.map((suit, i) => (
          <span className={`suit-${i}`}>{suit}</span>
        ))}
      </span>
    )}
    <span className="label">{label}</span>
  </button>
);
