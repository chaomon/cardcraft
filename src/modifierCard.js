import { playingCardSuitLabels } from "./constants";

export const ModifierCard = ({
  label,
  title,
  selected,
  type,
  ...buttonProps
}) => (
  <button
    className={`card modifier ${selected ? "selected" : ""}`}
    title={title}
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
