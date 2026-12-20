import { formatCardShort } from "../engine/rules";
import type { GameState, MovePreview } from "../engine/types";
import type { InteractionMode, SelectionSnapshot } from "../scene/TabletopDirector";
import {
  CloseIcon,
  HelpIcon,
  HomeIcon,
  LogIcon,
  ReceiptIcon,
  RedrawIcon,
  ScissorsIcon,
  SoundOffIcon,
  SoundOnIcon,
  StatsIcon,
  SuitPipIcon,
  TrophyIcon,
} from "./icons";
import { RANK_LABELS } from "../engine/rules";

interface HudOverlayProps {
  state: GameState;
  displayScore: number;
  displayGauge: number;
  bestScore: number;
  activeWave: number;
  isAnimating: boolean;
  isDevMode: boolean;
  allMuted: boolean;
  selection: SelectionSnapshot;
  hoverPreview: MovePreview | null;
  historyOpen: boolean;
  onToggleHistory: () => void;
  onToggleAudioPopover: () => void;
  onOpenModal: (modal: "stats" | "help" | "changelog") => void;
  onQuitToMenu: () => void;
  onSetInteractionMode: (mode: InteractionMode) => void;
  onCancelSelection: () => void;
  onTriggerRedraw: () => void;
}

export const HudOverlay = ({
  state,
  displayScore,
  displayGauge,
  bestScore,
  activeWave,
  isAnimating,
  isDevMode,
  allMuted,
  selection,
  hoverPreview,
  historyOpen,
  onToggleHistory,
  onToggleAudioPopover,
  onOpenModal,
  onQuitToMenu,
  onSetInteractionMode,
  onCancelSelection,
  onTriggerRedraw,
}: HudOverlayProps) => {
  const isHard = state.mode === "hard";
  const isDaily = state.mode === "daily";
  const canRedraw = !isAnimating && !state.isGameOver && displayGauge >= 50 && state.hand.length > 0;
  const canSnip = !isAnimating && !state.isGameOver && displayGauge >= 100;
  const selectedMod =
    selection.selectedModifierIndex !== null ? state.hand[selection.selectedModifierIndex] : null;

  let promptContent: preact.JSX.Element | null = null;
  if (selection.interactionMode === "snip") {
    promptContent = (
      <div className="context-pill snip-pill">
        <ScissorsIcon size={15} />
        <span>Tap any board card to snip</span>
        <button className="pill-cancel" onClick={onCancelSelection} aria-label="Cancel snip">
          <CloseIcon size={14} />
        </button>
      </div>
    );
  } else if (hoverPreview && hoverPreview.matchedLines.length > 0) {
    const names = Array.from(new Set(hoverPreview.matchedLines.map((l) => l.handName))).join(" + ");
    promptContent = (
      <div className="context-pill match-pill">
        <strong>{names}!</strong>
        <span>+{hoverPreview.totalScore.toLocaleString()}</span>
        {hoverPreview.estimatedModifierGain > 0 && (
          <span className="pill-mod">+{hoverPreview.estimatedModifierGain} mod</span>
        )}
      </div>
    );
  } else if (selectedMod?.category === "swap") {
    promptContent = (
      <div className="context-pill swap-pill">
        <span>
          {selection.swapFirstIndex === null
            ? "Swap: tap first board card"
            : "Swap: tap a cyan neighbor"}
        </span>
        <button className="pill-cancel" onClick={onCancelSelection} aria-label="Cancel swap">
          <CloseIcon size={14} />
        </button>
      </div>
    );
  } else if (selectedMod && hoverPreview?.previewCard) {
    promptContent = (
      <div className="context-pill info-pill">
        <span>
          {selectedMod.label} → <strong>{formatCardShort(hoverPreview.previewCard)}</strong>
        </span>
      </div>
    );
  } else if (selectedMod) {
    promptContent = (
      <div className="context-pill info-pill">
        <span>
          {selectedMod.title} — tap or drop on a card
        </span>
        <button className="pill-cancel" onClick={onCancelSelection} aria-label="Cancel selection">
          <CloseIcon size={14} />
        </button>
      </div>
    );
  }

  const historyEntries = state.matchHistory.slice().reverse();

  return (
    <div className={`hud-root ${isHard ? "mode-hard" : isDaily ? "mode-daily" : ""}`}>
      {/* TOP BAR */}
      <header className="top-hud">
        <div className="hud-score-cluster">
          <div className={`ribbon-banner score-ribbon ${isHard ? "hard" : isDaily ? "daily" : ""}`}>
            <div className="ribbon-inner">
              {isDevMode && <span className="dev-badge">DEV</span>}
              <div className="score-patch-label">
                {isHard ? "HARD" : isDaily ? "DAILY" : "SCORE"}
              </div>
              <div className="score-patch-value">{displayScore.toLocaleString()}</div>
              <div className="score-patch-best">
                <TrophyIcon size={11} />
                <span>{bestScore.toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className={`ribbon-banner turn-ribbon ${isHard ? "hard" : ""}`}>
            <div className="ribbon-inner">
              <span className="turn-postit-label">TURN</span>
              <span className="turn-postit-value">{state.turn}</span>
            </div>
          </div>

          {activeWave > 1 && <div className="combo-stamp">×{activeWave}</div>}
        </div>

        <nav className="actions-paper-stack" aria-label="Game actions">
          <button
            className="hud-icon-btn"
            data-audio-trigger="true"
            onClick={onToggleAudioPopover}
            title="Audio Settings"
            aria-label="Audio Settings"
          >
            {allMuted ? <SoundOffIcon size={18} /> : <SoundOnIcon size={18} />}
            <span>{allMuted ? "MUTE" : "AUDIO"}</span>
          </button>
          <button
            className="hud-icon-btn"
            onClick={() => onOpenModal("stats")}
            title="Statistics"
            aria-label="Statistics"
          >
            <StatsIcon size={18} />
            <span>STATS</span>
          </button>
          <button
            className="hud-icon-btn"
            onClick={() => onOpenModal("help")}
            title="How to Play"
            aria-label="How to Play"
          >
            <HelpIcon size={18} />
            <span>HELP</span>
          </button>
          <button
            className="hud-icon-btn"
            onClick={() => onOpenModal("changelog")}
            title="Changelog"
            aria-label="Changelog"
          >
            <LogIcon size={18} />
            <span>LOG</span>
          </button>
          <button
            className="hud-icon-btn"
            onClick={onQuitToMenu}
            title="Main Menu (Progress Saved)"
            aria-label="Main Menu"
          >
            <HomeIcon size={18} />
            <span>MENU</span>
          </button>
        </nav>
      </header>

      {/* CONTEXTUAL PROMPT / LIVE PREVIEW */}
      {promptContent && <div className="context-pill-slot">{promptContent}</div>}

      {/* SPECIAL GAUGE & CRAFT TOOLS */}
      <aside className="special-dock" aria-label="Special gauge and tools">
        <div className="special-title">GAUGE</div>
        <div className="special-track">
          <div
            className={`special-fill ${displayGauge >= 100 ? "ready" : displayGauge >= 50 ? "half" : ""}`}
            style={{ "--gauge-pct": `${Math.min(100, Math.max(0, displayGauge))}%` } as Record<string, string>}
          />
          <span className="gauge-tick tick-100">100</span>
          <span className="gauge-tick tick-50">50</span>
        </div>
        <div className="special-tools">
          <button
            className={`tool-btn redraw-btn ${canRedraw ? "available" : ""}`}
            disabled={!canRedraw}
            onClick={onTriggerRedraw}
            title="Redraw Hand (50% Gauge)"
          >
            <RedrawIcon size={17} />
            <span className="tool-label">50%</span>
          </button>
          <button
            className={`tool-btn snip-btn ${canSnip ? "available" : ""} ${selection.interactionMode === "snip" ? "active" : ""}`}
            disabled={!canSnip && selection.interactionMode !== "snip"}
            onClick={() =>
              onSetInteractionMode(selection.interactionMode === "snip" ? "normal" : "snip")
            }
            title="Snip Any Card (100% Gauge)"
          >
            <ScissorsIcon size={17} />
            <span className="tool-label">
              {selection.interactionMode === "snip" ? "ESC" : "100%"}
            </span>
          </button>
        </div>
      </aside>

      {/* COLLAPSIBLE MATCH HISTORY RECEIPT */}
      <div className="history-anchor">
        <button
          className={`history-toggle-btn ${historyOpen ? "open" : ""}`}
          onClick={onToggleHistory}
          aria-expanded={historyOpen}
          title="Recent Hands"
        >
          <ReceiptIcon size={16} />
          <span>{state.matchHistory.length}</span>
        </button>

        {historyOpen && (
          <div className="history-receipt" role="region" aria-label="Match History">
            <div className="receipt-header">
              <span>RECENT HANDS</span>
              <button className="receipt-close" onClick={onToggleHistory} aria-label="Close history">
                <CloseIcon size={14} />
              </button>
            </div>
            {historyEntries.length === 0 ? (
              <p className="receipt-empty">Match a 5-card line to start your receipt.</p>
            ) : (
              <div className="receipt-list">
                {historyEntries.map((entry) => (
                  <div key={entry.id} className="receipt-entry">
                    <div className="receipt-entry-top">
                      <strong>{entry.handName}</strong>
                      {entry.multiplier > 1 && (
                        <span className="receipt-combo">×{entry.multiplier}</span>
                      )}
                      <span className="receipt-pts">+{entry.score.toLocaleString()}</span>
                    </div>
                    <div className="receipt-cards">
                      {entry.cards.map((card) => (
                        <span key={card.id} className={`mini-card-pill suit-${card.suit}`}>
                          {RANK_LABELS[card.rank]}
                          <SuitPipIcon suit={card.suit} size={11} />
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
