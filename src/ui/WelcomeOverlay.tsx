import type { GameMode, GameState } from "../engine/types";
import { getDailySeedLabel } from "../engine/rng";
import type { PersistedMeta } from "../state/persistence";
import {
  CalendarIcon,
  HelpIcon,
  LogIcon,
  PlayIcon,
  SkullIcon,
  SoundOffIcon,
  SoundOnIcon,
  StatsIcon,
  TrophyIcon,
} from "./icons";

interface WelcomeOverlayProps {
  meta: PersistedMeta;
  savedRun: GameState | null;
  allMuted: boolean;
  onStartMode: (mode: GameMode) => void;
  onResume: () => void;
  onToggleAudioPopover: () => void;
  onOpenModal: (modal: "stats" | "help" | "changelog") => void;
}

export const WelcomeOverlay = ({
  meta,
  savedRun,
  allMuted,
  onStartMode,
  onResume,
  onToggleAudioPopover,
  onOpenModal,
}: WelcomeOverlayProps) => {
  const dailyKey = getDailySeedLabel();
  const dailyBest = meta.dailyHighScores[dailyKey] ?? 0;

  return (
    <div className="welcome-overlay">
      <div className="welcome-card">
        <div className="welcome-corner-layer layer-sage" aria-hidden="true" />
        <div className="welcome-corner-layer layer-terra" aria-hidden="true" />

        <div className="welcome-logo-group">
          <div className="welcome-suit-row" aria-hidden="true">
            <span className="suit-chip s0">♠</span>
            <span className="suit-chip s1">♥</span>
            <span className="suit-chip s2">♣</span>
            <span className="suit-chip s3">♦</span>
          </div>
          <h1 className="welcome-title">CardCraft</h1>
          <p className="welcome-subtitle">
            5×5 Paper-Craft Poker Grid Puzzle
          </p>
        </div>

        <div className="welcome-buttons">
          {savedRun && (
            <button className="paper-btn resume-btn" onClick={onResume}>
              <PlayIcon size={18} />
              <span>
                Resume {savedRun.mode === "daily" ? "Daily" : savedRun.mode === "hard" ? "Hard" : "Run"}
              </span>
              <span className="btn-meta">
                T{savedRun.turn} · {savedRun.score.toLocaleString()}
              </span>
            </button>
          )}

          <button className="paper-btn primary-btn" onClick={() => onStartMode("normal")}>
            <PlayIcon size={18} />
            <span>Endless Mode</span>
            {meta.normalHighScore > 0 && (
              <span className="btn-meta">
                <TrophyIcon size={13} /> {meta.normalHighScore.toLocaleString()}
              </span>
            )}
          </button>

          <button className="paper-btn hard-btn" onClick={() => onStartMode("hard")}>
            <SkullIcon size={18} />
            <span>Hard Mode</span>
            {meta.hardHighScore > 0 && (
              <span className="btn-meta">
                <TrophyIcon size={13} /> {meta.hardHighScore.toLocaleString()}
              </span>
            )}
          </button>

          <button className="paper-btn daily-btn" onClick={() => onStartMode("daily")}>
            <CalendarIcon size={18} />
            <span>Daily Challenge</span>
            <span className="btn-meta">
              {dailyBest > 0 ? `Best ${dailyBest.toLocaleString()}` : dailyKey.slice(6)}
            </span>
          </button>
        </div>

        <div className="welcome-footer-actions">
          <button className="mini-paper-btn" onClick={() => onOpenModal("stats")} title="Statistics" aria-label="Statistics">
            <StatsIcon size={18} />
            <span>Stats</span>
          </button>
          <button className="mini-paper-btn" onClick={() => onOpenModal("help")} title="How to Play" aria-label="How to Play">
            <HelpIcon size={18} />
            <span>Rules</span>
          </button>
          <button className="mini-paper-btn" onClick={() => onOpenModal("changelog")} title="Changelog" aria-label="Changelog">
            <LogIcon size={18} />
            <span>Log</span>
          </button>
          <button
            className="mini-paper-btn"
            data-audio-trigger="true"
            onClick={onToggleAudioPopover}
            title="Audio Settings"
            aria-label="Audio Settings"
          >
            {allMuted ? <SoundOffIcon size={18} /> : <SoundOnIcon size={18} />}
            <span>{allMuted ? "Muted" : "Audio"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
