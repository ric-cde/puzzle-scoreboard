---
version: 0.1.4
createdAt: 2026-03-31
updatedAt: 2026-04-07
---

# Product

## What it does

Chrome extension that automatically records puzzle solve times and shows scores for everyone in your league. MVP game: NYT Mini crossword.

## User flow

### First time setup

1. Install extension. Click extension icon. Sign in with Google.
2. Set a display nickname (optional, can skip).
3. Create a league (give it a name) or join one via invite code.
4. League owner shares invite code with others (displayed in popup with instructions).

### Daily use

1. User navigates to any NYT Mini puzzle (today's or any past date) and solves it.
2. Extension detects the solve automatically. Records: solve time, puzzle date, whether aids were used.
3. Extension popup opens automatically showing scores.
4. User can also click the extension icon at any time to see scores, stats, and personal history.

### Manual fallback

If automatic detection fails, extension shows a notification bar on the NYT page prompting manual time entry.

## Popup UI

### Signed out
- "Sign in with Google" button.
- If buffered (unsynced) solves exist, a yellow notice appears below the sign-in button: "Solve saved — sign in to sync your score." (or "N solves saved..." for multiple).
- Extension icon badge shows the count of buffered solves.

### Signed in (shared chrome)
- Header with title and sign-out link.
- **Game picker**: dropdown of subscribed games. Defaults to the game you just solved, or the game matching the current page, or your first subscribed game.
- **Date navigation**: arrow buttons (← →), date label, date picker, "↣ Today" jump link. Applies to both personal score and league scores.
- **Personal score card**: shows "Your time" for the selected date and "Best ever" across all dates. Loaded instantly from local cache. Visible even without leagues.

### Signed in, no league
- Create/join league forms below the shared chrome.

### Signed in, in league(s)
- **Leagues section**: leagues listed one after another.
- Per league:
  - League name header with settings cog (dropdown: rename, set my nickname, delete/leave).
  - Scores table: rank, player display name (per-league nickname), solve time, aid indicators with CSS tooltips. Sorted fastest first. Only shows scores for the selected game.
  - Invite section (owner only): invite code with copy-to-clipboard button.
- **Add another league** section at the bottom (create or join).

### Personal stats view
- Accessible via "Your stats" link in personal score card.
- Stat grid: fastest time, average time, total time, current streak, best streak, total solves.
- Chart.js line chart showing solve times over time.
- Top 10 fastest times table with links to puzzles.
- Financial-style time range bar: 1W, 1M, 6M, Year, Max. Year mode includes a year picker dropdown. Default: current year.
- Metric picker for future multi-metric games (NYT Mini: "First Solve" only).
- All data from local cache — loads instantly.

### League stats view
- Accessible via "League stats" link in each league card.
- Multi-user line chart (one line per member).
- Headline stat grid with member nicknames: fastest time, most wins, best streak, win streak, total time, ties.
- Sortable per-member table: player, fastest, wins, streak, attempts, avg, total time, solves.
- Same time range bar and year picker as personal stats. Default: current year.
- Wins only count on days where 2+ members submitted solves.

## What gets recorded

Per solve (global to the user, not per-league):
- Solve time in seconds
- Puzzle ID and puzzle date (from the game's data, NOT the current date)
- Game identifier (e.g. `nyt-mini`)
- Which aids were used (e.g. "check", "reveal") — tracked as an array
- Game-specific additional metrics (e.g. points) — for future games
- Whether the solve happened on the puzzle's publish day (with 6-hour grace period)
- Whether entry was manual or automatic
- Timestamp of when the solve happened

## Key behaviours

- Solves are global: stored once per user per game per puzzle, visible in all relevant leagues.
- Leagues can have multiple games. Games are added to leagues automatically when a user subscribes.
- Old puzzles: solving a puzzle from any date records it with that puzzle's `printDate`.
- No data is sent until the user signs in and a puzzle is completed.
- Re-solves after timer reset do not overwrite the first recorded time.
- Max league size: 30 members. Max 5 leagues owned per player, max 8 leagues joined per player.
- Game subscriptions: auto-subscribed on first page visit. Also adds the game to all user's existing leagues.
- Per-league nicknames: set via settings cog. Default nickname prompted on first sign-in, auto-applied on league create/join.
- Solving a puzzle while signed out buffers the solve locally, opens the popup, shows the notice, and sets the icon badge.
- Popup opens automatically when you complete a puzzle (once per puzzle — won't re-open if you revisit).
- Popup loads instantly from cached data; fresh data syncs in the background.
