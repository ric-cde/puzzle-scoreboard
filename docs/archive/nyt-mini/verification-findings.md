# Verification Findings

Results from Phase 1 of the project plan: verifying the extraction strategy.

Tested on: https://www.nytimes.com/crosswords/game/mini

## Step 1: Verify localStorage key discovery and structure

**Results:**

```js
// Find all matching keys
;["games-state-crossword_mini/53936060"]

// Read and parse each one

> How many keys exist? What does the structure look like? What is `completionFraction` before solving (should be 0 or between 0 and 1)?

Key: games-state-crossword_mini/53936060
5155.fdf8ed820778909f9425.js:2   puzzleId: 22149
5155.fdf8ed820778909f9425.js:2   printDate: 2024-08-01
5155.fdf8ed820778909f9425.js:2   completionFraction: 0
5155.fdf8ed820778909f9425.js:2   playTimeSeconds: 0
5155.fdf8ed820778909f9425.js:2   checked: []
5155.fdf8ed820778909f9425.js:2   revealed: []
5155.fdf8ed820778909f9425.js:2   Full state: {
    "puzzleId": "22149",
    "data": {
        "cells": {},
        "confirmed": [],
        "penciled": [],
        "checked": [],
        "revealed": [],
        "modified": [],
        "playTimeSeconds": 0,
        "isAutocheckEnabled": false,
        "isTimerReset": false,
        "puzzleInfoSeen": false,
        "completionFraction": 0,
        "star": ""
    },
    "schemaVersion": "0.45.0",
    "timestamp": 1773439614,
    "printDate": "2024-08-01"
}
```

## Step 2: Verify MutationObserver detects the congrats modal (and not false positives)

**Results:**
Observer is running. Now solve the puzzle (or pause/unpause to test false positive filtering).

> 1.  **Pause the game** -- should log "Is pause: true", "Is congrats: false"

--- MODAL DETECTED ---
5155.fdf8ed820778909f9425.js:2 Classes: modal-system-container pause-modal
5155.fdf8ed820778909f9425.js:2 Is congrats: false
5155.fdf8ed820778909f9425.js:2 Is pause: true
5155.fdf8ed820778909f9425.js:2 Text (first 200 chars): Your game is paused.Ready to play?ContinueThursday, August 1, 2024By Christina IversonEdited by Sam Ezersky

> 2.  **Resume and solve the puzzle** -- should log "CONGRATS MODAL CONFIRMED" with the parsed time

--- MODAL DETECTED ---
5155.fdf8ed820778909f9425.js:2 Classes: modal-system-container
5155.fdf8ed820778909f9425.js:2 Is congrats: true
5155.fdf8ed820778909f9425.js:2 Is pause: false
5155.fdf8ed820778909f9425.js:2 Text (first 200 chars): Back to puzzleCongratulations!You solved The Mini in 52 seconds.Share your resultsINCLUDED IN YOUR SUBSCRIPTIONWordleUntangle termsConnectionsGroup wordsSpelling BeeWrangle wordsWordle ArchiveThe Mini
5155.fdf8ed820778909f9425.js:2 >>> CONGRATS MODAL CONFIRMED <<<
5155.fdf8ed820778909f9425.js:2 Fallback time (from text): 52 seconds

## Step 3: Verify localStorage updates on completion

**Results:**

Key: games-state-crossword_mini/53936060
5155.fdf8ed820778909f9425.js:2 puzzleId: 22149
5155.fdf8ed820778909f9425.js:2 printDate: 2024-08-01
5155.fdf8ed820778909f9425.js:2 completionFraction: 1
5155.fdf8ed820778909f9425.js:2 playTimeSeconds: 52
5155.fdf8ed820778909f9425.js:2 checked: (2) [15, 16]
5155.fdf8ed820778909f9425.js:2 revealed: []
5155.fdf8ed820778909f9425.js:2 Full state:{
"puzzleId": "22149",
"data": {
"cells": {
"1": "A",
"2": "C",
"3": "E",
"5": "G",
"6": "L",
"7": "O",
"8": "V",
"9": "E",
"10": "A",
"11": "P",
"12": "R",
"13": "I",
"14": "L",
"15": "S",
"16": "H",
"17": "A",
"18": "C",
"19": "K",
"21": "A",
"22": "L",
"23": "T"
},
"confirmed": [
1,
2,
3,
5,
6,
7,
8,
9,
10,
11,
12,
13,
14,
15,
16,
17,
18,
19,
21,
22,
23
],
"penciled": [],
"checked": [
15,
16
],
"revealed": [],
"modified": [],
"firstSolve": 52,
"playTimeSeconds": 52,
"isAutocheckEnabled": true,
"isTimerReset": false,
"puzzleInfoSeen": false,
"firstSolveDate": "2026-03-13T22:17:55.000+00:00",
"firstSolveUsedAid": true,
"firstSolveRevealedOrReset": false,
"completionFraction": 1,
"star": ""
},
"schemaVersion": "0.45.0",
"timestamp": 1773440276,
"printDate": "2024-08-01"
}

