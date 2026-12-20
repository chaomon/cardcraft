# CardCraft

A tactile **3D paper-craft poker grid puzzle** built with a pure headless TypeScript engine, **Three.js** WebGL tabletop, **Preact** HUD overlay, and procedural **Web Audio** foley.

## How to Play

Arrange cards on a **5×5 cut-paper diorama stage** by applying scalloped modifier tickets from your hand (tap or drag-and-drop) to build 5-card poker hands across any **row, column, or diagonal**. Matched lines clear, trigger gravity cascades fed by the **5-card River**, and earn new modifiers and **Special Gauge** charge.

### Poker Hand Ladder

| Hand | Points | Modifier Reward | Gauge Charge |
| :--- | ---: | :---: | :---: |
| **Flush Five** | 15,000 | +3 | +100% |
| **Royal Flush** | 10,000 | +3 | +100% |
| **Five of a Kind** | 8,000 | +3 | +90% |
| **Straight Flush** | 6,000 | +3 | +85% |
| **Four of a Kind** | 3,000 | +2 | +65% |
| **Full House** | 1,200 | +2 | +50% |
| **Flush** | 600 | +2 | +40% |
| **Straight** | 300 | +2 | +35% |
| **Three of a Kind** | 150 | +1 | +25% |
| **Two Pair** *(Normal/Daily)* | 50 | +1 | +15% |

- **Cross-Match Bonus**: Clearing 2+ lines in a single wave awards **+1 bonus modifier**.
- **Cascades**: Consecutive matches triggered by falling cards multiply score by **×2, ×3, ×4…**.
- **Hot-Hand Streak Heat**: Consecutive scoring turns build a multiplier (**×1.0 → ×1.5 → ×2.0 → ×2.5 → ×3.0**). Redraw and Crafting preserve your streak.
- **Golden `×2` Star Tile**: A moving star tile on the 5×5 stage doubles any hand matching through it.
- **Pinned Paper Orders**: Complete the active mini-objective for bonus points + a rare **Golden Ticket** (`★ Wild` or `⧉ Clone`).
- **In-Hand Ticket Crafting**: Drag two compatible tickets together (or tap **Craft**) without ending your turn: `+1/+1 → +2`, `opposites → ⇄ Swap`, `Swap+Swap → ⧉ Clone`, `+3/+3 or same suits → ★ Wild`.
- **Fair Modifier Bag**: Draws from a shuffled 12-card bag (`+1/+1/-1/-1/+2/-2/+3/-3/↻/↺/⇄/⇄`). Full House+ upgrades your first reward into a Golden Ticket!
- **Adjacent Swap (`⇄`)**: Swaps strictly orthogonal neighboring cards (up/down/left/right).
- **Special Gauge Tools**:
  - **Redraw (50%)**: Refreshes your entire hand from the modifier bag without ending your turn.
  - **Snip (100%)**: Removes any single card on the board to trigger a gravity cascade.

### Game Modes

- **Endless Mode**: All 10 hands enabled, max hand size 6.
- **Hard Mode**: `Two Pair` disabled, max hand size 5, moody candlelit desk theme.
- **Daily Challenge**: Deterministic daily UTC seed (`daily-YYYY-MM-DD`) with separate best score tracking.

## Architecture

- `src/engine/` — Pure deterministic TypeScript rules engine, seeded Mulberry32 PRNG, poker evaluator, cascade resolver, move previewer, and Roguelike-ready `RuleSet`/`Perk` interfaces.
- `src/scene/` — Three.js 3D Cut-Paper Diorama stage, extruded die-cut cards & scalloped modifier tickets, HiDPI procedural canvas textures, folded River ledge, confetti particles, unified pointer drag/click raycasting, and responsive desktop/mobile camera rig.
- `src/audio/` — Procedural Web Audio API foley engine.
- `src/state/` — Versioned `localStorage` persistence with automatic v1 high-score migration and Resume support.
- `src/ui/` — Lightweight mobile-first Paper-Craft Preact HUD, modals, and custom SVG iconography.
- `tests/engine/` — Vitest unit tests covering poker evaluation, RNG determinism, economy balance, gravity cascades, Special tools, and v1→v2 migration.

## Development

```bash
npm install
npm run dev        # Start Vite dev server
npm test           # Run Vitest unit tests
npm run typecheck  # Strict TypeScript check
npm run build      # Typecheck + production Vite build to dist/
npm run preview    # Preview built app on port 8080
```
