---
version: 0.1.3
createdAt: 2026-03-31
updatedAt: 2026-04-06
---

# Project Plan

## Phase 0: Explore the NYT Mini page — COMPLETE

## Phase 1: Verify the extraction strategy — COMPLETE

## Phase 2: Project scaffolding — COMPLETE

## Phase 3: Shared types, constants, validation — COMPLETE

## Phase 4: Supabase setup — COMPLETE

## Phase 5: Content script (NYT Mini extractor) — COMPLETE

## Phase 6: Background service worker — COMPLETE

## Phase 7: Popup UI — COMPLETE

## Phase 7b: Game subscriptions and aid tracking — COMPLETE

## Phase 8: Integration testing — COMPLETE

Ric tested the full flow across two Chrome profiles: solve detection, archive puzzles, league creation/join/leave/delete, multi-user score visibility, and buffered-solve flush on sign-in. Claude fixed two bugs discovered during testing: (1) ANON key selected over numeric key — rewrote extractor with `getStateForCurrentPuzzle()` and printDate validation; (2) league creation RLS failure from expired JWT — added proactive token refresh in `getCurrentUserId()` and `getAuthStatus()`, plus atomic `create_league()` SECURITY DEFINER function. Manual entry prompt could not be triggered in isolation (NYT requires account), but fallback chain is robust. Testing notes in `docs/phase-8_nyt-mini_manual_testing`. Ric reviewed popup UI/UX and provided feedback for Phase 9.

## Phase 9: Integration fixes and UI polish

### Bug fixes

- [x] 9-B1. **Claude**: Fix `waitForSolvedState` polling — wait for both `completionFraction === 1` AND `firstSolve > 0` before returning, so localStorage primary source is prioritised over modal text fallback
- [x] 9-B2. **Claude**: Popup defaults to detected puzzle date instead of today — store `currentPuzzleDate` in `chrome.storage.local` from content script, read on popup open; single global date picker at top shared by all leagues; "Jump to today" link below
- [x] 9-B3. **Claude**: Capture previously solved puzzles on navigation — poll `checkAlreadySolved()` for up to 5s after page load to handle NYT's async localStorage population

### Popup UI/UX improvements

- [x] 9-U1. **Claude**: Add copy-to-clipboard button next to league invite code (minimal icon, same line, owner only)
- [x] 9-U2. **Claude**: Replace "Leave League" / "Delete League" buttons with settings cog icon (top-right of league card, same line as league name). Clicking opens a dropdown/popover anchored below the cog with: rename league (pencil icon, owner only), set nickname, leave league / delete league (owner only)
- [x] 9-U3. **Claude**: Player display names — per-league nicknames stored in `league_members.nickname` column. Score table shows nickname, falls back to truncated UUID. `get-scores` returns member info alongside solves
- [x] 9-U4. **Claude**: Add nickname selection UI — inline input via settings cog "Set nickname" option, saves to `league_members` per league
- [x] 9-U5. **Claude**: Personal score card above leagues area — left side: current puzzle score for selected date; right side: fastest-ever time for that game (via `ORDER BY solve_time_seconds LIMIT 1` query). Multi-metric support **(TBD)** for future games
- [x] 9-U6. **Claude**: Aid emoji tooltips — game-scoped `AID_EMOJI_MAP` in constants: `check` → ✅ (tooltip: "Used Check"), `reveal` → 👁️ (tooltip: "Used Reveal"). Hovering shows CSS-only tooltip
- [x] 9-U7. **Claude**: Improve button styling — transitions, active scale, outline-style danger buttons, input focus ring
- [x] 9-U8. **Claude**: Create preview page at `src/popup/previews/preview.html` — standalone HTML using the popup's CSS with dummy data for rapid styling iteration
- [x] 9-U9. **Claude**: Smart debounce on date navigation — first click fires instantly, subsequent clicks debounced (1 s, escalating to 2 s after 5+ rapid clicks). 5 s cooldown window renewed on each click
- [x] 9-U10. **Claude**: Inline Lucide SVG icons for copy button and settings cog (no external deps)
- [x] 9-U11. **Claude**: First-time nickname prompt — intermediate view after first sign-in, stored default auto-applied on league create/join

### Signed-out / buffer UX

