---
version: 0.1.4
createdAt: 2026-03-31
updatedAt: 2026-04-07
---

# Architecture

How the system is built and why. Read this to recover context after clearing a conversation, understand how layers connect, and review past trade-offs.

For feature-level design (behaviours, edge cases, message protocol), see `spec.md`.
For the user's perspective, see `product.md`.

## System diagram

```
NYT Mini page (or future game pages)
    |
[Content Script]  -- game-specific extractor reads localStorage / DOM
    |
    | chrome.runtime.sendMessage
    |
[Background Service Worker]  -- auth, message routing, caching, Supabase client
    |  reads/writes               |  supabase-js
    v                             v
[chrome.storage.local]       [Supabase]  -- PostgreSQL + Auth
    ^
    |  reads
[Popup UI]  -- displays scores, stats, league management
```

## Layer responsibilities

### Content script
Injected into game-specific URL patterns. Runs the matching `GameExtractor`, detects puzzle completion, extracts solve data, and sends it to the background worker. Does NOT hold auth state, call Supabase, or persist data.

Each game implements the `GameExtractor` interface (`src/content/games/`). New games are added by implementing this interface and registering a URL pattern. See `extraction-strategy.md` for NYT Mini specifics.

### Background service worker
Central hub. Manages auth (Google OAuth via `chrome.identity`), records solves, serves queries from the popup, manages leagues, and maintains the caching layer. Does NOT touch page DOM or localStorage.

### Popup UI
Reads from the background worker via message passing. Displays scores, stats, league management. Does NOT call Supabase directly or read page data.

### Supabase
PostgreSQL database with Row-Level Security. Google OAuth provider. All DB access goes through the background worker's Supabase client.

## Caching & data strategy

### Why cache aggressively
The popup should open instantly with data, not show a loading spinner. Supabase free-tier limits (unlimited API requests, 5 GB egress) are generous — caching is for UX speed, not cost.

### Key insight: solves are immutable
A solve for a given `game + puzzleId` never changes once written. This means cached personal solves can be trusted indefinitely — no expiry needed, no cache-vs-DB consistency risk.

### Cache layers

| Cache | What | Where | Invalidation |
|-------|------|-------|-------------|
| **SolveStore** | All of the current user's personal solves | `chrome.storage.local` | Full pull on sign-in. Optimistic append on new solve. Clear on sign-out. Re-sync if >5 min stale. |
| **LeagueSolveCache** | League members' solves (for daily leaderboard) | `chrome.storage.local` | Cleared on new solve detection. Evict on league leave. Drop entries >30 days. Stats views fetch directly from DB (not from this cache). |
| **Subscribed games** | User's game subscriptions | `chrome.storage.local` | Append on subscribe. Full refresh on sign-in. Re-fetch if >1 hour stale. |

### What is NOT cached
- **Auth status**: always checked live (cheap, no DB call)
- **League metadata** (names, invite codes): fetched on popup open (small, needs to be current)

See `spec.md` for implementation details (methods, data shapes, message handlers).

## Database

### Schema overview

Five tables in three migration files (001–003). Full SQL lives in `supabase/migrations/`. DB is wiped and re-migrated during pre-production development.

| Table | Purpose | Key constraints |
|-------|---------|-----------------|
| `solves` | One row per user per puzzle. Global, not league-scoped. | `unique(user_id, game, puzzle_id)`, `solve_time_seconds 1–3600`, `metrics jsonb` for future multi-metric games, `solved_same_day boolean` |
| `leagues` | League metadata. Owner, invite code, max members. | `invite_code unique`, `max_members default 30` |
| `league_games` | Which games a league tracks. | PK `(league_id, game)`, cascade delete |
| `league_members` | Membership + per-league nickname. | PK `(league_id, user_id)`, `nickname max 30 chars`, cascade delete |
| `user_games` | Which games a user is subscribed to. | PK `(user_id, game)` |

### Row-Level Security

Three `SECURITY DEFINER` helper functions (`is_league_member`, `is_league_owner`, `share_league_for_game`) bypass RLS to avoid self-referential recursion.

- `solves`: insert own. Select own or co-members' (via `share_league_for_game()`).
- `leagues`: insert anyone. Select if member. Update/delete if owner.
- `league_games`: insert/delete if owner. Select if member.
- `league_members`: insert if owner or self-joining. Select if co-member. Update own row. Delete own or owner can remove.
- `user_games`: own rows only.

League creation uses `create_league()` SECURITY DEFINER function for atomic multi-table insert (avoids PostgREST CTE + RLS ordering issue).

### Multi-metric support
`solve_time_seconds` is the universal primary metric (every game has a time). The `metrics jsonb` column stores game-specific additional metrics (e.g., Spelling Bee: `{ "points": 45, "wordsFound": 12 }`). Each game declares its metric keys and display config in `constants.ts`.

## Stats: no materialised table

All stats computed client-side from raw solve data. No stats table in the DB. Data volumes are small (max 30 members × 365 days = ~11K solves/game/year), so fetching raw solves and computing in JS is fast enough. Adding new stat types is a JS change, not a migration.

Personal stats read from `SolveStore` (zero DB calls). League stats fetch all member solves for a game directly from DB (one call, no date filter), then filter/compute client-side for instant range switching. Chart.js (~60KB) renders line charts for both views. See `spec.md` for the full list of computed stats.

## Chrome permissions

```json
{
    "permissions": ["identity", "storage"],
    "host_permissions": ["https://www.nytimes.com/crosswords/*"]
}
```

- `identity`: Google OAuth via `chrome.identity.launchWebAuthFlow`
- `storage`: persist auth tokens, buffered solves, and caches
- `host_permissions`: content script injection (will expand as games are added)

## Trade-offs & decisions log

Numbered for easy reference. Add new entries at the bottom.

1. **No stats table** (2026-04-06): compute all stats client-side from raw solve data. Data volumes are tiny. Adding new stats = JS change, not migration. Revisit if data exceeds ~100K solves per league or computation becomes noticeably slow.

2. **Full-pull sync on sign-in** (2026-04-06): fetch ALL user solves from DB on every sign-in (~100KB even after years). Simpler than incremental sync (no first-sync detection, no cache corruption handling). Revisit if sign-in latency exceeds ~2s.

3. **Client-side date comparison for `solved_same_day`** (2026-04-06): uses user's local timezone (from OS) with a 6-hour grace period (solve counts as same-day if completed by 6 AM the day after `print_date`). Simpler than server-side TZ handling. Edge case: user changes timezone mid-day — accepted as rare.

4. **Unified league cache** (2026-04-06): one `LeagueSolveCache` serves both daily leaderboard and stats view, avoiding redundant storage. Stats view extends the cached range incrementally. Revisit if the two access patterns diverge significantly.

5. **Popup opens on fresh solves only** (2026-04-06): track shown `game+puzzleId` keys to avoid re-opening popup when revisiting completed puzzles. May revisit — some users might prefer always-open behaviour.

6. **League stats: full fetch, client-side filter** (2026-04-07): `get-league-stats` fetches all member solves for a game (no date filter) in one DB call. Client-side filtering enables instant range switching without round-trips. Data volume is small (~11K solves/game/year per league). Revisit if leagues grow past ~100K solves or initial fetch latency exceeds ~1s.
