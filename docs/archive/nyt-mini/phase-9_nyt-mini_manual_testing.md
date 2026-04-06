---
version: 0.1.2
createdAt: 2026-04-03
updatedAt: 2026-04-03
---

# Phase 9 Manual Testing

Minimal checklist. Focus on things that are easy to break or hard to verify from code alone.

---

## Setup

- Build: `npm run build`, reload the extension in `chrome://extensions`
- Two Chrome profiles help for multi-user tests (Profile A = owner, Profile B = member)
- Open the NYT Mini page in at least one profile: `https://www.nytimes.com/crosswords/game/mini`

---

## UI/UX (Phases 9-U\*)

### Personal score card (9-U5)

1. Sign in, open popup on a date where you have a solve → "Your time" shows the correct time
2. Open popup on a date with no solve → card is hidden (not an empty box)
3. "Best ever" shows the fastest time across all your solves (not just today's)

Result (updated): score appears now.

### Date navigation (9-U2 / 9-B2 / 9-U9)

4. Open the popup on the NYT Mini page → date defaults to that puzzle's date, not today

Result (updated): Date picker visible in correct area now.

5. Navigate back a few days → scores refresh; "Jump to today" link appears
6. Click "Jump to today" → date resets, link disappears
7. Rapid-click the arrow 6+ times → scores don't flicker/reload on each click (debounce fires after pause)
8. Date picker: pick an old date → scores load for that date

Result: Other behaviour working.

### Settings cog / nicknames (9-U2/9-U4)

9. Open cog on a league you own → see Rename, Set my nickname, Delete (danger). Open cog on a league you don't own → see only Set my nickname, Leave (danger)
10. Rename league → h3 heading updates immediately inline; press Escape cancels
11. Set my nickname → row appears, type a name, Save → score table reloads showing new name; future leagues you create/join auto-use this nickname
12. Skip the first-time nickname prompt → you're not asked again on next popup open

Result: mostly all working. Re: 10 - pressing escape does not cancel (the pop-up actually closes, and the new name previously inputted seems to take effect). However, this behaviour is OK. (Did not test 12 - will assume it's working for now).

### Aid emojis (9-U6)

13. Have a solve with `check` or `reveal` → ✅ / 👁️ appears in the Used column. Hover → CSS tooltip shows "Used Check" / "Used Reveal". No native browser tooltip, no `?` cursor.

Result: working.

### Invite code copy (9-U1)

14. Click copy icon → icon briefly turns to a checkmark, then reverts. Paste elsewhere confirms the code was copied.

Result: working.

---

## Signed-out / buffer UX (9-S\*)

### 9-S1: Popup opens automatically after solve while signed out

15. Sign out. Solve the NYT Mini. The extension popup should open automatically.  
    _(Note: `chrome.action.openPopup()` requires Chrome 127+. If your Chrome is older, this won't fire — that's expected.)_

Result: - Working!

### 9-S2 / 9-S4: Buffered solves notice

16. Sign out. Solve the puzzle (or manually add to buffer via DevTools: `chrome.storage.local.set({psl_solve_buffer: [{puzzleId:'test',...}]})`). Open the popup → a yellow notice appears below the sign-in button: "Solve saved — sign in to sync your score."

Result: - Working!

17. With 2+ buffered solves → notice reads "N solves saved — sign in to sync your scores."

Result: - Working!

18. Sign in → notice disappears, solves sync (check DB or console for flush log)

### 9-S3: Extension icon badge

19. With buffered solves (from test above) → extension icon in toolbar shows a blue badge with the count (e.g. "1")

Result: - Working!

20. Sign in → badge clears immediately after flush

Result: - Working!

---

## Backend constraints (9-C\*)

### 9-C1: League limits

21. Create 5 leagues with one account → 6th create attempt shows error: "You can own at most 5 leagues"
22. Join leagues from a second account until you reach 8 total memberships → 9th join attempt shows error: "You can join at most 8 leagues"

Result: working:

### 9-C2: Auto-add game to existing leagues

23. Sign in. Create a league. Clear `user_games` from the DB (or use a fresh account). Navigate to the NYT Mini page → the content script sends `subscribe-game`. Open the popup and check league scores load (game is in `league_games`). In the DB, confirm the game was auto-added to the league.

Result: seems to be working.

---

## Bug fix regressions (9-B\*)

### 9-B3: Capture previously solved puzzles on page load

24. Solve the mini. Close and reopen the NYT Mini tab. The content script should detect the existing solve within ~5 s (check console for `[PSL] checkAlreadySolved: found solve after X ms`). The solve should not be re-inserted (upsert is idempotent).

Result: seems to be working.

### 9-B1: Polling waits for firstSolve

25. Solve the mini. Open DevTools > Console, watch for `[PSL] Poll: found solved state after X ms`. Confirm the solve sent to the background has a valid `solveTimeSeconds > 0`.

Result: seems to be working.
