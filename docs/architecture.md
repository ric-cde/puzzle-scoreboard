---
version: 0.1.0
createdAt: 2026-03-31
updatedAt: 2026-03-31
---

# Architecture

## System diagram

```
NYT Mini page (or future game pages)
    |
[Content Script]  -- game-specific extractor reads localStorage / DOM
    |
    | chrome.runtime.sendMessage
    |
[Background Service Worker]  -- Supabase client, auth, message routing
    |
    | supabase-js
    |
[Supabase]  -- PostgreSQL + Auth
    |
[Popup UI]  -- queries via background worker, displays scores
```

## Content Script

**Injected into:** game-specific URL patterns (e.g. `https://www.nytimes.com/crosswords/game/mini*`)

**Responsibilities:**
- Run game-specific extractor (modular: one extractor per game)
- Detect puzzle completion (MutationObserver or game-specific trigger)
- Extract solve data (time, puzzle ID, date, aid usage)
- Fall back to modal text parsing, then manual entry prompt
- Check for already-solved state on page load
- Send extracted data to background worker

**Does NOT:** hold auth state, call Supabase, persist data.

**Extractor interface** (each game implements):
```ts
interface GameExtractor {
    game: string                    // e.g. "nyt-mini"
    checkAlreadySolved(): SolveData | null
    observeCompletion(callback: (data: SolveData) => void): void
    parseFallbackTime(element: Element): number | null
}
```

## Background Service Worker

**Responsibilities:**
- Initialize Supabase client
- Manage Google OAuth via `chrome.identity`
- Record solves (dedup on `user_id` + `game` + `puzzle_id`)
- Serve score queries from popup (filtered by league membership and game)
- Manage leagues: create, join, leave, transfer ownership, delete
- Manage league games: add/remove games from a league
- Buffer failed writes in `chrome.storage.local`, flush on retry/startup

**Does NOT:** touch page DOM or localStorage.

## Popup UI

**Responsibilities:**
- Auth UI (sign in/out)
- League management (create, join via invite code, leave, transfer ownership, delete)
- Combined view of all leagues with scores per puzzle date
- Date picker to view scores for any date
- Invite section with code + instructions (owner only)

**Does NOT:** read page data, call Supabase directly.

## Supabase

### Schema

```sql
create table solves (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references auth.users(id) not null,
    puzzle_id text not null,
    game text not null,
    print_date date not null,
    solve_time_seconds integer not null,
    aids_used text[] not null default '{}',
    source text not null default 'auto',  -- 'auto' or 'manual'
    solved_at timestamptz not null,
    created_at timestamptz not null default now(),
    unique(user_id, game, puzzle_id),
    constraint chk_solve_time check (solve_time_seconds >= 1 and solve_time_seconds <= 3600),
    constraint chk_source check (source in ('auto', 'manual'))
);

create table user_games (
    user_id uuid references auth.users(id) not null,
    game text not null,
    subscribed_at timestamptz not null default now(),
    primary key (user_id, game)
);

create table leagues (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    owner_id uuid references auth.users(id) not null,
    invite_code text unique not null,
    max_members integer not null default 30,
    created_at timestamptz not null default now()
);

create table league_games (
    league_id uuid references leagues(id) on delete cascade not null,
    game text not null,
    added_at timestamptz not null default now(),
    primary key (league_id, game)
);

create table league_members (
    league_id uuid references leagues(id) on delete cascade not null,
    user_id uuid references auth.users(id) not null,
    joined_at timestamptz not null default now(),
    primary key (league_id, user_id)
);
```

### Row-Level Security

Three `security definer` helper functions (`is_league_member`, `is_league_owner`, `share_league_for_game`) bypass RLS to avoid self-referential recursion (e.g. a policy on `league_members` cannot subquery `league_members`).

- `solves`: insert own rows only. Select own rows, or rows where `user_id` is a co-member of a league that includes the solve's `game` (via `share_league_for_game()`).
- `leagues`: insert (anyone, becomes owner). Select where user is member (via `is_league_member()`). Update/delete where user is owner.
- `league_games`: insert/delete where user is league owner (via `is_league_owner()`). Select where user is league member.
- `league_members`: insert where user is league owner or user is self-joining with valid invite code. Select where user is a co-member (via `is_league_member()`). Delete own membership or owner can remove.
- `user_games`: insert/select/delete own rows only.

## Chrome permissions

```json
{
    "permissions": ["identity", "storage"],
    "host_permissions": ["https://www.nytimes.com/crosswords/*"]
}
```

- `identity`: Google OAuth via `chrome.identity.launchWebAuthFlow`
- `storage`: persist auth tokens and buffered solves
- `host_permissions`: content script injection (will expand as games are added)
