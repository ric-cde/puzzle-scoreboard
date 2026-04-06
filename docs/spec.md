---
version: 0.1.2
createdAt: 2026-03-31
updatedAt: 2026-04-06
---

# Spec

Design and implementation reference. Used to (A) map out features before coding, and (B) look up how a feature works later. This is the working doc for Claude and Ric during implementation.

For system-level architecture, caching rationale, DB schema, and trade-offs, see `architecture.md`.
For the user's perspective, see `product.md`.

## Domain model

### Solve
```
user_id:            uuid
puzzle_id:          string (game-specific ID, e.g. "22149")
game:               string (e.g. "nyt-mini")
print_date:         date (puzzle's published date, NOT current date)
solve_time_seconds: integer (from extractor)
aids_used:          string[] (game-specific, e.g. ["check", "reveal"])
metrics:            jsonb (game-specific additional metrics, default {})
solved_same_day:    boolean (true if solved within 30-hour window of print_date)
source:             string ("auto" or "manual")
solved_at:          timestamptz
```

Solves are global to the user. Not league-scoped. Leagues control visibility.

### League
```
id:          uuid
name:        string (max 50 chars)
owner_id:    uuid
invite_code: string (unique)
max_members: integer (default 30)
```

Limits: max 5 owned, max 8 joined (enforced in DB + client).

### League Member
```
league_id: uuid
user_id:   uuid
nickname:  text (nullable, max 30 chars — per-league display name)
```

Owner is always a member.

### User Game (subscription)
```
user_id:       uuid
game:          string
subscribed_at: timestamptz
```

Auto-subscribed on first page visit. Also auto-adds game to all user's leagues.

## Feature behaviours

### Content script lifecycle

1. **Page load**: match URL to game extractor. Call `checkAlreadySolved()`. If solved, send `solve-detected`. Poll for up to 5s if localStorage not yet populated.
2. **Observe**: call `observeCompletion()`. On detection, send `solve-detected`.
3. **Fallback chain**: extractor primary → extractor fallback → manual entry prompt.
4. **Polling after modal**: poll localStorage every 100ms for up to 2s. Requires both `completionFraction === 1` AND `firstSolve > 0`. If poll times out, fall back to modal text time, then manual entry.
5. **Puzzle date storage**: stores `currentPuzzleDate` in `chrome.storage.local` for popup default.

### Background worker lifecycle

1. **Startup**: init Supabase client. Flush buffered solves. Update icon badge.
2. **Auth**: Google OAuth via `chrome.identity.launchWebAuthFlow`. On sign-in, full-pull sync to `SolveStore`, flush buffer.
3. **Solve recording** (`solve-detected`):
   - Signed in: upsert to DB (dedup on `user_id + game + puzzle_id`), append to `SolveStore`. Compute `solved_same_day` (local TZ, 6-hour grace).
   - Not signed in: buffer in `chrome.storage.local`, set icon badge.
   - Open popup for fresh solves (guard: skip if `game+puzzleId` already triggered popup). Store `psl_last_solved_game`.
4. **Score queries** (`get-scores`): read from `LeagueSolveCache`, trigger background refresh from DB.
5. **Personal score** (`get-personal-score`): read from `SolveStore` (zero DB calls).
6. **Personal solves** (`get-personal-solves`): return full history from `SolveStore`, optionally filtered by game/date range.
7. **League stats** (`get-league-stats`): read from `LeagueSolveCache`, run `computeStats()`. Default range: past 7 days.
8. **League management**: create (atomic RPC), join (validate code, check capacity), leave, transfer, delete, rename.

### Popup lifecycle

1. **Open**: check auth. Read `psl_last_solved_game` and `currentPuzzleDate` to set game picker and date nav defaults.
2. **Signed out**: sign-in button. Buffered-solve notice if applicable.
3. **First sign-in**: nickname prompt (stored locally as default, auto-applied on league create/join).
4. **Game picker**: dropdown of subscribed games. Default: last-solved game > current page game > first subscribed. Changing game re-fetches all displayed data.
5. **Personal score card**: "Your time" for selected date + "Best ever". From `SolveStore` (instant).
6. **Leagues section**: league cards with scores table, settings cog, invite section (owner). League scores from `LeagueSolveCache` with background refresh.
7. **Date navigation**: arrows, date picker, "↣ Today" link. Personal score reads from cache (instant). League scores fetched with cooldown/debounce (1s, escalating to 2s after 5+ rapid clicks, 5s cooldown window).
8. **Personal stats view** **(TBD)**: accessible from personal score card. Solve history list, filterable by date range. All from `SolveStore`.
9. **League stats view** **(TBD)**: accessible from league card. Stats table/cards + solve-time chart. Filterable by time range (week, month, year-so-far, 1 year, all-time). Default: past 7 days.

