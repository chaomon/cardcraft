export interface ChangelogWeek {
  week: string;
  updates: string[];
}

export const changelogData: ChangelogWeek[] = [
  {
    week: "CardCraft v2.3 — Option B Suit Tickets & Strategy Pack",
    updates: [
      "Redesigned Suit Rotation tickets with Option B (horizontal 4-suit window + large directional arrow, Teal Next / Indigo Prev) and added a colored suit-cycle indicator in the selection pill.",
      "Added Hot-Hand Streak Heat (×1.0 → ×3.0 across consecutive scoring turns, preserved on Redraw & Crafting).",
      "Added a moving Golden ★ ×2 Star Bonus Tile on the 5×5 stage that doubles any line scoring through it.",
      "Added Pinned Paper Orders (live mini-objectives awarding bonus points and Golden Tickets, or +35% gauge if hand is full).",
      "Added rare Golden Tickets: ★ Wild Stamp (matches any rank & suit with exact O(1) poker evaluation) and ⧉ Clone (copies a card onto an adjacent neighbor). Full House+ also upgrades your first reward into a Golden Ticket!",
      "Added In-Hand Ticket Crafting / Fusion (drag compatible tickets together or tap the one-tap Craft button inside the selection pill without ending your turn).",
    ],
  },
  {
    week: "CardCraft v2.2 — Relaxing Music, Tactile SFX & Split-Screen Fix",
    updates: [
      "Added a relaxing procedural background soundtrack: warm felt piano, airy acoustic pad, and sparse kalimba motifs in sunlit F Major 9 (and a mellow D Dorian nocturne in Hard Mode).",
      "Upgraded all sound effects with a shared wooden-studio room reverb, stereo panning, F-pentatonic harmonically locked chimes, cardstock flip snaps, twin silk swap swishes, two-stage scissors + paper tear Snip, and riffle-shuffle Redraw.",
      "Added a compact Cut-Paper Audio popover with independent Music and SFX toggles and volume sliders.",
      "Fixed modifier ticket overlap on foldable split-screen and short mobile viewports by switching camera framing to exact measured DOM safe-area insets.",
    ],
  },
  {
    week: "CardCraft v2.1 — Cut-Paper Diorama Redesign",
    updates: [
      "Replaced corkboard, Post-it notes, washi tape, and cardboard with a cohesive Cut-Paper Diorama (Storybook Pop-Up) theme.",
      "Built a dynamic 3-layer scalloped construction-paper shadowbox stage (sage, terracotta, buttercream) with Midnight Fairytale lighting for Hard Mode.",
      "Upgraded playing cards to extruded rounded cardstock with physically recessed 3-layer die-cut windows and pop-up matte gouache 4-color suit emblems.",
      "Redesigned modifiers as distinct horizontal scalloped die-cut craft admission tickets with embossed symbols and clear suit-cycle / adjacent-swap icons.",
      "Added a folded buttercream paper River ledge, stitched swallowtail Score/Turn ribbon banners, stacked 3-layer pressable action buttons, and a chamfered papercraft barometer Special Gauge.",
    ],
  },
  {
    week: "CardCraft v2 — December 2026",
    updates: [
      "Complete ground-up refactor: migrated from preact-cli to Vite + TypeScript + Vitest.",
      "Pure deterministic headless game engine with seeded PRNG and Roguelike-ready RuleSet/Perk architecture.",
      "Brand-new Three.js 3D Paper-Craft Tabletop: extruded cardstock meshes, HiDPI procedural front/back textures, walnut-framed corkboard, brass pushpins, washi tape, and dynamic soft cast shadows.",
      "Unified pointer drag-and-drop and click controls with live hover rank/suit previews and glowing poker-hand line highlights.",
      "Paper-confetti particle bursts, 3D card flips, arched swaps, smooth gravity cascades, and procedural Web Audio foley.",
      "Expanded poker hand ladder: added Three of a Kind (150 pts), Five of a Kind (8,000 pts), and Flush Five (15,000 pts).",
      "Rebalanced economy: fair 12-card modifier bag, tier-scaled modifier rewards (+1 to +3, +1 cross-match bonus), and tier-based Special Gauge charging.",
      "New Redraw (50% gauge) Special Tool alongside Snip (100% gauge), with cancel support and clutch survival before Game Over.",
      "Enforced strict orthogonal adjacent Swap with glowing valid-neighbor highlights.",
      "Added Daily Seeded Challenge mode and Resume Run persistence with automatic v1 high-score migration.",
      "Responsive desktop and mobile portrait layouts with custom SVG iconography and collapsible ripped-receipt Match History.",
    ],
  },
  {
    week: "Week of May 4th, 2026",
    updates: [
      "Replaced the procedural noise-based cork background with a high-quality custom cork texture.",
      "Major HUD Redesign: Overhauled the game interface with a new 'Paper-Craft' Top HUD bar.",
      "Redesigned Score and Turn indicators with improved 'Patch' and 'Post-it' aesthetics.",
      "New 'Actions Cardboard' container for Statistics, Changelog, and How to Play buttons.",
      "Special Gauge overhaul: Moved to a vertical wooden gauge on the side of the board with a new physical button.",
      "Integrated 'Dev Mode' indicators directly into the HUD for better visibility during development.",
      "Fixed the Special Gauge rendering by adding missing vertical layout CSS classes.",
      "Refactored agent system instructions and moved them to AGENTS.md for better clarity.",
    ],
  },
  {
    week: "Week of April 27th, 2026",
    updates: [
      "Updated project README to accurately reflect current game features, scoring, and mechanics.",
    ],
  },
  {
    week: "Week of April 13th, 2026",
    updates: [
      "Added a Special Gauge that fills as you score points. Once full, activate it to destroy any card on the board.",
      "Added 'Hard Mode': disable 'Two Pair' and reduce maximum hand size to 5 for an increased challenge.",
      "Hard Mode button and HUD now feature an intimidating 'Dark Mode' theme with skull icons.",
      "Updated 'How to Play' to dynamically reflect current game mode rules.",
      "Track and display 'Hard Mode' high scores separately from normal mode.",
      "Refined gravity animation and added smooth acceleration and deceleration.",
      "Fixed tap functionality for playing modifiers on mobile devices alongside drag-and-drop.",
      "Added a cork board style background specifically for the active 5x5 play area.",
      "Replaced font-based playing card numbers with a custom numbers sprite sheet.",
      "Replaced SVG card suits with custom hand-drawn PNG images.",
    ],
  },
  {
    week: "Week of April 6th, 2026",
    updates: [
      "Added 'Preview Row' functionality to show the next 5 cards before they enter the board.",
      "Overhauled the UI to a new 'Paper-Craft' theme.",
      "Added 'Statistics', 'Game Over', 'Changelog', and 'How to Play' modals.",
      "Added touch support for dragging and dropping modifier cards on mobile devices.",
      "Capped maximum modifier cards in hand to 6.",
      "Introduced combo multiplier system for consecutive cascade matches.",
    ],
  },
  {
    week: "Week of March 30th, 2026",
    updates: [
      "Initial release of the card game.",
      "Added gravity mechanics for falling cards.",
      "Implemented various poker hands for scoring.",
    ],
  },
];
