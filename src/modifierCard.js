import { suitShapes } from "./icons.js";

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
        {suitShapes.map((suitShape, i) => (
          <span key={i} className={`suit-${i}`}>{suitShape}</span>
        ))}
      </span>
    )}
    <span className="label">{label}</span>
  </button>
);
