---
version: 0.1.2
createdAt: 2026-03-31
updatedAt: 2026-04-03
---

# Spec

## Domain model

### Solve
```
user_id:            uuid
puzzle_id:          string (game-specific ID, e.g. "22149")
game:               string (e.g. "nyt-mini")
print_date:         date (puzzle's published date, NOT current date)
solve_time_seconds: integer (from extractor)
aids_used:          string[] (game-specific, e.g. ["check", "reveal"])
source:             string ("auto" or "manual")
solved_at:          timestamptz
```

Solves are global to the user. Not league-scoped. Leagues control visibility.

### League
```
id:          uuid
name:        string
owner_id:    uuid
invite_code: string (unique)
max_members: integer (default 30)
```

A league groups users. Games are added to a league separately. Limits: max 5 leagues owned per player, max 8 leagues joined per player (enforced in DB functions and client-side pre-checks).

League creation uses an atomic `create_league()` SECURITY DEFINER function (not direct INSERT) to avoid RLS ordering issues with PostgREST's CTE wrapping. The function inserts into `leagues`, `league_members`, and `league_games` in a single transaction.

### League Game
```
league_id: uuid
game:      string
```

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
game:          string (e.g. "nyt-mini")
subscribed_at: timestamptz
```

Users are auto-subscribed to a game when they first visit its page.

## Extraction architecture

Each game has a dedicated extractor module implementing `GameExtractor`. This keeps game-specific logic isolated and replaceable when sites change their implementation.

```
src/content/games/
    nyt-mini.ts       # NYT Mini extractor
    index.ts          # Registry: URL pattern -> extractor