## Cache implementation design

For rationale and invalidation rules, see `architecture.md`. This section covers the implementation contracts.

### SolveStore (`src/background/solve-store.ts`)

Stores all personal solves in `chrome.storage.local` under a single key. Map of `{game}_{puzzleId}` → solve record.

**Methods:**
- `getAll(game?)` — all solves, optionally filtered by game
- `getByDate(game, date)` — single solve for a game + date
- `getBest(game)` — fastest solve time for a game
- `put(solve)` — add or overwrite a single solve
- `putMany(solves)` — bulk add (used on sign-in sync)
- `clear()` — wipe store (used on sign-out)

**Merge with buffer:** on sign-in sync, dedup by `game + puzzleId`. Prefer DB record when both exist (it has canonical `id` and `created_at`).

### LeagueSolveCache (`src/background/league-cache.ts`)

Stores league members' solves. Keyed by `{leagueId}_{game}`.

**Entry shape:**
```ts
{
    solves: Solve[],
    members: LeagueMemberInfo[],
    fetchedRange: { from: string, to: string }  // date strings
}
```

**Behaviour:**
- Daily leaderboard: filter `solves` by date. Background refresh for current date on every popup open.
- Stats view: filter `solves` by date range. When user widens the time-range filter, fetch only the missing portion from DB and merge into existing `solves` array, extending `fetchedRange`.
- Popup receives updates via `cache-updated` event (`chrome.storage.onChanged` or dedicated message) and re-renders.

## Stats computation (`computeStats()`)

`src/shared/stats.ts`. Takes an array of solves + user IDs + date range. Time-range filter applied before computation. Returns:

**Per-member:** fastest time, slowest time, average time, median time, total solves, win count (rank 1 for the day), current win streak, longest win streak, current solve streak (consecutive days), longest solve streak.

**Overall:** ties per day, most-improved member **(TBD)**.

Game-specific metrics from `metrics` jsonb included in per-member stats when present.

## Same-day solve detection

