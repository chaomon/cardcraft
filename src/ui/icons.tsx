interface IconProps {
  size?: number;
  className?: string;
}

export const TrophyIcon = ({ size = 18, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" />
    <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
  </svg>
);

export const StatsIcon = ({ size = 20, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 20h16" />
    <rect x="5" y="12" width="3.5" height="8" rx="1" />
    <rect x="10.25" y="7" width="3.5" height="13" rx="1" />
    <rect x="15.5" y="4" width="3.5" height="16" rx="1" />
  </svg>
);

export const HelpIcon = ({ size = 20, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.2a2.6 2.6 0 1 1 3.9 2.3c-.9.5-1.4 1.1-1.4 2.2v.3" />
    <circle cx="12" cy="17.2" r="0.6" fill="currentColor" />
  </svg>
);

export const LogIcon = ({ size = 20, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M6 4h11a2 2 0 0 1 2 2v13a1 1 0 0 1-1.5.86L15 18.5l-2.5 1.36L10 18.5l-2.5 1.36L5 18.5V6a2 2 0 0 1 1-1.73" />
    <path d="M9 9h6M9 13h4" />
  </svg>
);

export const SoundOnIcon = ({ size = 20, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M11 5 6 9H3v6h3l5 4V5Z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M18.8 5.5a9 9 0 0 1 0 13" />
  </svg>
);

export const SoundOffIcon = ({ size = 20, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M11 5 6 9H3v6h3l5 4V5Z" />
    <path d="m16 9 5 6M21 9l-5 6" />
  </svg>
);

export const MusicNoteIcon = ({ size = 18, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M9 18V6l11-2v12" />
    <circle cx="6" cy="18" r="3" />
    <circle cx="17" cy="16" r="3" />
  </svg>
);

export const ScissorsIcon = ({ size = 20, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="6.5" cy="7" r="2.7" />
    <circle cx="6.5" cy="17" r="2.7" />
    <path d="M8.8 8.4 20 18M8.8 15.6 20 6" />
  </svg>
);

export const RedrawIcon = ({ size = 20, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M20 11A8 8 0 0 0 6.3 5.3L4 8" />
    <path d="M4 3v5h5" />
    <path d="M4 13a8 8 0 0 0 13.7 5.7L20 16" />
    <path d="M20 21v-5h-5" />
  </svg>
);

export const HomeIcon = ({ size = 20, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 9.5V20h14V9.5" />
  </svg>
);

export const CloseIcon = ({ size = 22, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className={className}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const SkullIcon = ({ size = 18, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 3a7.5 7.5 0 0 0-5.5 12.6V19a1.5 1.5 0 0 0 1.5 1.5h8a1.5 1.5 0 0 0 1.5-1.5v-3.4A7.5 7.5 0 0 0 12 3Z" />
    <circle cx="9.2" cy="11.4" r="1.4" fill="currentColor" />
    <circle cx="14.8" cy="11.4" r="1.4" fill="currentColor" />
    <path d="M10.5 17v3M13.5 17v3" />
  </svg>
);

export const CalendarIcon = ({ size = 18, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M8 3v4M16 3v4M3 10h18" />
    <path d="m9.5 15 1.7 1.7 3.6-3.6" />
  </svg>
);

export const ReceiptIcon = ({ size = 18, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M5 3h14v18l-2.3-1.4-2.3 1.4-2.4-1.4L9.6 21l-2.3-1.4L5 21V3Z" />
    <path d="M8.5 8h7M8.5 12h7M8.5 16h4" />
  </svg>
);

export const PlayIcon = ({ size = 18, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M7 5.2a1 1 0 0 1 1.5-.86l10.6 6.8a1 1 0 0 1 0 1.72l-10.6 6.8A1 1 0 0 1 7 18.8V5.2Z" />
  </svg>
);

export const SuitPipIcon = ({ suit, size = 12 }: { suit: 0 | 1 | 2 | 3; size?: number }) => {
  const colors = ["#3B2D4E", "#D64D4D", "#427D4E", "#26788A"];
  return (
    <span style={{ color: colors[suit], fontSize: `${size}px`, lineHeight: 1, fontWeight: 900 }}>
      {["♠", "♥", "♣", "♦"][suit]}
    </span>
  );
};

export const FlameIcon = ({ size = 14, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12.5 2.2c.4 3.4-1.3 5.2-2.6 6.8-1.4 1.6-2.4 3.2-2.4 5.4A4.5 4.5 0 0 0 12 19a4.5 4.5 0 0 0 4.5-4.6c0-1.6-.7-3-1.7-4.1.2 1.6-.6 2.6-1.4 3-.4-.9-.2-2.2.3-3.4.5-1.3 1.4-2.9.6-5.2a8.4 8.4 0 0 1-1.8-2.5Z" />
  </svg>
);

export const StarIcon = ({ size = 14, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="m12 2.4 2.9 6 6.6.9-4.8 4.6 1.2 6.6L12 17.3l-5.9 3.2 1.2-6.6-4.8-4.6 6.6-.9L12 2.4Z" />
  </svg>
);

export const SparkleIcon = ({ size = 14, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 2 14.3 9.7 22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3L12 2Z" />
  </svg>
);
