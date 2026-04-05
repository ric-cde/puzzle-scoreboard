---
version: 0.1.0
createdAt: 2026-03-31
updatedAt: 2026-04-03
---

# Data Extraction Strategy

## What we learned

**Four viable data sources exist, each with the solve time:**

| Source | Where | Time field | Format | Trigger |
|--------|-------|------------|--------|---------|
| Congrats modal DOM | `div.modal-system-container` added to DOM | Text: "You solved The Mini in 3:57" or "in 52 seconds" | Human string (M:SS or "N seconds") | MutationObserver |
| `POST /svc/games/state` | Network request on completion | `game_data.playTimeSeconds` | Integer (seconds) | Fetch interception |
| `PUT /svc/crosswords/v6/game.json` | Network request on completion | Response `calcs.secondsSpentSolving` | Integer (seconds) | Fetch interception |
| localStorage | `games-state-crossword_mini/{userId}` | `states[0].data.firstSolve` | Integer (seconds) | Read on demand |

**Key localStorage fields:**

| Field | Description |
|-------|-------------|
| `firstSolve` | Time in seconds of the user's first completion. **Persists through timer resets.** This is our primary solve time source. |
| `playTimeSeconds` | Current solve time. Resets to 0 after timer reset. Matches `firstSolve` on first solve. |
| `completionFraction` | 0 to 1. Equals 1 when solved. |
| `firstSolveDate` | ISO timestamp of first completion (e.g. `"2026-03-13T22:17:55.000+00:00"`) |
| `firstSolveUsedAid` | Boolean. True if user used check/reveal/autocheck on first solve. |
| `firstSolveRevealedOrReset` | Boolean. True if user revealed answers or reset before first solve. |
| `checked` | Array of cell indices that were checked (autocheck counts). |
| `revealed` | Array of cell indices that were revealed. |
| `isTimerReset` | Boolean. True if the timer was reset after first solve. |
| `puzzleId` | Unique puzzle identifier (at state level, not inside data). |
| `printDate` | Puzzle date string e.g. `"2024-08-02"` (at state level). |

**Verified DOM details:**

- Timer element: `div.timer-count` (hyphen, not underscore)
- Congrats modal: `div.modal-system-container` (no additional sub-class, unlike pause modal which has `pause-modal`)
- Pause modal: `div.modal-system-container.pause-modal` -- distinguished by text containing "paused" vs "Congratulations"

## Strategy evaluation

**DOM observation (congrats modal)** -- GOOD trigger, OK data source
- The modal reliably appears on completion (Redux action `crossword/modal/OPEN_MODAL {name: 'Congrats'}` fires)
- Time is a human-readable string ("3:57" or "52 seconds") that needs parsing
- Class name `modal-system-container` is stable (not CSS-module hashed)
- Also used for the Pause modal -- must check text content to distinguish
- Shows the current solve time (not necessarily the first solve time after a reset)

**Network interception** -- RICH data, INVASIVE method
- Requires monkey-patching `window.fetch` in the content script (MV3 has no API to read request bodies from the background)
- Gets exact `playTimeSeconds` as an integer, plus puzzle metadata
- But monkey-patching is fragile: NYT could use XHR instead, or change endpoints

**localStorage** -- RICH data, SIMPLE method, RELIABLE
- Content scripts can read `localStorage` directly (same-origin access)
- Key pattern `games-state-crossword_mini/{userId}` is discoverable by scanning all keys
- Structure: `{ states: [{ puzzleId, printDate, data: { firstSolve, playTimeSeconds, completionFraction, ... } }] }`
- `firstSolve` records the first completion time and **persists through timer resets** -- this is the field we want
- `playTimeSeconds` resets to 0 after timer reset, but `firstSolve` does not
- No monkey-patching, no DOM parsing, no permissions beyond the content script

**React state** -- RICHEST data, MOST fragile
- Component class names are minified (`ou`) and will change every build
- No stable React root element found
- Not viable for production use

## Chosen strategy: localStorage as primary, modal text as fallback

**Detection (trigger):** MutationObserver watching `document.body` for a `div` with class containing `modal-system-container` and text containing "Congratulations".

**Extraction (data):** When the modal appears (or on page load if already solved), read localStorage. Scan keys matching `/^games-state-crossword_mini\//`, select the correct key (see key selection below), and extract:

- `states[0].data.firstSolve` -- the first solve time in seconds (primary)
- `states[0].data.completionFraction` -- must equal 1 (confirms solved)
- `states[0].printDate` -- the puzzle date (for deduplication and leaderboard grouping)
- `states[0].puzzleId` -- unique puzzle identifier
- `states[0].data.checked` / `states[0].data.revealed` -- arrays of cell indices used to derive `aids_used`
- `states[0].data.firstSolveDate` -- ISO timestamp of when the first solve happened

