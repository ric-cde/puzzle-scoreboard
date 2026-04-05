---
version: 0.1.2
createdAt: 2026-03-31
updatedAt: 2026-04-03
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
- If buffered (unsynced) solves exist, a yellow notice appears below the sign-in button: "Solve saved — sign in to sync your score." (or "N solves saved..." for multiple).
- Extension icon badge shows the count of buffered solves.

### Signed in (shared chrome)
- Header with title and sign-out link.
- **Date navigation**: arrow buttons (← →), date label, date picker, "↣ Today" jump link (visible when viewing a non-today date). Applies to both personal score and league scores.
- **Personal score card**: shows "Your time" for the selected date and "Best ever" across all dates. Visible even without leagues.

### Signed in, no league
- Create/join league forms below the shared chrome.

### Signed in, in league(s)
- **Leagues section**: leagues listed one after another.
- Per league:
  - League name header with settings cog (dropdown: rename, set my nickname, delete/leave).
  - Scores table: rank, player display name (per-league nickname), solve time, aid indicators with CSS tooltips. Sorted fastest first.
  - Invite section (owner only): invite code with copy-to-clipboard button.
- **Add another league** section at the bottom (create or join).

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
- Max league size: 30 members. Max 5 leagues owned per player, max 8 leagues joined per player.
- Game subscriptions: users are auto-subscribed to a game when they first visit its page (e.g. navigating to NYT Mini subscribes them to `nyt-mini`). Auto-subscribing also adds the game to all of the user's existing leagues.
- Per-league nicknames: users can set a display name per league (stored in `league_members.nickname`). On first sign-in, a prompt offers to set a default nickname (stored locally in `chrome.storage.local`). This default is auto-applied when creating or joining leagues.
- Solving a puzzle while signed out buffers the solve locally, opens the popup, shows the buffered-solve notice, and sets the icon badge.
- **(TBD)** Personal solve history browsing: users can browse their own solves in the popup even without a league. Works signed out (shows buffered solves) and signed in (fetches from DB, merged with buffer). Presentation to be designed later.
