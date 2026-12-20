import { useEffect, useRef } from "preact/hooks";
import { CloseIcon, MusicNoteIcon, SoundOffIcon, SoundOnIcon } from "./icons";

interface AudioPopoverProps {
  musicMuted: boolean;
  sfxMuted: boolean;
  musicVolume: number;
  sfxVolume: number;
  placement?: "top-right" | "welcome";
  onToggleMusic: () => void;
  onToggleSfx: () => void;
  onMusicVolume: (val: number) => void;
  onSfxVolume: (val: number) => void;
  onClose: () => void;
}

export const AudioPopover = ({
  musicMuted,
  sfxMuted,
  musicVolume,
  sfxVolume,
  placement = "top-right",
  onToggleMusic,
  onToggleSfx,
  onMusicVolume,
  onSfxVolume,
  onClose,
}: AudioPopoverProps) => {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (ref.current && target && !ref.current.contains(target) && !target.closest("[data-audio-trigger]")) {
        onClose();
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [onClose]);

  return (
    <div
      ref={ref}
      className={`audio-popover audio-popover-${placement}`}
      role="dialog"
      aria-label="Audio settings"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="audio-popover-header">
        <span>AUDIO</span>
        <button className="audio-close-btn" onClick={onClose} aria-label="Close audio settings">
          <CloseIcon size={14} />
        </button>
      </div>

      <div className="audio-row">
        <button
          className={`audio-toggle-pill ${musicMuted ? "off" : "on"}`}
          onClick={onToggleMusic}
          aria-pressed={!musicMuted}
        >
          <MusicNoteIcon size={15} />
          <span>Music</span>
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={musicMuted ? 0 : musicVolume}
          onInput={(e) => onMusicVolume(parseFloat((e.target as HTMLInputElement).value))}
          aria-label="Music volume"
        />
        <span className="audio-pct">{musicMuted ? "OFF" : `${Math.round(musicVolume * 100)}%`}</span>
      </div>

      <div className="audio-row">
        <button
          className={`audio-toggle-pill ${sfxMuted ? "off" : "on"}`}
          onClick={onToggleSfx}
          aria-pressed={!sfxMuted}
        >
          {sfxMuted ? <SoundOffIcon size={15} /> : <SoundOnIcon size={15} />}
          <span>SFX</span>
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={sfxMuted ? 0 : sfxVolume}
          onInput={(e) => onSfxVolume(parseFloat((e.target as HTMLInputElement).value))}
          aria-label="Sound effects volume"
        />
        <span className="audio-pct">{sfxMuted ? "OFF" : `${Math.round(sfxVolume * 100)}%`}</span>
      </div>
    </div>
  );
};