> - `completionFraction` is now `1`
>   Yes
> - `playTimeSeconds` matches the time shown in the congrats modal
>   Yes (52)
> - `checked` / `revealed` arrays reflect any aids used
>   empty array [] (didn't use any)

## Step 4: Verify the combined flow (simulates what the content script will do)

Do both sources return a time? Do they match?

**Results:**
NB: I ran this after the puzzle was completed (after other above steps) and it produced:

ALREADY SOLVED (detected on page load): {
"source": "localStorage",
"key": "games-state-crossword_mini/53936060",
"puzzleId": "22149",
"printDate": "2024-08-01",
"playTimeSeconds": 52,
"usedAids": true,
"firstSolveUsedAid": true,
"isTimerReset": false
}

I then reset the quiz and solved it again and this printed out:

--- MODAL DETECTED ---
5155.fdf8ed820778909f9425.js:2 Classes: modal-system-container
5155.fdf8ed820778909f9425.js:2 Is congrats: true
5155.fdf8ed820778909f9425.js:2 Is pause: false
5155.fdf8ed820778909f9425.js:2 Text (first 200 chars): Back to puzzleCongratulations!You solved The Mini in 33 seconds.Share your resultsINCLUDED IN YOUR SUBSCRIPTIONWordleUntangle termsConnectionsGroup wordsSpelling BeeWrangle wordsWordle ArchiveThe Mini
5155.fdf8ed820778909f9425.js:2 >>> CONGRATS MODAL CONFIRMED <<<
5155.fdf8ed820778909f9425.js:2 Fallback time (from text): 33 seconds
5155.fdf8ed820778909f9425.js:2 >>> PUZZLE COMPLETED <<<
5155.fdf8ed820778909f9425.js:2 PRIMARY (localStorage): {
"source": "localStorage",
"key": "games-state-crossword_mini/53936060",
"puzzleId": "22149",
"printDate": "2024-08-01",
"playTimeSeconds": 0,
"usedAids": true,
"firstSolveUsedAid": true,
"isTimerReset": true
}

FALLBACK (modal text): 33 seconds
5155.fdf8ed820778909f9425.js:2 Times match: false (localStorage: 0s, modal: 33s)

UPDATE: I ran this combined script before another new, fresh unsolved quiz. Here's the result:

Key: games-state-crossword_mini/53936060
5155.fdf8ed820778909f9425.js:2 puzzleId: 22148
5155.fdf8ed820778909f9425.js:2 printDate: 2024-08-02
5155.fdf8ed820778909f9425.js:2 completionFraction: 1
5155.fdf8ed820778909f9425.js:2 playTimeSeconds: 39
5155.fdf8ed820778909f9425.js:2 checked: (5) [5, 9, 10, 11, 12]
5155.fdf8ed820778909f9425.js:2 revealed: []
5155.fdf8ed820778909f9425.js:2 Full state:
{
"puzzleId": "22148",
"data": {
"cells": {
"1": "B",
"2": "E",
"3": "L",
"4": "T",
"5": "S",
"6": "E",
"7": "X",
"8": "E",
"9": "S",
"10": "P",
"11": "L",
"12": "A",
"13": "N",
"14": "K",
"15": "A",
"16": "L",
"17": "L",
"18": "S",
"20": "N",
"21": "Y",
"22": "T"
},
"confirmed": [
1,
2,
3,
4,
5,
6,
7,
8,
9,
10,
11,
12,
13,
14,
15,
16,
17,
18,
20,
21,
22
],
"penciled": [],
"checked": [
5,
9,
10,
11,
12
],
"revealed": [],
"modified": [],
"firstSolve": 39,
"playTimeSeconds": 39,
"isAutocheckEnabled": true,
"isTimerReset": false,
"puzzleInfoSeen": false,
"firstSolveDate": "2026-03-13T22:41:56.000+00:00",
"firstSolveUsedAid": true,
"firstSolveRevealedOrReset": false,
"completionFraction": 1,
"star": ""
},
"schemaVersion": "0.45.0",
"timestamp": 1773441717,
"printDate": "2024-08-02"
}

## Step 5: Verify the timer element class name

Which class name is actually used?

timer-count (hyphen): 0:33
5155.fdf8ed820778909f9425.js:2 timer_count (underscore): undefined
5155.fdf8ed820778909f9425.js:2 Timer element: LI xwd**tool--button xwd**timer--button text: 0:33
5155.fdf8ed820778909f9425.js:2 Timer element: DIV timer-count text: 0:33