```

The content script entry point checks the current URL against the registry, loads the matching extractor, and runs its lifecycle. See `extraction-strategy.md` for NYT Mini specifics.

## Behaviour

### Content script lifecycle

1. **Page load**: match URL to game extractor. Call `checkAlreadySolved()`. If solved, send `solve-detected`.
2. **Observe**: call `observeCompletion()`. On detection, send `solve-detected`.
3. **Fallback chain**: extractor primary -> extractor fallback -> manual entry prompt.
4. **Polling**: after congrats modal fires, poll localStorage every 100ms for up to 2s. Poll requires both `completionFraction === 1` AND `firstSolve > 0` before returning — NYT may write these fields at different times. If poll times out with `completionFraction` but no `firstSolve`, fall back to modal text time, then manual entry.

### Background worker lifecycle

1. **Startup**: init Supabase client. Flush buffered solves from `chrome.storage.local`.
2. **Auth**: Google OAuth via `chrome.identity.launchWebAuthFlow`. On sign-in, flush buffered solves.
3. **Solve recording** (`solve-detected`):
   - If not signed in: buffer in `chrome.storage.local`. Open the extension popup (`chrome.action.openPopup()`, Chrome 127+) so the sign-in button is visible. Update extension icon badge with buffered-solve count.
   - Dedup check (`user_id` + `game` + `puzzle_id`). Skip if exists.
   - Insert into `solves`.
4. **Score queries** (`get-scores`): query solves for league members, filtered by `print_date`. Only include solves where `game` is in the league's `league_games`.
5. **League management**: create (via `create_league()` RPC — generates invite code, adds owner as member, adds default game atomically), join (validate code, check member count < `max_members`), leave (remove membership, solves stay), transfer ownership, delete.

### Popup lifecycle

1. **Open**: check auth. Show sign-in, league setup, or scores.
2. **Scores view**: `get-leagues` then `get-scores` for each league. Render combined, leagues listed sequentially.
3. **Date navigation**: date picker filters `print_date`. Re-fetches.
4. **Unsync'd-solve awareness**: if user is not signed in and buffered solves exist, show a yellow notice below the sign-in button (e.g. "Solve saved — sign in to sync your score." or "N solves saved..."). Appears both when popup is opened by the user and when auto-opened after a solve.
5. **Puzzle-date-aware default**: on open, the popup reads `currentPuzzleDate` from `chrome.storage.local` (written by the content script). Date nav defaults to this date. A "↣ Today" link appears in the date nav when viewing a non-today date.
6. **Personal score card**: a card below the date nav showing "Your time" for the selected date and "Best ever" (fastest-ever for that game, via `SELECT MIN(solve_time_seconds)`). Visible even without leagues. NB: future games may use points or multiple metrics **(TBD)**.
7. **Player display names**: score table shows per-league nicknames from `league_members.nickname` (falls back to truncated UUID). On first sign-in, a prompt offers to set a default nickname (stored in `chrome.storage.local`). Users can change per-league nicknames via the settings cog. **(TBD)** DB-backed default nickname (profiles table).
8. **League settings dropdown**: a cog icon (Lucide settings SVG) in the league card header. Dropdown: rename league (owner), set my nickname, delete league (owner) / leave league (member). Icons use inline Lucide SVGs.
9. **Invite code copy button**: small copy icon (Lucide) beside the invite code. Copies to clipboard, shows checkmark for 1.5s.
10. **(TBD)** **Personal scores browsing**: users can browse their own solve history in the popup regardless of auth or league state. Data comes from a unified layer that merges buffered solves with DB-fetched solves. Presentation TBD — Phase 10 delivers the plumbing.

## Personal solves data layer (TBD)

Unified read path for a user's own solve history, independent of leagues. Three source states:

1. **Signed out**: only buffered solves exist (in `chrome.storage.local`). Convert `SolveData[]` to display format.
2. **Signed in, buffer empty**: fetch from DB (`solves` table, `user_id = auth.uid()`).
3. **Signed in, buffer non-empty**: fetch from DB AND read buffer. Merge: deduplicate by `(game, puzzleId)`. If both sources have a record, prefer the DB row (it has the canonical `id` and `created_at`). Buffer entries not in DB are likely in-flight (flush pending) — include them with a visual indicator (TBD).

**Caching**: fetched DB solves are cached in `chrome.storage.local` under a dedicated key (separate from the solve buffer). Cache is invalidated when: (a) a new `solve-detected` is processed, (b) buffer flush completes, (c) sign-in or sign-out occurs. TTL: TBD (possibly no expiry, just event-driven invalidation).

**Concurrency rules**:
- Buffer is the source of truth for unsynced solves; DB is the source of truth for synced solves.
- Reads snapshot the buffer at query start to avoid mid-iteration mutation.
- If a flush completes while the popup is rendering, the popup should treat the render as potentially stale (simplest: no-op, user sees it on next open; better: listen for a `solves-flushed` event and re-render).

## Message protocol

| Message | From | To | Payload | Response |
|---------|------|----|---------|----------|
| `solve-detected` | content | background | `{ puzzleId, game, printDate, solveTimeSeconds, aidsUsed, solvedAt, source }` | `{ ok }` or `{ error }` |
| `get-auth-status` | popup/content | background | -- | `{ signedIn, user? }` |
| `sign-in` | popup | background | -- | `{ ok, user }` or `{ error }` |
| `sign-out` | popup | background | -- | `{ ok }` |
| `get-scores` | popup | background | `{ leagueId, printDate }` | `{ solves: Solve[] }` |
| `get-leagues` | popup | background | -- | `{ leagues: League[] }` |
| `create-league` | popup | background | `{ name }` | `{ ok, league }` or `{ error }` |
| `join-league` | popup | background | `{ inviteCode }` | `{ ok, league }` or `{ error }` |
| `leave-league` | popup | background | `{ leagueId }` | `{ ok }` or `{ error }` |
| `delete-league` | popup | background | `{ leagueId }` | `{ ok }` or `{ error }` |
| `transfer-ownership` | popup | background | `{ leagueId, newOwnerId }` | `{ ok }` or `{ error }` |
| `subscribe-game` | content | background | `{ game }` | `{ ok }` — also auto-adds game to all user's leagues |
| `get-subscribed-games` | popup | background | -- | `{ games: UserGame[] }` |
| `rename-league` | popup | background | `{ leagueId, name }` | `{ ok }` or `{ error }` |
| `set-nickname` | popup | background | `{ leagueId, nickname }` | `{ ok }` or `{ error }` |
| `get-personal-score` | popup | background | `{ game, printDate }` | `{ personalScore: { solve, bestTime } }` |
| `get-personal-solves` **(TBD)** | popup | background | `{ game?, limit?, offset? }` | `{ solves: Solve[] }` — merged from DB + buffer, deduped by `game + puzzleId` |

## Edge cases

| Case | Handling |
|------|----------|
| Solve before sign-in | Buffer in `chrome.storage.local`. Flush on sign-in. Open popup (`chrome.action.openPopup()`), show buffered-solve count on icon badge, display unsync message on sign-in view. |
| Solve on different device | Not captured. Extension only records on installed device. |
| Game site changes extraction format | Extractor module updated independently. Fallback chain (modal text, manual) covers interim. |
| Page load after already solving | `checkAlreadySolved()` sends solve. Background deduplicates. |
| Multiple localStorage keys (numeric + ANON) | Prefer numeric-ID key (logged-in user). Fall back to ANON only if no numeric key exists and its `printDate` matches the URL date. Validate `printDate` against the URL (archive puzzles) or today/yesterday (daily puzzles). |
| Supabase down | Buffer in `chrome.storage.local`. Retry on next startup. |
| Old puzzle solved | `printDate` from extractor is the puzzle's date. Recorded correctly. |
| User in multiple leagues | Solve stored once. Visible in all leagues that include the game. |
| User leaves league | Solves stay in DB. User loses visibility. Can rejoin later. |
| League at max capacity (30) | Join rejected with error message. |
| User joins league they're already in | Friendly error: "You are already a member of this league" (catches DB duplicate key). |
| User tries to create >5 leagues | Rejected: "You can own at most 5 leagues" (DB + client check). |
| User tries to join >8 leagues | Rejected: "You can join at most 8 leagues" (DB + client check). |
| Owner deletes league | League and memberships cascade-deleted. Solves remain (global). |
| Owner transfers then leaves | New owner set first, then old owner can leave. |
| Personal solves: signed out **(TBD)** | Show buffered solves only (from `chrome.storage.local`). No DB fetch. |
| Personal solves: signed in, no league **(TBD)** | Fetch user's solves from DB. Merge with any remaining buffer entries (buffer may have solves from before sign-in that haven't flushed yet). Deduplicate by `game + puzzleId`, prefer DB record. |
| Personal solves: buffer flush race **(TBD)** | If buffer flush completes mid-query, the query result may be stale. Mitigate by: (a) snapshot buffer at query start, (b) re-query if a flush event fires during render, or (c) accept eventual consistency (simplest — user can refresh). |
| Personal solves: new solve during view **(TBD)** | When a `solve-detected` message arrives while popup is open, append the new solve to the displayed list (or invalidate cache and re-fetch). |

## Extension icon badge

The extension icon badge shows the count of buffered (unsynced) solves. Updated when:
- A solve is buffered (not signed in) — set badge to buffer count
- Buffer is flushed (sign-in or successful sync) — clear badge
- Extension starts up with existing buffered solves — set badge to buffer count

Badge text: the count as a string (e.g. "2"). Badge background colour: `#4a6cf7` (brand blue).

