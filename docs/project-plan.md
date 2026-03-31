---
version: 0.1.0
createdAt: 2026-03-31
updatedAt: 2026-03-31
---

# Project Plan

## Phase 0: Explore the NYT Mini page

- [x] Step 1: Inspect the DOM structure
- [x] Step 2: Watch for DOM mutations on completion
- [x] Step 3: Monitor network requests
- [x] Step 4: Look for JavaScript game state
- [x] Step 5: Check for custom events
- [x] Step 6: Examine localStorage / sessionStorage / cookies
- [x] Step 7: Determine the best data extraction strategy

Results: `archive/nyt-mini/initial-findings.md`. Strategy: `extraction-strategy.md`.

## Phase 1: Verify the extraction strategy

- [x] Step 1: Verify localStorage key discovery and structure
- [x] Step 2: Verify MutationObserver detects the congrats modal (and not false positives)
- [x] Step 3: Verify localStorage updates on completion
- [x] Step 4: Verify the combined flow (simulates what the content script will do)
- [x] Step 5: Verify the timer element class name

Instructions: `archive/nyt-mini/verification.md`. Results: `archive/nyt-mini/verification-findings.md`.

## Phase 2: Project scaffolding

- [x] **Claude**: Initialize npm project, install deps (`@supabase/supabase-js`, `typescript`, `vite`, `@crxjs/vite-plugin`, `vitest`, `@types/chrome`, `jsdom`)
- [x] **Claude**: TypeScript config (`tsconfig.json` — strict, ES2022, `@shared` path alias)
- [x] **Claude**: Vite config (`vite.config.ts` — CRXJS plugin, path alias, Vitest jsdom env)
- [x] **Claude**: Manifest (`manifest.json` — MV3, permissions, entry points, placeholder OAuth)
- [x] **Claude**: Stub entry points (content script, background worker, popup HTML/TS/CSS)
- [x] **Claude**: Placeholder icons (16, 48, 128), `.env.example`, `.gitignore`
- [x] **Claude**: Test setup (`src/test/vitest.setup.ts` — chrome.storage/runtime/identity mocks)
- [x] **Ric**: Verify `npm run build` succeeds, load `dist/` as unpacked extension in Chrome

## Phase 3: Shared types, constants, validation

- [x] **Claude**: Shared types (`src/shared/types.ts` — `SolveData`, `Solve`, `League`, `GameExtractor`, `MessageRequest`/`MessageResponse`)
- [x] **Claude**: Constants (`src/shared/constants.ts` — `GAMES`, `STORAGE_KEYS`, `VALIDATION` limits)
- [x] **Claude**: Validation (`src/shared/validation.ts` — `validateSolveData()`, `validateLeagueName()`, `isValidPrintDate()`)
- [x] **Claude**: Format helper (`src/shared/format.ts` — `formatTime()`)
- [x] **Claude**: Validation tests (`src/shared/__tests__/validation.test.ts` — 19 tests)

## Phase 4: Supabase setup

- [x] **Claude**: SQL migration — tables (`supabase/migrations/001_create_tables.sql`)
- [x] **Claude**: SQL migration — RLS policies (`supabase/migrations/002_rls_policies.sql`)
- [x] **Claude**: SQL migration — helper functions (`supabase/migrations/003_helper_functions.sql`)
- [x] **Ric**: Create Supabase project (free tier)
- [x] **Ric**: Enable Google OAuth provider in Supabase dashboard
- [x] **Ric**: Create Google OAuth client ID in Google Cloud Console (redirect URI: `chrome-extension://<id>`)
- [x] **Ric**: Copy Supabase URL + anon key into `.env`
- [x] **Ric**: Fill in `manifest.json` `oauth2.client_id` and `key`
- [x] **Ric**: Drop existing tables and re-run clean migrations 001–003 in Supabase SQL editor

## Phase 5: Content script (NYT Mini extractor)

