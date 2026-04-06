---
version: 0.1.2
createdAt: 2026-03-31
updatedAt: 2026-04-06
---

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Chrome extension (Manifest V3) that tracks puzzle solve times across leagues. Users create/join leagues, and scores are automatically recorded when members complete supported games. MVP game: NYT Mini crossword. Currently in **Phase 10** (caching layer, stats, game picker). Phases 2–9 complete.

## Tech Stack

- **Language**: TypeScript
- **Extension**: Chrome Manifest V3 (content script, popup, background service worker)
- **Backend**: Supabase (PostgreSQL + Google OAuth)
- **Build**: Vite
- **Package manager**: npm
- **Testing**: Vitest
- **Target page (MVP)**: `https://www.nytimes.com/crosswords/game/mini`

## Build Commands

- `npm run build` — typecheck + build to `dist/`
- `npm test` — run Vitest tests
- `npm run typecheck` — typecheck only

## Code Conventions

- Use tab indentation (tab size: 4)
- Use ES modules (`import`/`export`) syntax
- Destructure imports when possible (`import { foo } from 'bar'`)
- Typecheck after making a series of code changes
- When referencing steps in `project-plan.md`, use the phase number/letter plus a step letter or number (e.g. "Phase 4 step 3", "Phase 7b item 2"). If a step is inserted later and would disrupt existing numbering, use a subletter (e.g. "4a", "B2") rather than renumbering everything
- When refactoring code to fix a bug, add a brief inline comment explaining _why_ the code is written that way, so it isn't accidentally reverted later
- When documenting a feature that is planned but not yet implemented, flag it with **(TBD)** so it's clearly distinguishable from current behaviour

## Key Design Decisions

- **Leagues, not friendships**: users create/join leagues (max 30 members). Leagues can have multiple games. Solves are global to the user; leagues control visibility.
- **Modular extraction**: each game has a dedicated `GameExtractor` module (`src/content/games/`). New games are added by implementing the extractor interface. Extractors may need updating when game sites change.
- **NYT Mini extraction**: `firstSolve` from localStorage key `games-state-crossword_mini/{numericUserId}`. Key selection prefers the numeric-ID key over ANON, and validates `printDate` against the URL (archive) or today/yesterday (daily). Triggered by MutationObserver on congrats modal, with polling (up to 2s) to handle a timing race where localStorage updates after the modal fires. Fallback: modal text parsing, then manual entry. See `docs/extraction-strategy.md`.
- **Puzzle date from source**: `printDate` comes from the game's localStorage/data, NOT the current date. Solving an old puzzle records the correct historical date.
- **Aggressive local caching**: personal solves cached in `SolveStore` (`chrome.storage.local`), league solves in `LeagueSolveCache`. Popup reads cache first (instant), background syncs from DB. Solves are immutable, so cache is safe to trust. See `docs/architecture.md` for full caching strategy and trade-off log.
- **Client-side stats**: no stats table. All stats computed in JS from cached solve data. Data volumes are small (~11K solves/game/year per league). New stat types = JS change, not migration.

## Documentation

| File                          | Purpose                                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `docs/overview.md`            | Product vision and feature brainstorming (user-maintained)                                                               |
| `docs/product.md`             | How the app works from the user's perspective                                                                            |
| `docs/architecture.md`        | How the system is built and why: layers, caching strategy, DB overview, trade-off log                                    |
| `docs/spec.md`                | Design/implementation doc: domain model, feature behaviours, cache contracts, message protocol, edge cases, testing      |
| `docs/stack.md`               | Tech stack summary                                                                                                       |
| `docs/extraction-strategy.md` | How solve data is extracted from the NYT Mini page                                                                       |
| `docs/project-plan.md`        | Phase checklist and progress                                                                                             |
| `docs/instructions.md`        | Temporary how-to for user for current Phase: e.g. steps to set up tools or configure services (DB, CI/CD, Chrome, etc.). |
| `docs/archive/nyt-mini/`      | NYT Mini exploration findings and verification results                                                                   |

### Doc versioning

All `.md` files in `docs/` and `CLAUDE.md` have YAML frontmatter with `version`, `createdAt`, and `updatedAt`. Update `updatedAt` and `version` each time you edit a doc. Version tracks the project version at time of last edit (currently `0.1.0`). Stale docs may be moved to `docs/archive/` to reduce context.
