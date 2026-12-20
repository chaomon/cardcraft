import type { ScreenCallout } from "../scene/TabletopDirector";

interface FloatingCalloutsProps {
  callouts: ScreenCallout[];
}

export const FloatingCallouts = ({ callouts }: FloatingCalloutsProps) => {
  if (callouts.length === 0) return null;

  return (
    <div className="callouts-layer" aria-hidden="true">
      {callouts.map((c) => (
        <div
          key={c.id}
          className={`score-callout ${c.isBig ? "big" : ""}`}
          style={{
            left: `${Math.max(80, Math.min(window.innerWidth - 80, c.screenX))}px`,
            top: `${Math.max(90, Math.min(window.innerHeight - 120, c.screenY))}px`,
          }}
        >
          <div className="callout-title">
            {c.wave > 1 ? `×${c.wave} ` : ""}
            {c.title}
          </div>
          <div className="callout-score">+{c.score.toLocaleString()}</div>
        </div>
      ))}
    </div>
  );
};