- [x] **Claude**: Extractor registry (`src/content/games/index.ts` — URL pattern → extractor factory)
- [x] **Claude**: NYT Mini extractor (`src/content/games/nyt-mini.ts` — localStorage parsing, key selection, MutationObserver, polling, fallback)
- [x] **Claude**: Manual entry fallback (`src/content/manual-entry.ts` — Shadow DOM prompt)
- [x] **Claude**: Content script entry point (`src/content/index.ts` — lifecycle orchestration)
- [x] **Claude**: Logging utility (`src/content/log.ts` — debug/info/warn, togglable via LOG_LEVEL)
- [x] **Claude**: Extractor tests (`src/content/games/__tests__/nyt-mini.test.ts` — 28 tests)
- [x] **Claude**: Registry tests (`src/content/games/__tests__/registry.test.ts` — 4 tests)
- [ ] **Ric**: Test content script on live NYT Mini page (solve a puzzle, check console for `[PSL]` logs)

## Phase 6: Background service worker

- [x] **Claude**: Chrome storage adapter (`src/background/storage-adapter.ts`)
- [x] **Claude**: Supabase client (`src/background/supabase.ts`)
- [x] **Claude**: Auth module (`src/background/auth.ts` — Google OAuth, nonce hashing, token exchange)
- [x] **Claude**: Solve buffer (`src/background/buffer.ts` — buffer, flush, retry)
- [x] **Claude**: Message handler (`src/background/messages.ts` — all 11 message types)
- [x] **Claude**: Service worker entry point (`src/background/index.ts` — listener wiring, startup flush)
- [x] **Claude**: Buffer tests (`src/background/__tests__/buffer.test.ts` — 4 tests)
- [x] **Claude**: Auth tests (`src/background/__tests__/auth.test.ts` — 5 tests)
- [x] **Claude**: Message handler tests (`src/background/__tests__/messages.test.ts` — 13 tests)
- [ ] **Ric**: Test auth flow end-to-end (sign in via extension, verify Supabase session)

## Phase 7: Popup UI

- [x] **Claude**: HTML structure (`src/popup/popup.html` — 4 views: loading, sign-in, no-league, scores)
- [x] **Claude**: Styles (`src/popup/popup.css` — 380px popup, score table, date nav, league cards)
- [x] **Claude**: Popup logic (`src/popup/popup.ts` — view management, date nav, league CRUD, score rendering)
- [x] **Claude**: Format tests (`src/popup/__tests__/popup.test.ts` — 4 tests)
- [ ] **Ric**: Review and give feedback on UI/UX

## Phase 7b: Game subscriptions and aid tracking

Feature changes:

1. Users subscribe to games independently of leagues (auto-subscribe on first page load)
2. Aid tracking expanded from `used_aid: boolean` to `aids_used: string[]` (flexible per game)
    - NYT Mini aids derived from localStorage: `"check"` (checked cells), `"reveal"` (revealed cells)

- [x] **Claude**: Add `user_games` table to SQL migration (user_id, game, subscribed_at)
- [x] **Claude**: Add RLS policies for `user_games`
- [x] **Claude**: Change `solves.used_aid boolean` → `solves.aids_used text[]` in SQL
- [x] **Claude**: Update shared types (`SolveData.aidsUsed: string[]`, new message types `subscribe-game`, `get-subscribed-games`)
- [x] **Claude**: Update validation for `aidsUsed`
- [x] **Claude**: Update NYT Mini extractor to derive aids from `checked`/`revealed` arrays
- [x] **Claude**: Content script sends `subscribe-game` on page load
- [x] **Claude**: Background message handler: `subscribe-game` (upsert), `get-subscribed-games` (query)
- [x] **Claude**: Update popup to show subscribed games
- [x] **Claude**: Update all tests
- [x] **Ric**: Run updated SQL migrations in Supabase (consolidated into clean 001–003, run in Phase 4)

## Phase 8: Integration testing

- [ ] **Ric**: Full end-to-end test: install, sign in, create league, solve puzzle, see score in popup
- [ ] **Ric**: Test with second user: invite, join, both solve, both scores visible
- [ ] **Ric**: Test edge cases: old puzzle, page reload after solve, sign in after solve, manual entry
- [ ] **Ric**: League management: leave, transfer ownership, delete
- [ ] **Claude**: Fix bugs from testing feedback

## Phase 9: Polish and release

- [ ] Address Ric's Phase 8 feedback
- [ ] Final code review
- [ ] Real icons (replacing placeholders)
- [ ] Decide: sideload vs Chrome Web Store
- [ ] **Ric**: Set up Google OAuth consent screen branding (app name, logo, privacy policy) — required before publishing to Chrome Web Store or sharing with non-test users
- [ ] Warn users when playing NYT Mini without being logged into NYT (ANON key is unreliable; numeric key only available when logged in)