## Aid display mapping

Aid emojis are game-scoped. Each game defines a mapping from aid identifier to display emoji and tooltip label. Stored as a shared constant.

| Game | Aid | Emoji | Tooltip |
|------|-----|-------|---------|
| `nyt-mini` | `check` | ✅ | "Used Check" |
| `nyt-mini` | `reveal` | 👁️ | "Used Reveal" |

Future games may define different aids or no aids at all.

## Validation

- `solve_time_seconds`: > 0, < 3600
- `puzzle_id`: non-empty string
- `game`: non-empty string, must be a known game identifier
- `print_date`: valid date, not in the future
- `solved_at`: valid ISO timestamp
- `invite_code`: non-empty, exists in `leagues` table
- `source`: "auto" or "manual"
- League name: non-empty, max 50 chars
- Member count: enforced < `max_members` on join
- Dedup: `unique(user_id, game, puzzle_id)` at DB level

## Failure modes

| Failure | User sees | System does |
|---------|-----------|-------------|
| Extractor primary fails | Nothing yet | Try fallback parser |
| Fallback parser fails | Manual entry prompt | Log error |
| Background not responding | Popup: "Extension error" | Content script buffers |
| Supabase insert fails | Nothing (silent) | Buffer in `chrome.storage.local` |
| Auth token expired | Popup: "Sign in" button | Clear session |

## Testing strategy

### Unit tests (Vitest)
- NYT Mini extractor: localStorage parsing, modal text parsing
- Solve data validation
- Dedup logic
- Invite code generation
- Extractor registry URL matching

### Integration tests
- Content script extraction with mock DOM + localStorage
- Background message handling with mock Supabase
- Score queries filtered by league membership and game

### Manual testing
- Full flow: solve -> popup -> verify DB row
- Old puzzle: solve past-date puzzle, verify correct `print_date`
- Edge cases: re-solve after reset, page reload, sign in after solve
- League: create, invite, join, leave, delete

## File structure

```
src/
    content/
        games/
            nyt-mini.ts   # NYT Mini GameExtractor implementation
            index.ts      # URL pattern -> extractor registry
        manual-entry.ts   # Manual fallback UI
        log.ts            # Logging utility (debug/info/warn, togglable)
        index.ts          # Content script entry point
    background/
        supabase.ts       # Supabase client init
        auth.ts           # Google OAuth flow
        messages.ts       # Message handler
        buffer.ts         # chrome.storage.local solve buffer
        background.ts     # Service worker entry point
    popup/
        popup.html
        popup.ts
        popup.css
    shared/
        types.ts          # Shared types (Solve, League, Message, etc.)
        constants.ts      # Storage keys, game identifiers, league limits
        validation.ts     # Solve data and league name validation
        format.ts         # Time formatting (M:SS)
manifest.json
vite.config.ts
```
