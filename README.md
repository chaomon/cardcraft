# Endless Card Game

A fast-paced, paper-craft themed card matching game where you use modifiers to create poker hands and score big!

## Game Overview

Cards are placed on a 5x5 grid. Your goal is to use modifier cards from your hand to change the value or suit of cards on the board, or swap them, to create five-card sets along rows, columns, or diagonals.

### Goal 

- Create five-card sets:
    - **Royal Flush**: 10,000 pts
    - **Straight Flush**: 6,000 pts
    - **Four of a Kind**: 3,000 pts
    - **Full House**: 1,000 pts
    - **Flush**: 500 pts
    - **Straight**: 100 pts
    - **Two Pair**: 10 pts (Disabled in Hard Mode)
- Get the highest score possible before your modifier cards run out!

### Game Mechanics

- **Game Board**: A 5x5 grid of cards.
- **Preview Row**: Shows the next 5 cards that will enter the board when matches are made.
- **Player Hand**: 
    - Start with 4 modifier cards.
    - Maximum hand size is 6 (5 in Hard Mode).
    - Gain new modifiers by making matches.
- **Modifier Cards**:
    - **Value Modifiers**: -3, -2, -1, +1, +2, +3. Values cycle (e.g., King + 1 = Ace).
    - **Suit Rotation**: Clockwise (↻) or Counter-Clockwise (↺).
    - **Swap**: Exchange the positions of two adjacent cards.
- **Special Gauge**: A vertical wooden gauge that fills as you score. At 100%, activate it with the **💥** button to destroy any card on the board, triggering a gravity cascade.
- **Combos**: Consecutive matches in a single turn increase your score multiplier.

### Game Modes

- **Normal Mode**: Standard gameplay with all hand types and a max hand size of 6.
- **Hard Mode**: For an increased challenge, 'Two Pair' matches are disabled, and the maximum hand size is reduced to 5. Features a dark 'Skull' theme and high-contrast red score patch.

## Interface

The game features a unique **Paper-Craft UI**:
- **Top HUD Bar**: Displays Score, Turn, and Game Actions in a cohesive paper and cardboard theme.
- **Score Patch & Turn Post-it**: Key game metrics styled as physical notes pinned to the UI.
- **Special Gauge**: A vertical wooden indicator on the side of the board.
- **Match History**: Tracks your recent sets on a 'Ripped Receipt'.
- **Stats**: View your personal bests and historical performance.
- **Interactions**: Supports both drag-and-drop and tap-to-select for applying modifiers.

## Future Roadmap

- Additional Modifier types (e.g., Wildcards).
- Streak bonuses for multiple sets in a row.
- Global leaderboards.
- More diverse sound design based on set types.
