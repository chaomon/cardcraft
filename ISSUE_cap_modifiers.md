# Issue: Cap Maximum Modifier Cards in Hand

## Problem
Currently, players can accumulate an unlimited number of modifier cards. This makes the game too easy as players can wait to gather all the necessary modifiers to create high-scoring hands without any pressure to manage their hand space.

## Proposed Solution
- Introduce a constant `MAX_MODIFIER_HAND_SIZE` (defaulting to 6) in `src/constants.js`.
- Modify the game logic (likely in `src/reducers.js` or wherever cards are added to the hand) to check against this cap.
- If the hand is full, new modifier cards should not be added, or there should be a mechanism to discard/replace.

## Impact
- **Gameplay:** Increases difficulty and requires strategic use of modifiers.
- **UI:** The UI should ideally reflect when the hand is full (e.g., visual feedback or preventing the draw animation).

## Implementation Details (Donatello's Analysis)
- Check `src/constants.js`: A `maximumHandSize` constant already exists but might not be enforced correctly across all card-adding actions.
- Check `src/reducers.js`: Locate the action that adds modifiers to the hand (e.g., after a match is made) and add a conditional check: `if (state.hand.length < MAX_MODIFIER_HAND_SIZE)`.
- Ensure `maximumHandSize` is used consistently.

## Tasks
- [ ] Define/Update `maximumHandSize` in `src/constants.js`.
- [ ] Implement the check in the reducer logic.
- [ ] Verify that modifiers are no longer added once the limit is reached.