`solved_same_day` is `true` if the solve happens within a 30-hour window: midnight on `print_date` to 6 AM the following day (user's local timezone). Computed at write time in the background worker using `new Date()` (inherits OS timezone). Used for streak tracking and congratulations messages.

## Message protocol

| Message | From | To | Payload | Response |
|---------|------|----|---------|----------|
| `solve-detected` | content | background | `SolveData` | `{ ok }` or `{ error }` |
| `get-auth-status` | popup | background | — | `{ ok, user? }` |
| `sign-in` | popup | background | — | `{ ok, user }` or `{ error }` |
| `sign-out` | popup | background | — | `{ ok }` |
| `get-scores` | popup | background | `{ leagueId, printDate }` | `{ solves, members }` — from cache + background refresh |
| `get-leagues` | popup | background | — | `{ leagues }` |
| `create-league` | popup | background | `{ name }` | `{ ok, league }` or `{ error }` |
| `join-league` | popup | background | `{ inviteCode }` | `{ ok, league }` or `{ error }` |
| `leave-league` | popup | background | `{ leagueId }` | `{ ok }` or `{ error }` |
| `delete-league` | popup | background | `{ leagueId }` | `{ ok }` or `{ error }` |
| `transfer-ownership` | popup | background | `{ leagueId, newOwnerId }` | `{ ok }` or `{ error }` |
| `subscribe-game` | content | background | `{ game }` | `{ ok }` — also auto-adds to leagues |
| `get-subscribed-games` | popup | background | — | `{ games }` |
| `rename-league` | popup | background | `{ leagueId, name }` | `{ ok }` or `{ error }` |
| `set-nickname` | popup | background | `{ leagueId, nickname }` | `{ ok }` or `{ error }` |
| `get-personal-score` | popup | background | `{ game, printDate }` | `{ personalScore }` — from SolveStore |
| `get-personal-solves` | popup | background | `{ game?, dateRange? }` | `{ solves }` — from SolveStore |
| `get-league-stats` | popup | background | `{ leagueId, game, dateRange }` | `{ stats }` — from LeagueSolveCache + computeStats() |

## Edge cases

| Case | Handling |
|------|----------|
| Solve before sign-in | Buffer in `chrome.storage.local`. Flush on sign-in. Open popup, show notice, set icon badge. |
| Solve on different device | Not captured. Extension only records on installed device. |
| Game site changes extraction format | Extractor module updated independently. Fallback chain covers interim. |
| Page load after already solving | `checkAlreadySolved()` sends solve. Background deduplicates. Popup not re-opened (fresh-solve guard). |
| Multiple localStorage keys (numeric + ANON) | Prefer numeric-ID key. Validate `printDate` against URL or today/yesterday. |
| Supabase down | Buffer in `chrome.storage.local`. Retry on startup. |
| Old puzzle solved | `printDate` from extractor. Recorded correctly. `solved_same_day` will be `false`. |
| User in multiple leagues | Solve stored once. Visible in all leagues that include the game. |
| User leaves league | Solves stay in DB. User loses visibility. Can rejoin. League cache evicted. |
| League at max capacity | Join rejected with error message. |
| Already a league member | Friendly error (catches DB duplicate key). |
| League limit exceeded | Rejected with limit message (DB + client check). |
| Owner deletes league | Memberships cascade-deleted. Solves remain. |
| Owner transfers then leaves | New owner set first, then old owner can leave. |
| Cache stale on popup open | Show cached data immediately. Background refresh. Re-render if changed via `cache-updated` event. |
| New solve while popup open | Append to SolveStore, fire `cache-updated`. Popup re-renders. |
| Stats range widened | `LeagueSolveCache` fetches only the missing date range portion from DB. |

## Validation

- `solve_time_seconds`: 1–3600
- `puzzle_id`: non-empty string
- `game`: non-empty, known game identifier
- `print_date`: valid date, not in the future
- `solved_at`: valid ISO timestamp
- `source`: "auto" or "manual"
- `metrics`: valid JSON object (game-specific schema)
- League name: non-empty, max 50 chars
- Nickname: 1–30 chars (or null)
- Invite code: non-empty, exists in `leagues`
- Member count: enforced < `max_members` on join
- Dedup: `unique(user_id, game, puzzle_id)` at DB level

## Failure modes

| Failure | User sees | System does |
|---------|-----------|-------------|
| Extractor primary fails | Nothing yet | Try fallback parser |
| Fallback parser fails | Manual entry prompt | Log error |
| Background not responding | Popup: "Extension error" | Content script buffers |
| Supabase insert fails | Nothing (silent) | Buffer in `chrome.storage.local` |
| Auth token expired | Popup: "Sign in" button | Clear session, proactive refresh in `getCurrentUserId()` |
| Cache read fails | Loading state briefly | Fall back to DB fetch |

## Testing strategy

### Unit tests (Vitest)
- NYT Mini extractor: localStorage parsing, modal text parsing
- Solve data validation
- Dedup logic
- Extractor registry URL matching
- `computeStats()`: synthetic solve data, edge cases (ties, gaps, single-member leagues)
- `SolveStore`: put, merge, getByDate, getBest
- Same-day solve detection: timezone edge cases, grace period boundaries

### Integration tests
- Content script extraction with mock DOM + localStorage
- Background message handling with mock Supabase
- Score queries filtered by league membership and game
- Cache hit/miss/refresh flows

### Manual testing
- Full flow: solve → popup → verify DB row
- Old puzzle: solve past-date puzzle, verify correct `print_date`
- Edge cases: re-solve after reset, page reload, sign in after solve
- League: create, invite, join, leave, delete
- Game picker: switch games, verify data updates
- Stats view: time range filters, streak computation

## Aid display mapping

Game-scoped. Stored in `AID_EMOJI_MAP` constant.

| Game | Aid | Emoji | Tooltip |
|------|-----|-------|---------|
| `nyt-mini` | `check` | ✅ | "Used Check" |
| `nyt-mini` | `reveal` | 👁️ | "Used Reveal" |

## Extension icon badge

Shows count of buffered (unsynced) solves. Updated on: buffer write, buffer flush, startup with existing buffer. Badge colour: `#4a6cf7`.
