# Endless Card Game

## General Rules

### Goal 

- Create five-card sets along the row, column, or two diagonals using modifiers in player’s hand
    - Possible five-card Sets
        - 2 pair
        - Straight
        - Full House
        - Flush
        - Four of a kind
        - Five of a kind (because repeat cards are allowed)
- Get highest score possible before modifier cards run out

### Start of game

- Game Board
    - Cards are placed on the game board on a  5x5 grid
    - Cards are randomly chosen from a standard 52 deck of cards; repeat cards are allowed
        - Need logic to ensure that no sets are created during game initialization
- Player Hand
    - Player starts with four modifier cards
    - Modifier cards are randomly chosen out of the following list; repeat cards are allowed
        - Addition Cards: -3, -2, -1, +1, +2, +3
        - Suit Rotation: Clockwise or Counter Clockwise (Order: Spades, Hearts, Clubs, Diamonds)

### Main Game

- Player drags a modifier card over one of the game board cards to change its state
    - Numerical order of cards goes from Ace to King (Value 1 to 13)
    - Adding numbers past King will cycle back to Ace (e.g. Queen + 3 = 2)
    - Subtracting numbers before Ace will cycle back to King (e.g. Ace - 3 = Jack)
- If a modifier is used and no sets are found:
    - The modifier is discarded and no new modifier card is drawn
- If a modifier is used and a single set is found:
    - The matching set on the game board disappears and is replaced by five new randomly drawn cards
    - The modifier card is discarded and a new modifier card is drawn
- If a modifier is used and two or more sets are found (row and column, row and diagonal, or column and diagonal)
    - The matching sets on the game board disappear and are replaced by new randomly drawn cards
    - The modifier card is discarded and two new modifier cards are drawn (up to a total of 6)

### End of game

- Player runs out of modifier cards

## Unorganized Thoughts

### Future Features

- Additional Modifier types
    - Wildcard: Can be used for any number of suit
- Flip row or column
- Give better modifier cards a lower probability to appear
- Allow player to earn an additional modifier card if they get to a certain streak (e.g. 5 sets in a row)

### Possible Game Modes

- Timed - no limit on modifiers 
- Endless - no limit on anything
- Standard - 30 modifiers 

### Modifiers

- How many to start with to offer a sufficient challenge?
- Do they automatically replenish, or do they deplete and need to be earned through combos or rare sets (full house)
- Should there be a finite number?
- Should modifiers be allowed to repeat?
- How many types should there be?
    - Plus minus (up to what number?)
    - Suit rotation
    - Suit flip (diamond to heart)
    - Wildcard
    - Row or column flip
    - Redraw entire board

### Scenes

- Main title
- Main game
- Stats (top score, games played, highest streak, etc.)
- How to play 

### Scoring 

- Standard points for sets
- Bonus points for combos
- Bonus points for multiple sets

### Potential problems

- Losing before even beginning
    - No possible sets are available given the starting hand and starting modifiers in hand
- Royal flush not possible (will always match either straight or flush first)
    - Unless multiple modifiers can be used in a single turn

### Name ideas

- Cardfuffle
- Calling cards
- Set set go

### Sound Design

- Match sets sound fx based on set, e.g. 
    - Full House is 555.88
    - Straight is 12345
    - Four of a kind is 8888.1
    - Two pair is 22.44.3
    - Flush is a chord 
