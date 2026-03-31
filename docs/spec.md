---
version: 0.1.0
createdAt: 2026-03-31
updatedAt: 2026-03-31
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

A league groups users. Games are added to a league separately.

### League Game
```
league_id: uuid
game:      string
```

### League Member
```
league_id: uuid
user_id:   uuid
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

### Background worker lifecycle

1. **Startup**: init Supabase client. Flush buffered solves from `chrome.storage.local`.
2. **Auth**: Google OAuth via `chrome.identity.launchWebAuthFlow`. On sign-in, flush buffered solves.
3. **Solve recording** (`solve-detected`):
   - If not signed in: buffer in `chrome.storage.local`.
   - Dedup check (`user_id` + `game` + `puzzle_id`). Skip if exists.
   - Insert into `solves`.
4. **Score queries** (`get-scores`): query solves for league members, filtered by `print_date`. Only include solves where `game` is in the league's `league_games`.
5. **League management**: create (generate invite code, add owner as member, add default game), join (validate code, check member count < `max_members`), leave (remove membership, solves stay), transfer ownership, delete.

### Popup lifecycle

1. **Open**: check auth. Show sign-in, league setup, or scores.
2. **Scores view**: `get-leagues` then `get-scores` for each league. Render combined, leagues listed sequentially.
3. **Date navigation**: date picker filters `print_date`. Re-fetches.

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
| `subscribe-game` | content | background | `{ game }` | `{ ok }` |
| `get-subscribed-games` | popup | background | -- | `{ games: UserGame[] }` |

## Edge cases

| Case | Handling |
|------|----------|
| Solve before sign-in | Buffer in `chrome.storage.local`. Flush on sign-in. |
| Solve on different device | Not captured. Extension only records on installed device. |
| Game site changes extraction format | Extractor module updated independently. Fallback chain (modal text, manual) covers interim. |
| Page load after already solving | `checkAlreadySolved()` sends solve. Background deduplicates. |
| Multiple localStorage keys (numeric + ANON) | Prefer numeric-ID key (logged-in user). Fall back to ANON only if no numeric key exists and its `printDate` matches the URL date. Validate `printDate` against the URL (archive puzzles) or today/yesterday (daily puzzles). |
| Supabase down | Buffer in `chrome.storage.local`. Retry on next startup. |
| Old puzzle solved | `printDate` from extractor is the puzzle's date. Recorded correctly. |
| User in multiple leagues | Solve stored once. Visible in all leagues that include the game. |
| User leaves league | Solves stay in DB. User loses visibility. Can rejoin later. |
| League at max capacity (30) | Join rejected with error message. |
| Owner deletes league | League and memberships cascade-deleted. Solves remain (global). |
| Owner transfers then leaves | New owner set first, then old owner can leave. |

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
        constants.ts      # Storage keys, game identifiers
manifest.json
vite.config.ts
```
