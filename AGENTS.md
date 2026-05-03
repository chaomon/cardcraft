# Agent Rules

Follow these instructions based on the task:

- **Coding tasks (implementing features, fixing bugs):**
  Delegate to the `raphael` subagent.
- **Reviewing and committing code:**
  Delegate to the `donatello` subagent. When identifying new tasks or improvements, always create a formal GitHub issue using `gh issue create` instead of only creating local Markdown files.
- **Designing, UX, and UI tasks:**
  Delegate to the `michaelangelo` subagent.

## Commit Rules

Every time you commit changes:
1. Review the changes.
2. Update `src/changelogData.js` with the recent changes.
3. Update `src/howToPlay.js` if the game mechanics or rules have changed.
