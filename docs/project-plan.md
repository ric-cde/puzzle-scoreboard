---
version: 0.1.0
createdAt: 2026-03-31
updatedAt: 2026-03-31T15:45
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

## Phase 8: Integration testing — IN PROGRESS

- [x] **Ric**: Solve detection e2e: install, sign in, solve puzzle, verify correct data in DB
- [x] **Ric**: Archive puzzles: solve old puzzles, verify correct `printDate` and fallback chain (`firstSolve` undefined on old puzzles → modal fallback works)
- [x] **Claude**: Fix key selection bug (ANON key picked over numeric key → wrong puzzle data). Rewrote extractor with `getStateForCurrentPuzzle()`, printDate validation, polling.
- [ ] **Ric**: Create league, solve puzzle, see score in popup
- [ ] **Ric**: Test with second user: invite, join, both solve, both scores visible
- [ ] **Ric**: Test manual entry prompt (disconnect from NYT account or block localStorage to trigger)
- [ ] **Ric**: League management: leave, transfer ownership, delete
- [ ] **Ric**: Review and give feedback on popup UI/UX
- [ ] **Claude**: Fix bugs from testing feedback

## Phase 9: Polish and release

- [ ] Address Ric's Phase 8 feedback
- [ ] Final code review
- [ ] Real icons (replacing placeholders)
- [ ] Decide: sideload vs Chrome Web Store
- [ ] **Ric**: Set up Google OAuth consent screen branding (app name, logo, privacy policy) — required before publishing to Chrome Web Store or sharing with non-test users
- [ ] Warn users when playing NYT Mini without being logged into NYT (ANON key is unreliable; numeric key only available when logged in)
