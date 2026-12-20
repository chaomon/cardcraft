import { changelogData } from "../data/changelogData";
import { HAND_DEFINITIONS, getRuleSet } from "../engine/rules";
import type { GameMode, GameState } from "../engine/types";
import type { PersistedMeta } from "../state/persistence";
import { CloseIcon, HomeIcon, PlayIcon, SkullIcon, TrophyIcon } from "./icons";

interface BackdropProps {
  onClose: () => void;
  title: string;
  badge?: string;
  variant?: "default" | "stats" | "gameover";
  children: preact.ComponentChildren;
  hideClose?: boolean;
}

const ModalShell = ({
  onClose,
  title,
  badge,
  variant = "default",
  children,
  hideClose = false,
}: BackdropProps) => (
  <div className={`modal-backdrop modal-${variant}`} onClick={hideClose ? undefined : onClose}>
    <div
      className="modal-paper"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="modal-header">
        <div className="modal-title-row">
          <h2>{title}</h2>
          {badge && <span className="modal-badge">{badge}</span>}
        </div>
        {!hideClose && (
          <button className="modal-close-btn" onClick={onClose} aria-label="Close modal">
            <CloseIcon size={20} />
          </button>
        )}
      </div>
      <div className="modal-body">{children}</div>
    </div>
  </div>
);

export const HowToPlayModal = ({ mode, onClose }: { mode: GameMode; onClose: () => void }) => {
  const ruleSet = getRuleSet(mode);
  const isHard = mode === "hard";

  return (
    <ModalShell
      title="How to Play"
      badge={isHard ? "HARD MODE" : mode === "daily" ? "DAILY" : undefined}
      onClose={onClose}
    >
      <p>
        Apply modifier tickets from your hand to the <strong>5×5 paper stage</strong> to form 5-card
        poker hands along any <strong>row, column, or diagonal</strong>. Drag and drop directly onto
        a card, or tap a ticket then tap a target card. Hovering previews the new card and glows
        any matching lines!
      </p>

      <div className="rule-callout-grid">
        <div className="rule-chip">
          <strong>Hand Limit</strong>
          <span>{ruleSet.maxHandSize} modifiers</span>
        </div>
        <div className="rule-chip">
          <strong>River Row</strong>
          <span>Next 5 falling cards</span>
        </div>
        <div className="rule-chip">
          <strong>Swap (⇄)</strong>
          <span>Adjacent orthogonal only</span>
        </div>
        <div className="rule-chip">
          <strong>Suit Cycle</strong>
          <span>♠ → ♥ → ♣ → ♦</span>
        </div>
      </div>

      <h3>Poker Hand Ladder</h3>
      <ul className="scoring-list">
        {HAND_DEFINITIONS.map((def) => {
          const disabled = !ruleSet.enabledHands.includes(def.rank);
          return (
            <li key={def.rank} className={disabled ? "disabled" : ""}>
              <span className="hand-col">{def.name}</span>
              <span className="reward-col">+{def.modifierReward} mod</span>
              <span className="gauge-col">+{def.gaugeCharge}%</span>
              <span className="pts-col">{def.score.toLocaleString()}</span>
            </li>
          );
        })}
      </ul>
      <p className="rule-note">
        <strong>Cascade Multiplier:</strong> Clearing multiple lines at once awards{" "}
        <strong>+1 bonus modifier</strong>. Falling cards that trigger new matches chain at{" "}
        <strong>×2, ×3, ×4…</strong>!
      </p>

      <h3>New Mechanics &amp; Strategy</h3>
      <p>
        <strong>Hot-Hand Streak:</strong> Scoring turns in a row builds a heat multiplier (
        <strong>×1.5 → ×2.0 → ×2.5 → ×3.0</strong>). Non-scoring turns reset it; Redraw &amp;
        Crafting preserve it.
        <br />
        <strong>Golden ★ ×2 Tile:</strong> One moving board slot doubles any line matching through
        it!
        <br />
        <strong>Pinned Orders:</strong> Complete the live objective for bonus points + a rare{" "}
        <strong>Golden Ticket</strong> (<strong>★ Wild</strong> stamps any rank &amp; suit;{" "}
        <strong>⧉ Clone</strong> copies a card onto an adjacent neighbor). Full House+ also awards a
        Golden Ticket!
        <br />
        <strong>In-Hand Crafting:</strong> Drag matching tickets together in hand (or tap the{" "}
        <strong>Craft</strong> button) without spending a turn: <em>+1/+1 → +2</em>,{" "}
        <em>opposites → ⇄ Swap</em>, <em>Swap+Swap → ⧉ Clone</em>, <em>+3/+3 or same suits → ★ Wild</em>.
      </p>

      <h3>Special Gauge Tools</h3>
      <p>
        <strong>Redraw (50%):</strong> Replaces your current hand with fresh cards from the fair
        12-card modifier bag without ending your turn.
        <br />
        <strong>Snip (100%):</strong> Destroy any single card on the board to trigger a gravity
        cascade (does not grant a free modifier unless the cascade scores a poker hand). Press{" "}
        <strong>Esc</strong> or click empty desk to cancel.
      </p>
    </ModalShell>
  );
};

