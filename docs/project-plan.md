---
version: 0.1.4
createdAt: 2026-03-31
updatedAt: 2026-04-07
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

## Phase 9: Integration fixes and UI polish — COMPLETE

Bug fixes for extractor polling, puzzle date defaults, and previously-solved capture. Popup UI overhaul: settings cog dropdown replacing action buttons, per-league nicknames with first-time prompt, personal score card, aid emoji tooltips, copy-to-clipboard for invite codes, inline Lucide SVG icons, smart date-nav debounce, and preview page for styling iteration. Signed-out UX: popup auto-opens on solve detection, buffered-solve notice and icon badge. Backend: league limits (5 owned / 8 joined) enforced in DB + client, auto-add game to leagues on subscription.

## Phase 10: Personal scores browsing & stats — COMPLETE

Built aggressive caching layer for instant popup UX: `SolveStore` for personal solves (zero DB calls for personal score and stats), `LeagueSolveCache` for daily leaderboard (cleared on new solve detection). Full-pull sync on sign-in, optimistic append on new solve, `chrome.storage.onChanged` listener for popup reactivity. Added `metrics jsonb` and `solved_same_day` columns to solves table. Game picker dropdown with subscribed games caching. Client-side stats engine (`computePersonalStats`, `computeLeagueStats`) — no materialised stats table, all computed from raw solve data. Personal stats screen: 6-card stat grid (fastest, average, total time, streak, best streak, solves), Chart.js chart, top 10 table. League stats screen: multi-user chart, headline grid with nicknames, sortable per-member table. Wins require 2+ solvers on a date. Financial-style time range bar (`1W · 1M · 6M · Year · Max`) with year picker for historical browsing. 137 tests.

## Phase 11: Additional Features

### League display updates

- [ ] Change create league flow: replace input/button with a 'Create league' button which spawns a league creation screen. Show league limits (constants) for max users, max leagues, etc. Include a list of all available games with selection boxes beside each (to add each game to the league).
- [ ] Display current league capacity in subdued text next to league title, e.g. 7/8. If league full (8/8), show dark red "League full" in invite code box instead of invite code + invite text.
- [ ] By default leagues sorted alphabetically. New feature: allow display order of leagues to be re-ordered by a user (click and drag).Order stored locally only per user.

- [ ] **Claude**: Add a "Go to puzzle" link next to the date picker in the popup. Include an "external link" ascii arrow. When browsing previous scores, this button takes the user to the matching puzzle page for that date. URL format is game-specific (NYT Mini: `https://www.nytimes.com/crosswords/game/mini/YYYY/MM/DD`). Each game declares its URL template in constants. If no known URL format or error, hide the link. (Existing jump to "Today" link should also navigate to newest quiz and have matching additional "external link" ascii arrow). Potentially both of these links should simply navigate to the correct URL, while the extension itself then updates data the correct date of the page its own (normal method).
- [ ] **Claude**: For "Top 10 fastest" on personal stats, make the date a clickable link that goes that puzzle.
- [ ] **Claude**: Open popup on puzzle completion for all users (not just signed-out). Currently 9-S1 only calls `chrome.action.openPopup()` when the user is not signed in. Expand: after `handleSolveDetected` succeeds (DB write or buffer), always attempt to open the popup. Guard against re-opens: track a set of `game+puzzleId` keys in `chrome.storage.local` (`psl_popup_shown_for`) that have already triggered a popup; skip if already shown. Also store the just-solved game in `chrome.storage.local` (`psl_last_solved_game`) so the popup knows which game to display on open (consumed by 10-B2 game picker). May revisit this behaviour in future.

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
