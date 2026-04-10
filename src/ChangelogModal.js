import { changelogData } from "./changelogData.js";
import { useGameDispatch } from "./gameStore.js";

export const ChangelogModal = () => {
  const dispatch = useGameDispatch();

  return (
    <div
      className="modal-backdrop"
      onClick={() => dispatch({ type: "toggleChangelog" })}
    >
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Changelog</h2>
          <button className="close-button" onClick={() => dispatch({ type: "toggleChangelog" })}>
            ×
          </button>
        </div>
        <div className="modal-body">
          {changelogData.map((weekData, i) => (
            <div key={i} className="changelog-week">
              <h3>{weekData.week}</h3>
              <ul>
                {weekData.updates.map((update, j) => (
                  <li key={j}>{update}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