export const StatsModal = ({ meta, onClose }: { meta: PersistedMeta; onClose: () => void }) => {
  const dailyScores = Object.values(meta.dailyHighScores);
  const dailyBest = dailyScores.length > 0 ? Math.max(...dailyScores) : 0;

  return (
    <ModalShell title="Statistics" variant="stats" onClose={onClose}>
      <ul className="stats-grid">
        <li>
          <span>Endless Best</span>
          <strong>{meta.normalHighScore.toLocaleString()}</strong>
        </li>
        <li>
          <span>Hard Best</span>
          <strong>{meta.hardHighScore.toLocaleString()}</strong>
        </li>
        <li>
          <span>Daily Best</span>
          <strong>{dailyBest.toLocaleString()}</strong>
        </li>
        <li>
          <span>Best 5-Card Hand</span>
          <strong>{meta.stats.bestHandName || "None"}</strong>
        </li>
        <li>
          <span>Highest Turn</span>
          <strong>{meta.stats.highestScoringTurn.toLocaleString()}</strong>
        </li>
        <li>
          <span>Longest Cascade</span>
          <strong>{meta.stats.longestCombo > 0 ? `×${meta.stats.longestCombo}` : "—"}</strong>
        </li>
        <li>
          <span>Best Hot-Hand Streak</span>
          <strong>{meta.stats.bestStreak > 0 ? `${meta.stats.bestStreak} turns` : "—"}</strong>
        </li>
        <li>
          <span>Orders Completed</span>
          <strong>{(meta.stats.totalOrdersCompleted || 0).toLocaleString()}</strong>
        </li>
        <li>
          <span>Hands Matched</span>
          <strong>{meta.stats.totalHandsMatched.toLocaleString()}</strong>
        </li>
        <li>
          <span>Cards Cleared</span>
          <strong>{meta.stats.totalCardsCleared.toLocaleString()}</strong>
        </li>
        <li>
          <span>Games Played</span>
          <strong>{meta.stats.totalGamesPlayed.toLocaleString()}</strong>
        </li>
      </ul>
    </ModalShell>
  );
};

export const ChangelogModal = ({ onClose }: { onClose: () => void }) => (
  <ModalShell title="Changelog" onClose={onClose}>
    {changelogData.map((section) => (
      <div key={section.week} className="changelog-section">
        <h3>{section.week}</h3>
        <ul>
          {section.updates.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      </div>
    ))}
  </ModalShell>
);

interface GameOverModalProps {
  state: GameState;
  isNewBest: boolean;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}

export const GameOverModal = ({
  state,
  isNewBest,
  onPlayAgain,
  onMainMenu,
}: GameOverModalProps) => (
  <ModalShell
    title="Game Over"
    badge={state.mode === "hard" ? "HARD" : state.mode === "daily" ? "DAILY" : undefined}
    variant="gameover"
    hideClose={true}
    onClose={() => {}}
  >
    <p className="gameover-sub">No modifier cards left and Special Gauge below 100%.</p>

    <div className="gameover-score-card">
      <div className="gameover-score-label">FINAL SCORE</div>
      <div className="gameover-score-val">{state.score.toLocaleString()}</div>
      {isNewBest && (
        <div className="new-best-stamp">
          <TrophyIcon size={14} /> NEW HIGH SCORE
        </div>
      )}
    </div>

    <div className="gameover-stats-row">
      <div>
        <span>Turns</span>
        <strong>{state.turn}</strong>
      </div>
      <div>
        <span>Best Hand</span>
        <strong>{state.runBestHand?.handName || "—"}</strong>
      </div>
      <div>
        <span>Top Cascade</span>
        <strong>{state.runLongestCombo > 0 ? `×${state.runLongestCombo}` : "—"}</strong>
      </div>
      <div>
        <span>Best Streak</span>
        <strong>{state.runMaxStreak > 0 ? `${state.runMaxStreak}` : "—"}</strong>
      </div>
      <div>
        <span>Orders</span>
        <strong>{state.runOrdersCompleted}</strong>
      </div>
    </div>

    <div className="gameover-actions">
      <button
        className={`paper-btn ${state.mode === "hard" ? "hard-btn" : "primary-btn"}`}
        onClick={onPlayAgain}
      >
        {state.mode === "hard" ? <SkullIcon size={18} /> : <PlayIcon size={18} />}
        <span>Play Again</span>
      </button>
      <button className="paper-btn secondary-btn" onClick={onMainMenu}>
        <HomeIcon size={18} />
        <span>Main Menu</span>
      </button>
    </div>
  </ModalShell>
);
