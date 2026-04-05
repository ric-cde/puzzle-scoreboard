---
version: 0.1.2
createdAt: 2026-03-31
updatedAt: 2026-04-03
---

# Project Plan

## Phase 0: Explore the NYT Mini page — COMPLETE

Ric explored the NYT Mini page DOM, network requests, localStorage, and JS game state to identify viable data sources. Results in `archive/nyt-mini/initial-findings.md`; chosen strategy in `extraction-strategy.md`.

## Phase 1: Verify the extraction strategy — COMPLETE

Ric ran manual verification steps in the browser console to confirm localStorage structure, MutationObserver behavior, and the combined extraction flow. Results in `archive/nyt-mini/verification-findings.md`.

## Phase 2: Project scaffolding — COMPLETE

Claude set up the npm project, TypeScript/Vite/CRXJS config, MV3 manifest, stub entry points, placeholder icons, test setup, and environment files. Ric verified the build loads as an unpacked extension in Chrome.

## Phase 3: Shared types, constants, validation — COMPLETE

Claude created shared types (`SolveData`, `Solve`, `League`, `GameExtractor`, message protocol), constants, validation utilities, and format helpers with 19 unit tests.

## Phase 4: Supabase setup — COMPLETE

Claude wrote SQL migrations for tables, RLS policies, and helper functions (001–003). Ric created the Supabase project, enabled Google OAuth, configured the Google Cloud Console OAuth client, and ran the migrations.

## Phase 5: Content script (NYT Mini extractor) — COMPLETE

Claude built the extractor registry, NYT Mini extractor (localStorage key selection, MutationObserver, polling, fallback chain), manual entry prompt, content script entry point, and logging utility. 28 extractor tests + 4 registry tests. Ric verified on live NYT Mini page — solve detection, key selection, and fallback all working correctly.

## Phase 6: Background service worker — COMPLETE

Claude built the chrome.storage adapter (for Supabase in MV3), Supabase client, Google OAuth auth module (nonce hashing, token exchange), solve buffer with retry, message handler (11 message types), and service worker entry point. 22 tests across buffer, auth, and messages. Ric verified auth flow end-to-end.

## Phase 7: Popup UI — COMPLETE

Claude built the popup HTML (4 views: loading, sign-in, no-league, scores), CSS, and JS logic (view management, date nav, league CRUD, score rendering). 4 format tests.

## Phase 7b: Game subscriptions and aid tracking — COMPLETE

Claude added the `user_games` table and RLS policies, changed `used_aid: boolean` to `aids_used: text[]`, updated the extractor to derive aids from `checked`/`revealed` arrays, added `subscribe-game`/`get-subscribed-games` messages, and updated all affected code and tests. Migrations consolidated into clean 001–003.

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

## Phase 10: Personal scores browsing

Users should be able to browse their own solve history in the popup regardless of league membership. This requires a unified local solve data layer that merges buffered (unsync'd) solves with DB-fetched solves.

- [ ] 10-1. Add `get-personal-solves` message type: returns the user's own solves (from DB if signed in, from buffer if not, merged if both)
- [ ] 10-2. Implement solve merging logic in background: combine buffered solves and DB solves, deduplicate by `game + puzzleId`, prefer DB record when both exist
- [ ] 10-3. Cache fetched personal solves in `chrome.storage.local` for offline/quick access; invalidate on new solve or sign-in flush
- [ ] 10-4. Add personal scores section to popup UI (TBD: exact presentation to be designed later — plumbing first)
- [ ] 10-5. Handle concurrency: buffer flush completing mid-query, sign-in during popup render, new solve arriving while viewing history

## Phase 11: Additional features

- [ ] 11-1. Review game-league auto-add behaviour — should adding a new game to leagues be automatic, prompted, or manual? (Leaning prompted).
- [ ] 11-2. Change create league flow: replace input/button with a 'Create league' button which spawns a league creation screen. Show league limits (constants) for max users, max leagues, etc. Include a list of all available games with selection boxes beside each (to add each game to the league).
- [ ] 11-3. Display current league capacity in subdued text next to league title, e.g. 7/8. If league full (8/8), show dark red "League full" in invite code box instead of invite code + invite text.
- [ ] 11-4. Create `stats` table for materialized personal bests; migrate "fastest ever" query from on-the-fly to stats lookup
- [ ] 11-5. Multi-metric scoring support for future games (time + points, etc.)
- [ ] 11-6. Allow display order of leagues to be re-ordered by a user. If possible: drag to reorder, and order stored locally only per user.
- [ ] 11-7. Discuss whether pop-up date navigation can also navigate the page (i.e. if going back a day to see previous league scores, the current page is also navigated back one calendar day; jump to today also navigates to newest quiz).

## Phase 12: Final readiness

- [ ] 12-1. Brainstorm + decide on final extension name
- [ ] 12-2. Create default extension pop-up screen. 1-2 lines on what extension does. Links to all currently supported games.
- [ ] 12-3. Final code review
- [ ] Real icons (replacing placeholders)
- [ ] Decide: sideload vs Chrome Web Store
- [ ] **Ric**: Set up Google OAuth consent screen branding (app name, logo, privacy policy) — required before publishing to Chrome Web Store or sharing with non-test users
