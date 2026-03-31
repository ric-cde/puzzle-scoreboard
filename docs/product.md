---
version: 0.1.0
createdAt: 2026-03-31
updatedAt: 2026-03-31
---

# Product

## What it does

Chrome extension that automatically records puzzle solve times and shows scores for everyone in your league. MVP game: NYT Mini crossword.

## User flow

### First time setup

1. Install extension. Click extension icon. Sign in with Google.
2. Create a league (give it a name) or join one via invite code.
3. League owner shares invite code with others (displayed in popup with instructions).

### Daily use

1. User navigates to any NYT Mini puzzle (today's or any past date) and solves it.
2. Extension detects the solve automatically. Records: solve time, puzzle date, whether aids were used.
3. User clicks extension icon to see scores across their leagues for that puzzle date.

### Manual fallback

If automatic detection fails, extension shows a notification bar on the NYT page prompting manual time entry.

## Popup UI

### Signed out
- "Sign in with Google" button.

### Signed in, no league
- "Create a league" button. "Enter invite code" input.

### Signed in, in league(s)
- **Combined view**: leagues listed one after another.
- Per league:
  - League name header.
  - Puzzle date heading (defaults to today, date picker to view other days).
  - Scores: member name, solve time (M:SS or Xs), aid indicator. Sorted fastest first. "Not yet solved" for missing members.
  - Recent days: last 7 calendar days, one row per day showing member times.
  - Invite section (owner only): invite code with copy button and setup instructions.
  - League management: transfer ownership, delete league (owner). Leave league (member).
- **Sign out** link.

## What gets recorded

Per solve (global to the user, not per-league):
- Solve time in seconds (from `firstSolve`)
- Puzzle ID and puzzle date (from localStorage `printDate`, NOT the current date)
- Game identifier (e.g. `nyt-mini`)
- Which aids were used (e.g. "check", "reveal") — tracked as an array, derived from localStorage
- Whether entry was manual or automatic
- Timestamp of when the solve happened

## Key behaviours

- Solves are global: stored once per user per game per puzzle, visible in all relevant leagues.
- Leagues can have multiple games. Owner/admin adds games to the league.
- Old puzzles: solving a puzzle from any date records it with that puzzle's `printDate`.
- No data is sent until the user signs in and a puzzle is completed.
- Re-solves after timer reset do not overwrite the first recorded time.
- Max league size: 30 members.
- Game subscriptions: users are auto-subscribed to a game when they first visit its page (e.g. navigating to NYT Mini subscribes them to `nyt-mini`).
