---
version: 0.1.0
createdAt: 2026-03-31
updatedAt: 2026-03-31
---

# Developer Instructions

## Verification: localStorage key behaviour for NYT Mini

**Goal:** Understand which localStorage keys NYT uses, when each is written, and why our extractor picks the wrong one.

**Context:** We found two keys — `games-state-crossword_mini/53936060` (logged-in user) and `games-state-crossword_mini/ANON` (anonymous/stale). Our `getMostRecentState()` picks whichever has the most recent `firstSolveDate`, which can be the ANON key with stale data from a previous puzzle. We need to understand the lifecycle of both keys so we can fix the selection logic.

### Cleanup

Run these steps before starting the tests.

**A. Clear Supabase data**

In the Supabase SQL editor, run:

```sql
delete from solves;
```

**B. Clear localStorage**

On any NYT Mini page (`nytimes.com/crosswords/game/mini`), open DevTools console and run:

```js
Object.keys(localStorage)
  .filter(k => k.startsWith('games-state-crossword_mini'))
  .forEach(k => { console.log('Removing:', k); localStorage.removeItem(k); });
```

Verify with:

```js
Object.keys(localStorage).filter(k => k.startsWith('games-state-crossword_mini'))
// Should return []
```

**C. Rebuild extension**

```
npm run build
```

Remove and re-add the extension in Chrome (`chrome://extensions` → Remove → Load unpacked → select `dist/`).

---

### Helper snippet

Copy-paste this into the console before each observation step. It dumps all relevant keys with the fields we care about:

```js
function dumpMiniState() {
  const keys = Object.keys(localStorage).filter(k => k.startsWith('games-state-crossword_mini'));
  console.log(`--- MINI STATE DUMP (${keys.length} key(s)) ---`);
  for (const k of keys) {
    const parsed = JSON.parse(localStorage.getItem(k));
    const s = parsed?.states?.[0];
    if (!s) { console.log(k, '→ no states'); continue; }
    console.log(k, '→', {
      puzzleId: s.puzzleId,
      printDate: s.printDate,
      completionFraction: s.data?.completionFraction,
      firstSolve: s.data?.firstSolve,
      playTimeSeconds: s.data?.playTimeSeconds,
      firstSolveDate: s.data?.firstSolveDate,
      checked: s.data?.checked,
      revealed: s.data?.revealed,
    });
  }
  console.log('--- END ---');
}
```

---

### Test 1: First archive puzzle (fresh)

Pick an archive puzzle you've never done, e.g. `https://www.nytimes.com/crosswords/game/mini/2023/02/01`.

1. **Navigate** to the puzzle page. Wait for it to load fully.
2. **Observe keys BEFORE solving.** Run `dumpMiniState()` in the console. Record:
   - How many keys exist?
   - Which key(s)? (e.g. `/53936060`, `/ANON`, other?)
   - What `puzzleId` and `printDate` does each have?
   - Is `completionFraction` 0 (unsolved)?
3. **Check PSL logs.** Did the extension log `[PSL] Already solved, sending: ...`? If so, what puzzleId/printDate/solveTimeSeconds? (This would indicate the bug — sending data for a puzzle you haven't solved yet.)
4. **Solve the puzzle.**
5. **Observe keys AFTER solving.** Run `dumpMiniState()` again. Record:
   - Did any key change?
   - Does the solved key show the correct `puzzleId`, `printDate`, `firstSolve`?
   - Did a new ANON key appear? If so, what data does it hold?
6. **Check PSL logs.** What did `[PSL] Sending solve:` contain? Correct puzzle or stale?

---

### Test 2: Second archive puzzle (consecutive, new tab)

Pick a different archive puzzle, e.g. `https://www.nytimes.com/crosswords/game/mini/2023/02/02`.

1. **Open in a new tab.** (Don't close the previous tab.)
2. **Observe keys BEFORE solving.** Run `dumpMiniState()`. Record:
   - Does the previous puzzle's solved data still appear in any key?
   - Which key has the current (unsolved) puzzle's data?
   - Is the ANON key present? What data does it have?
3. **Check PSL logs.** Any `[PSL] Already solved` for the wrong puzzle?
4. **Solve the puzzle.**
5. **Observe keys AFTER solving.** Run `dumpMiniState()`. Record same questions as Test 1 step 5.
6. **Check PSL logs.** Correct puzzle sent?

---

### Test 3: Third archive puzzle (same tab navigation)

Pick a third archive puzzle, e.g. `https://www.nytimes.com/crosswords/game/mini/2023/02/03`.

1. **Navigate in the same tab** as Test 2 (i.e. type the URL in the address bar or click a link).
2. Repeat the same before/after observations as Test 2.

---

### Test 4: Today's daily puzzle (no date in URL)

Navigate to `https://www.nytimes.com/crosswords/game/mini` (no date path).

1. **Observe keys BEFORE solving.** Run `dumpMiniState()`.
2. **Check PSL logs.**
3. **Solve the puzzle.**
4. **Observe keys AFTER solving.** Run `dumpMiniState()`.
5. **Check PSL logs.**

---

### What to report

For each test, note:

| Question | Test 1 | Test 2 | Test 3 | Test 4 |
|----------|--------|--------|--------|--------|
| Keys present before solving | | | | |
| Which key has current puzzle data? | | | | |
| ANON key present? What data? | | | | |
| PSL "Already solved" fired? For which puzzle? | | | | |
| Keys present after solving | | | | |
| ANON key changed after solving? | | | | |
| PSL "Sending solve" — correct puzzle? | | | | |

This will tell us:
- Whether the ANON key is the root cause (holding stale solved data that `getMostRecentState` picks)
- When the ANON key gets created/updated (on solve? on navigation? on login state change?)
- Whether filtering by URL printDate, or filtering out the ANON key, or both, is the right fix