- [x] 9-S1. On `solve-detected`, if user is not signed in, open the extension popup (so the sign-in button is visible)
- [x] 9-S2. Show a message below the sign-in button when buffered solves exist: "Solve saved — sign in to sync your score." (or N solves)
- [x] 9-S3. Set extension icon badge to the count of buffered (unsynced) solves; clear badge when buffer is flushed
- [x] 9-S4. When popup opens with buffered solves (at any time, not just after solve-detected), show a message on sign-in view

### Backend constraints

- [x] 9-C1. League limits — max 5 leagues owned per player, max 8 leagues joined per player. Enforced in DB (`create_league` / `validate_invite_and_check_capacity`) + client-side pre-check with user-facing error message
- [x] 9-C2. Auto-add game to all user's leagues when a new game is detected (review this behaviour in Phase 11)

### Review

- [x] 9-R1. **Ric**: Review, test, and iterate on Phase 9 changes

## Phase 10: Personal scores browsing & stats

### A) Local solve store + caching layer — COMPLETE

Solves are immutable once written — a solve for a given `game + puzzleId` never changes. This means we can aggressively cache personal solves locally and derive personal score, personal best, solve history, and future stats entirely from cache with zero DB calls. League scores (others' data) still require DB but benefit from caching for the daily leaderboard.

Goal is fast popup UX (instant open, no loading spinner), not cost savings (Supabase free tier is generous). The popup reads from `chrome.storage.local` first, then the background syncs fresh data from DB and notifies the popup if anything changed.

- [x] 10-A1. **Claude**: Build `SolveStore` module (`src/background/solve-store.ts`). Manages all cached personal solves in `chrome.storage.local` under a single key (map of `{game}_{puzzleId}` → solve record). Methods: `getAll()`, `getByDate(game, date)`, `getBest(game)`, `put(solve)`, `putMany(solves)`, `clear()`. Merges with buffered (unsynced) solves: dedup by `game + puzzleId`, prefer DB record when both exist. This replaces the current `get-personal-score` DB queries — personal score card and future personal stats view read entirely from this store.
- [x] 10-A2. **Claude**: Build sync logic in `SolveStore`. Full pull on every sign-in: `SELECT * FROM solves WHERE user_id = $1`, merge with buffer, populate store. On new solve: optimistically append to store (before or after DB write). On sign-out: clear store. Store a `lastSyncedAt` timestamp; on popup open, if stale (>5 min), re-sync in background. (Incremental sync deferred — full pull is <100KB even after years of use.)
- [x] 10-A3. **Claude**: Build `LeagueSolveCache` module (`src/background/league-cache.ts`). Caches league members' solves for the daily leaderboard, keyed by `{leagueId}_{game}`. On solve detection: cache is cleared so the next leaderboard fetch hits DB and picks up the new solve. Cache eviction: drop entries older than 30 days. Evict leagues the user has left. League stats (10-B) fetch from DB directly (see 10-B7) since other users may add historical solves at any time.
- [x] 10-A4. **Claude**: Wire existing message handlers to use caches. `get-personal-score` → reads from `SolveStore` (zero DB calls). `get-scores` → reads from `LeagueSolveCache`, cache miss fetches from DB. Popup listens for `SolveStore` changes via `chrome.storage.onChanged` and re-renders personal score + league scores once when a new solve lands.
- [x] 10-A5. **Claude**: Add `get-personal-solves` message type — returns the user's full solve history from `SolveStore` (optionally filtered by game and/or date range). This powers the personal stats view.
- [x] 10-A6. **Claude**: Add `metrics jsonb DEFAULT '{}'` and `solved_same_day boolean NOT NULL DEFAULT false` columns to `solves` table (in existing migration 001). Update `Solve` type, `SolveData` type, `handleSolveDetected`, and extractor interface to pass through metrics. NYT Mini extractor passes `{}` (no extra metrics beyond time).
- [x] 10-A7. **Ric**: Review and test Phase 10-A changes. Verified: popup opens instantly with cached data, sign-in triggers full sync, new solve appears via storage listener, no infinite refresh loop.

### B) Game picker + stats

No materialized stats table needed. Data volumes are small enough (max 30 members × 365 days = ~11K solves/game/year) to fetch raw solves and compute everything client-side. This means adding new stat types or time filters is just a JS change — no migrations, no sync issues.

**Personal stats** are computed from `SolveStore` (already local, zero DB calls). **League stats** are fetched directly from DB for the requested date range (not from `LeagueSolveCache`, since other members may add historical solves at any time — league leaderboard cache is only for single-date daily views).

**Multi-metric support:** `solve_time_seconds` stays as the universal primary metric (every game has a time). The `metrics jsonb` column (added in 10-A6) stores game-specific additional metrics (e.g., Spelling Bee: `{ "points": 45, "wordsFound": 12 }`). Each game declares its metric keys and display config in constants. Stats screens use a stat picker dropdown to select which metric to chart (for NYT Mini, only option is "First Solve" i.e. `solve_time_seconds`).

**Charting:** Chart.js (~60KB minified, canvas-based) for all charts. Installed as an npm dependency, bundled by Vite.

**Time-range filters:** last 7 days (default), last 30 days, year so far, last 365 days, all time. Filter is applied before stat computation, so the same stats engine handles all ranges.

**Generic templates:** Both stats screens must be written as reusable templates that work for any game, not hardcoded to NYT Mini. Game-specific config (metric names, puzzle URL format, stat picker options) comes from constants.

- [x] 10-B1. **Ric**: Review and approve the stats approach above (no stats table, all client-side, `metrics jsonb` column for future games).
- [ ] 10-B0. **Claude**: Implement `solved_same_day` computation (column added in 10-A6). Computed at write time using the user's local timezone with a 6-hour grace period: `true` if the solve happens between midnight on `print_date` and 6 AM the following day (a 30-hour window). Background service worker uses `new Date()` (inherits OS timezone) to compare. Used by `computePersonalStats()` / `computeLeagueStats()` for solve streaks.
- [ ] 10-B2. **Claude**: Add game picker dropdown to the popup (in the signed-in shared header, next to date nav). This is a prerequisite for stats views, which are per-game. Dropdown lists only the user's subscribed games. Cache subscribed games list in `chrome.storage.local` — updated on: `subscribe-game` call (append), sign-in sync (full refresh from DB), and popup open if stale (>1 hour). On popup open: default to `psl_last_solved_game` if set (cleared after read), otherwise the game matching the current page (from `CURRENT_PUZZLE_DATE` storage context), otherwise first subscribed game. Changing the dropdown re-fetches personal score and league scores for that game. League cards only show scores for the selected game.

- [ ] 10-B3. **Claude**: Install Chart.js as a dependency. Build a reusable chart wrapper (`src/popup/chart.ts` or similar) that renders a solve-time line/dot chart onto a `<canvas>` element. Accepts data series (one for personal, multiple for league), date labels on X-axis, time on Y-axis. Supports the time-range filter options. Designed to be embedded in both personal and league stats screens.

- [ ] 10-B4. **Claude**: Build `computePersonalStats()` utility (`src/shared/stats.ts`). Takes an array of the user's solves (from `SolveStore`) and returns:
    - Fastest ever time
    - Average time
    - Current solve streak (consecutive days with `solved_same_day === true`)
    - Longest solve streak
    - Total solves
    - Top 10 fastest solves (with date + puzzle ID, for linking to the puzzle)
    - All filterable by time range (applied before computation).
    - Unit-tested with synthetic solve data covering edge cases (gaps, single solve, streaks).
- [ ] 10-B5. **Claude**: Build personal stats screen in popup. Navigated to via a "Your stats" link + chart icon (Lucide `chart-column-increasing`) in the personal score card. "Back to main" link in top left. Contains:
    - User's default nickname as title
    - Per subscribed game, a stats card with:
        - Stat picker dropdown (for NYT Mini: only "First Solve")
        - Chart.js chart: Y-axis = solve time (seconds), X-axis = dates with solve data. Time-range filter (7d default, 30d, YTD, 365d, all time)
        - Stat grid: fastest time, average time, current streak, longest streak, total solves
        - Top 10 fastest times table (ordered fastest first), each row hyperlinked to the relevant puzzle page
    - All data from local `SolveStore`, zero DB calls. Game picker dropdown (10-B2) included on this screen.
- [ ] 10-B6. **Claude**: Build `computeLeagueStats()` utility (`src/shared/stats.ts`). Takes an array of all league members' solves + member info + date range, returns:
    - **Per-member:** fastest time, wins (rank 1 for the day), longest solve streak, attempts, average time, total solves
    - **Headline stats** (with associated user nickname): fastest ever time, most wins, longest solve streak, longest win streak, ties (count of days where two or more members had the same time)
    - All filterable by time range. Unit-tested with synthetic data covering ties, gaps, single-member leagues, multi-member edge cases.
- [ ] 10-B7. **Claude**: Add `get-league-stats` message type. Accepts `leagueId`, `game`, `dateRange`. Fetches all league members' solves for the date range directly from DB (not from `LeagueSolveCache` — other members may add historical solves at any point). Runs `computeLeagueStats()`, returns result. Default date range is past 7 days.
- [ ] 10-B8. **Claude**: Build league stats screen in popup. Navigated to via a "League stats" link + chart icon in each league card. "Back to main" link in top left. Contains:
    - Multi-user Chart.js chart: one data series per league member, designed so it's easy to compare times and spot outliers. Time-range filter (same options as personal). Chart filter also applies to the table below.
    - Headline stat grid (with user nickname next to each): fastest ever time, most wins, longest solve streak, longest win streak, ties
    - Per-member sortable table: columns for player name, fastest time, wins, longest streak, attempts, average time, total solves. Click any column header to sort ascending/descending.
    - Game picker dropdown (10-B2) included on this screen.
- [ ] 10-B9. Add logs on each stats screen to print objects showing all relevant stats for testing/debugging. That is when a user navigates to a stats view (and it finishes loading), object(s) with all stats are printed. When a user changes the filtered date range (and stats are re-computed or fetched), object(s) again are printed to console.
- [ ] 10-B10. **Ric**: Review and test Phase 10-B changes.

## Phase 11: Additional Features

### League display updates

- [ ] Change create league flow: replace input/button with a 'Create league' button which spawns a league creation screen. Show league limits (constants) for max users, max leagues, etc. Include a list of all available games with selection boxes beside each (to add each game to the league).
- [ ] Display current league capacity in subdued text next to league title, e.g. 7/8. If league full (8/8), show dark red "League full" in invite code box instead of invite code + invite text.
- [ ] By default leagues sorted alphabetically. New feature: allow display order of leagues to be re-ordered by a user (click and drag).Order stored locally only per user.

- [ ] 10-C3. **Claude**: Add a "Go to puzzle" link next to the date picker in the popup. When browsing previous scores, this button takes the user to the matching puzzle page for that date. URL format is game-specific (NYT Mini: `https://www.nytimes.com/crosswords/game/mini/YYYY/MM/DD`). Each game declares its URL template in constants. If no known URL format or error, hide the link. (Existing jump to "Today" link should also navigate to newest quiz). Potentially both of these links should simply navigate to the correct URL, while the extension itself then refreshes to the correct date of the page its own (normal method).
- [ ] 10-C1. **Claude**: Open popup on puzzle completion for all users (not just signed-out). Currently 9-S1 only calls `chrome.action.openPopup()` when the user is not signed in. Expand: after `handleSolveDetected` succeeds (DB write or buffer), always attempt to open the popup. Guard against re-opens: track a set of `game+puzzleId` keys in `chrome.storage.local` (`psl_popup_shown_for`) that have already triggered a popup; skip if already shown. Also store the just-solved game in `chrome.storage.local` (`psl_last_solved_game`) so the popup knows which game to display on open (consumed by 10-B2 game picker). May revisit this behaviour in future.

## Phase 12: Countdown display + messages

## Phase 13: Adding additional games

- [ ] 13-1. Review game-league auto-add behaviour — should adding a new game to leagues be automatic, prompted, or manual? (Leaning prompted).

## Phase 14: Security + checking for additional bugs

- [ ] Ensure all dates are consistent. E.g. some games may show dates in MM/DD/YYYY format, while a user expects DD/MM/YYYY. Dates should be tracked and marked according to locale, and then presented to users according to their own locale.

## Phase 12: Final readiness

- [ ] 12-1. Brainstorm + decide on final extension name
- [ ] 12-2. Create default extension pop-up screen. 1-2 lines on what extension does. Links to all currently supported games.
- [ ] 12-3. Final code review
- [ ] Real icons (replacing placeholders)
- [ ] Decide: sideload vs Chrome Web Store
- [ ] **Ric**: Set up Google OAuth consent screen branding (app name, logo, privacy policy) — required before publishing to Chrome Web Store or sharing with non-test users