**Aid tracking:** Instead of a single boolean, aids are tracked as `aids_used: string[]`. For NYT Mini, derived from localStorage: `"check"` if `checked.length > 0`, `"reveal"` if `revealed.length > 0`.

### Key selection

NYT Mini stores game state under keys matching `games-state-crossword_mini/{identifier}`. Two keys are observed in practice:

| Key | When present | Behaviour |
|-----|-------------|-----------|
| `games-state-crossword_mini/{numericUserId}` | User is logged into NYT | Always reflects the puzzle currently displayed on the page. Overwrites when navigating to a different puzzle. |
| `games-state-crossword_mini/ANON` | Varies (anonymous sessions, tab switches) | Often holds stale data from a previously viewed puzzle. Unreliable. |

**Selection logic (`getStateForCurrentPuzzle()`):**

1. Prefer the numeric-ID key (regex `/\/\d{7,}$/`).
2. Fall back to ANON only if no numeric key exists.
3. In either case, validate the state's `printDate` against the page:
   - **Archive URL** (e.g. `/crosswords/game/mini/2023/03/02`): `printDate` must match exactly (`2023-03-02`).
   - **Daily URL** (no date in path): `printDate` must be today or yesterday (midnight crossover tolerance).
4. If `printDate` doesn't match, return null — do not use the state.

### Resolution logic

**On page load (`checkAlreadySolved`):**

```
state = getStateForCurrentPuzzle()
if state exists and completionFraction === 1 and firstSolve > 0:
    send solve data (re-submit safety net)
else:
    do nothing (puzzle not yet solved on this page)
```

**On congrats modal (`observeCompletion`):**

```
1. capture modal text immediately (fallback time)
2. read getStateForCurrentPuzzle()
3. if state is solved (completionFraction === 1 and firstSolve > 0):
    use firstSolve → done (fast path)
4. else poll every 100ms for up to 2 seconds:
    (localStorage may update after the modal fires due to a timing race)
    poll requires BOTH completionFraction === 1 AND firstSolve > 0
    (NYT may write completionFraction before firstSolve — waiting for both
     ensures we use the primary source instead of falling through to modal text)
    if state becomes fully solved → use firstSolve → done
5. if poll times out but modal fallback time > 0:
    use modal time with state's puzzle identity → done
6. if firstSolve is 0 and modal time is also 0 (NYT bug on old puzzles):
    trigger manual entry prompt
7. if no matching state at all:
    trigger manual entry prompt with puzzle date from URL
```

**Why this approach:**

1. `firstSolve` is the most reliable source -- it records the first completion time and persists through timer resets
2. We only care about first solve time (re-solves after reset are not relevant for our scoreboard)
3. localStorage provides all metadata in one read (puzzleId, printDate, aid usage, timestamp)
4. MutationObserver is a clean, standard API for triggering the read -- no monkey-patching, no extra permissions
5. The modal class name `modal-system-container` is a semantic name, not a CSS-module hash
6. Key selection with `printDate` validation prevents sending stale data from a different puzzle
7. Polling handles the timing race where localStorage updates slightly after the modal appears

**Fallback:** If localStorage read fails for any reason, parse the solve time from the congrats modal text using regex: `/in (\d+):(\d{2})/` for M:SS format, `/in (\d+) second/` for seconds-only format. If both fail, show a manual entry prompt.

**Edge cases:**

- User revisits page after already solving: `checkAlreadySolved` finds `completionFraction === 1` and `firstSolve > 0` with matching `printDate`; sends as re-submit (background deduplicates)
- Multiple localStorage keys (numeric + ANON): numeric key preferred; ANON only used if no numeric key exists and its `printDate` matches
- Timing race on solve: congrats modal fires before localStorage updates; polling waits up to 2 seconds. Observed during Phase 8 testing: `completionFraction` can be set to 1 before `firstSolve` is written (firstSolve was undefined after 1ms, but present in final localStorage state). Polling now requires both fields before returning.
- NYT bug on old puzzles: `firstSolve` is undefined/0; fall back to modal text, then manual entry
- User not logged into NYT: no numeric key; ANON used only if `printDate` matches
- Deduplication: `unique(user_id, game, puzzle_id)` at DB level; background uses `ignoreDuplicates: true`
- Stale localStorage after viewing another puzzle: the numeric key only holds one puzzle's state at a time. If the user views puzzle A, then navigates to already-solved puzzle B, the key still holds puzzle A's `printDate`. `checkAlreadySolved` correctly rejects it. The solve is only re-captured if NYT re-fires the congrats modal (which it currently does on "View solved puzzle"), at which point localStorage has been updated. Low risk — the solve was already recorded on first completion.
- Aids lost on repeat visit: `checked[]` and `revealed[]` arrays are empty when returning to an already-solved puzzle (they track the active session, not historical state). `firstSolveUsedAid: boolean` persists but only indicates *some* aid was used, not which one. Aids are captured correctly on first solve; repeat visits may record `aidsUsed: []`.
