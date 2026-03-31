## Phase 0: Explore the NYT Mini page

### Step 1: Inspect the DOM structure

> - What element contains the grid? Look for a `<div>`, `<table>`, or `<svg>`.

<article> with id="puzzle" and ari-label="Main Puzzle Layout" and

> - What classes/IDs are used? (NYT often uses CSS modules with hashed names like `Cell-cell--xxxxx`.)

For the main puzzle area: class="xwd\_\_layout_puzzle--desktop". The grid itself is in a div with class xwd\_\_board--content.

> - Where is the timer displayed? Find the element showing elapsed time.

In a div with class="timer-count".

> - Where is the completion modal ("Congratulations! You solved The Mini in X seconds")? It may not exist in the DOM until the puzzle is solved.

### Step 2: Watch for DOM mutations on completion

> 1. In the **Console** tab, set up a MutationObserver to watch for new elements appearing:

- When I hit play on the pre-start modal:

Added: DIV xwd**clue-bar-desktop--number 5A
5155.38ccc02f722a49b2f8ab.js:2 Added: DIV xwd**clue-bar-desktop--text xwd\_\_clue-format "F1" or "One Battle After Another"
5155.38ccc02f722a49b2f8ab.js:2 Added: I pz-icon pz-icon-pause

- When I hit pause:

[XWD on State] Will save state due to action crossword/modal/OPEN_MODAL {name: 'Pause', config: undefined}
crossword.94f961aabd4cbae3628b.js:1 [XWD on State] selectPersistedState
5155.38ccc02f722a49b2f8ab.js:2 [XWD on State] Will save state due to action crossword/timer/PAUSE_TIMER {now: 1773333780, isLeavingGame: false}
5155.38ccc02f722a49b2f8ab.js:2 Added: DIV modal-system-container pause-modal Your game is paused.Ready to play?ContinueTuesday, March 3, 2026By Joel Fagliano
crossword.94f961aabd4cbae3628b.js:1 [XWD on Progress] syncGameState
5155.38ccc02f722a49b2f8ab.js:2 POST

[XWD on State] selectPersistedState

- When I resume later, this appears (among other things):

[XWD on State] Will save state due to action crossword/timer/RESUME_TIMER {now: 1773437091}
crossword.38c7a8a78e070a20e4fe.js:1 [XWD on State] selectPersistedState

- When I complete the game (by completing the final correct clue):

[XWD on State] Will save state due to action crossword/modal/OPEN_MODAL {name: 'Congrats', config: undefined}
crossword.94f961aabd4cbae3628b.js:1 [XWD on State] selectPersistedState
5155.38ccc02f722a49b2f8ab.js:2 [XWD on State] Will save state due to action crossword/timer/PAUSE_TIMER {now: 1773333842, isLeavingGame: false}
5155.38ccc02f722a49b2f8ab.js:2 [XWD on State] Will save state due to action crossword/timer/PAUSE_TIMER {now: 1773333842, isLeavingGame: false}
5155.38ccc02f722a49b2f8ab.js:2 Added: DIV modal-system-container Back to puzzleCongratulations!You solved The Mini in 3:57.Share your resultsINCLUDED IN YOUR SUBSCRI
5155.38ccc02f722a49b2f8ab.js:2 Added: DIV xwd\_\_toolbar--mobileResetButton Reset
crossword.94f961aabd4cbae3628b.js:1 [XWD on Progress] syncGameState
crossword.94f961aabd4cbae3628b.js:1 [XWD on State] selectPersistedState

NB in the above, some of the PAUSE_TIMER and RESUME_TIMER and COMMIT_PROGRESS events have an object that looks like this:

{
"now": 1773437246
}

### Step 3: Monitor network requests

1. When I restart the game:

`state` request with object (POSTed to https://www.nytimes.com/svc/games/state, with code 201, and a cookie that seems to have ath_user_id and ath_anonymous_user_id among other things including a referrer: https://www.nytimes.com/crosswords/game/mini/2026/03/03):

{
"game": "crossword_mini",
"game_data": {
"cells": {},
"confirmed": [],
"penciled": [],
"checked": [],
"revealed": [],
"modified": [],
"firstSolve": 30,
"playTimeSeconds": 0,
"isAutocheckEnabled": true,
"isTimerReset": true,
"puzzleInfoSeen": false,
"firstSolveDate": "2026-03-07T11:53:09.000+00:00",
"firstSolveUsedAid": true,
"firstSolveRevealedOrReset": false,
"completionFraction": 0,
"star": "blue"
},
"puzzle_id": "23806",
"print_date": "2026-03-03",
"schema_version": "0.45.0",
"timestamp": 1773435120,
"user_id": 53936060
}

And the `state` response object:

{
"version": "1",
"player": {
"user_id": 53936060,
"last_updated": 1768213642,
"stats": {
"spelling_bee": {
"puzzles_started": 6,
"total_words": 128,
"total_pangrams": 5,
"longest_word": {
"word": "effectuate",
"center_letter": "c",
"print_date": "2024-01-19"
},
"ranks": {
"Amazing": 1,
"Beginner": 0,
"Genius": 1,
"Good": 0,
"Good Start": 0,
"Great": 0,
"Moving Up": 1,
"Nice": 1,
"Queen Bee": 2,
"Solid": 0
}
},
"connections": {
"puzzles_completed": 3,
"puzzles_won": 3,
"last_played_print_date": "2024-08-23",
"current_streak": 1,
"max_streak": 1,
"mistakes": {
"0": 2,
"1": 0,
"2": 1,
"3": 0,
"4": 0
}
},
"crossword_mini": {
"bestDate": "2025-12-29",
"bestTimeSeconds": 13,
"generation": 0
}
}
},
"state": {
"game_data": {
"cells": {},
"penciled": [],
"checked": [],
"revealed": [],
"modified": [],
"confirmed": [],
"firstSolve": 30,
"firstSolveDate": "2026-03-07T11:53:09.000+00:00",
"firstSolveUsedAid": true,
"firstSolveRevealedOrReset": false,
"puzzleInfoSeen": false,
"playTimeSeconds": 0,
"isAutocheckEnabled": true,
"isTimerReset": true,
"completionFraction": 0,
"star": "blue"
},
"puzzle_id": "23806",
"print_date": "2026-03-03",
"game": "crossword_mini",
"user_id": 53936060,
"version": "1",
"timestamp": 1773435120,
"schema_version": "0.45.0"
}
}

And a `game.json` is sent (PUT to
https://www.nytimes.com/svc/crosswords/v6/game.json with code 201 and also with a cookie). Request:

{
"now": 1773435120,
"commits": [
{
"deviceID": "ov26ms-web",
"puzzleID": 23806,
"userID": 53936060,
"commitID": "0ooytu",
"timestamp": 1773435120,
"minGuessTime": 1773435069,
"timerDiff": 0,
"reset": true,
"solved": false,
"board": {
"cells": [
{
"blank": true
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"blank": true
}
]
},
"firsts": {
"checked": 1772884358,
"cleared": 1772884365,
"opened": 1772884357,
"solved": 1772884389,
"timerReset": 1773332944
},
"autocheckEnabled": true
}
]
}

And response for `game.json`:

{
"now": 1773435120,
"commits": [
{
"deviceID": "ov26ms-web",
"puzzleID": 23806,
"userID": 53936060,
"commitID": "0ooytu",
"timestamp": 1773435120,
"minGuessTime": 1773435069,
"timerDiff": 0,
"reset": true,
"solved": false,
"board": {
"cells": [
{
"blank": true
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "",
"checked": false,
"confirmed": false,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"blank": true
}
]
},
"firsts": {
"checked": 1772884358,
"cleared": 1772884365,
"opened": 1772884357,
"solved": 1772884389,
"timerReset": 1773332944
},
"autocheckEnabled": true
}
]
}

2. When the game is completed, here's the `state` request object:

{
"game": "crossword_mini",
"game_data": {
"cells": {
"1": "D",
"2": "I",
"3": "N",
"4": "G",
"5": "M",
"6": "O",
"7": "V",
"8": "I",
"9": "E",
"10": "A",
"11": "T",
"12": "O",
"13": "N",
"14": "E",
"15": "S",
"16": "H",
"17": "R",
"18": "E",
"19": "K",
"20": "K",
"21": "E",
"22": "Y",
"23": "S"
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
19,
20,
21,
22,
23
],
"penciled": [],
"checked": [
6,
11,
16
],
"revealed": [],
"modified": [],
"firstSolve": 30,
"playTimeSeconds": 37,
"isAutocheckEnabled": true,
"isTimerReset": true,
"puzzleInfoSeen": false,
"firstSolveDate": "2026-03-07T11:53:09.000+00:00",
"firstSolveUsedAid": true,
"firstSolveRevealedOrReset": false,
"completionFraction": 1,
"star": "blue"
},
"puzzle_id": "23806",
"print_date": "2026-03-03",
"schema_version": "0.45.0",
"timestamp": 1773435393,
"user_id": 53936060
}

And the `state` response object:

{
"version": "1",
"player": {
"user_id": 53936060,
"last_updated": 1768213642,
"stats": {
"spelling_bee": {
"puzzles_started": 6,
"total_words": 128,
"total_pangrams": 5,
"longest_word": {
"word": "effectuate",
"center_letter": "c",
"print_date": "2024-01-19"
},
"ranks": {
"Amazing": 1,
"Beginner": 0,
"Genius": 1,
"Good": 0,
"Good Start": 0,
"Great": 0,
"Moving Up": 1,
"Nice": 1,
"Queen Bee": 2,
"Solid": 0
}
},
"connections": {
"puzzles_completed": 3,
"puzzles_won": 3,
"last_played_print_date": "2024-08-23",
"current_streak": 1,
"max_streak": 1,
"mistakes": {
"0": 2,
"1": 0,
"2": 1,
"3": 0,
"4": 0
}
},
"crossword_mini": {
"bestDate": "2025-12-29",
"bestTimeSeconds": 13,
"generation": 0
}
}
},
"state": {
"game_data": {
"cells": {
"1": "D",
"2": "I",
"3": "N",
"4": "G",
"5": "M",
"6": "O",
"7": "V",
"8": "I",
"9": "E",
"10": "A",
"11": "T",
"12": "O",
"13": "N",
"14": "E",
"15": "S",
"16": "H",
"17": "R",
"18": "E",
"19": "K",
"20": "K",
"21": "E",
"22": "Y",
"23": "S"
},
"penciled": [],
"checked": [
6,
11,
16
],
"revealed": [],
"modified": [],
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
19,
20,
21,
22,
23
],
"firstSolve": 30,
"firstSolveDate": "2026-03-07T11:53:09.000+00:00",
"firstSolveUsedAid": true,
"firstSolveRevealedOrReset": false,
"puzzleInfoSeen": false,
"playTimeSeconds": 37,
"isAutocheckEnabled": true,
"isTimerReset": true,
"completionFraction": 1,
"star": "blue"
},
"puzzle_id": "23806",
"print_date": "2026-03-03",
"game": "crossword_mini",
"user_id": 53936060,
"version": "1",
"timestamp": 1773435393,
"schema_version": "0.45.0"
}
}

And the `game.json` request:

{
"now": 1773435393,
"commits": [
{
"deviceID": "ov26ms-web",
"puzzleID": 23806,
"userID": 53936060,
"commitID": "xh5lwm",
"timestamp": 1773435393,
"minGuessTime": 1773435381,
"timerDiff": 16,
"reset": false,
"solved": true,
"board": {
"cells": [
{
"blank": true
},
{
"guess": "D",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 1
},
{
"guess": "I",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 4
},
{
"guess": "N",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 4
},
{
"guess": "G",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 4
},
{
"guess": "M",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 6
},
{
"guess": "O",
"checked": true,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 6
},
{
"guess": "V",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 6
},
{
"guess": "I",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 7
},
{
"guess": "E",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 7
},
{
"guess": "A",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 8
},
{
"guess": "T",
"checked": true,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 8
},
{
"guess": "O",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 8
},
{
"guess": "N",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 8
},
{
"guess": "E",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 8
},
{
"guess": "S",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 9
},
{
"guess": "H",
"checked": true,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 9
},
{
"guess": "R",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 9
},
{
"guess": "E",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 9
},
{
"guess": "K",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 9
},
{
"guess": "K",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 12
},
{
"guess": "E",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 12
},
{
"guess": "Y",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 12
},
{
"guess": "S",
"checked": false,
"confirmed": true,
"modified": false,
"revealed": false,
"penciled": false,
"timestamp": 12
},
{
"blank": true
}
]
},
"firsts": {
"checked": 1772884358,
"cleared": 1772884365,
"opened": 1772884357,
"solved": 1772884389,
"timerReset": 1773332944
},
"autocheckEnabled": true
}
]
}

And `game.json` response:

{
"board": {
"cells": [
{
"blank": true
},
{
"confirmed": true,
"guess": "D",
"timestamp": 313
},
{
"confirmed": true,
"guess": "I",
"timestamp": 316
},
{
"confirmed": true,
"guess": "N",
"timestamp": 316
},
{
"confirmed": true,
"guess": "G",
"timestamp": 316
},
{
"confirmed": true,
"guess": "M",
"timestamp": 318
},
{
"checked": true,
"confirmed": true,
"guess": "O",
"timestamp": 318
},
{
"confirmed": true,
"guess": "V",
"timestamp": 318
},
{
"confirmed": true,
"guess": "I",
"timestamp": 319
},
{
"confirmed": true,
"guess": "E",
"timestamp": 319
},
{
"confirmed": true,
"guess": "A",
"timestamp": 320
},
{
"checked": true,
"confirmed": true,
"guess": "T",
"timestamp": 320
},
{
"confirmed": true,
"guess": "O",
"timestamp": 320
},
{
"confirmed": true,
"guess": "N",
"timestamp": 320
},
{
"confirmed": true,
"guess": "E",
"timestamp": 320
},
{
"confirmed": true,
"guess": "S",
"timestamp": 321
},
{
"checked": true,
"confirmed": true,
"guess": "H",
"timestamp": 321
},
{
"confirmed": true,
"guess": "R",
"timestamp": 321
},
{
"confirmed": true,
"guess": "E",
"timestamp": 321
},
{
"confirmed": true,
"guess": "K",
"timestamp": 321
},
{
"confirmed": true,
"guess": "K",
"timestamp": 324
},
{
"confirmed": true,
"guess": "E",
"timestamp": 324
},
{
"confirmed": true,
"guess": "Y",
"timestamp": 324
},
{
"confirmed": true,
"guess": "S",
"timestamp": 324
},
{
"blank": true
}
]
},
"calcs": {
"percentFilled": 100,
"secondsSpentSolving": 53,
"solved": true
},
"firsts": {
"checked": 1772884358,
"cleared": 1772884365,
"opened": 1772884357,
"solved": 1772884389,
"timerReset": 1773332944
},
"lastCommitID": "xh5lwm",
"puzzleID": 23806,
"timestamp": 1773435393,
"userID": 53936060,
"minGuessTime": 1773435069,
"lastSolve": 1773435393,
"lastReset": 1773435120,
"autocheckEnabled": true
}

### Step 4: Look for JavaScript game state

> Object.keys(window).filter(k => /game|puzzle|cross|mini|timer/i.test(k));

This returns:
[
"crossOriginIsolated",
"ongamepadconnected",
"ongamepaddisconnected",
"gameData",
"gamesAppPlatform",
"gamesAppVersion"
]

`gameData` contains:

{
"filename": "mini/2026-03-03",
"stream": "mini",
"assetBasePath": "/games-assets/v2"
}

None of the others contain anything interesting.

> 2.  Look for React internals (NYT uses React):

`root` not found (undefined)

Walking the React 'Components' tree was tricky. I did e.g. find a component with class `ou` with these props:

{
"clickHandler": "clickHandler() {}",
"shouldBePaused": true,
"totalElapsedTime": 53,
"sessionStartTimestamp": 1773435586,
"timerIsVisible": true,
"start": "start() {}",
"stop": "stop() {}",
"pauseFailsafe": "pauseFailsafe() {}"
}

Here is part of the JS code:

```
            class ou extends r.PureComponent {
                constructor() {
                    super(...arguments),
                    au(this, "interval", void 0),
                    au(this, "pauseTimeout", void 0),
                    au(this, "tick", void 0),
                    au(this, "componentDidMount", ( () => {
                        const {pauseFailsafe: e} = this.props;
                        window.addEventListener("visibilitychange", ( () => {
                            document.hidden || "hidden" === document.visibilityState ? this.handleBlur() : this.handleFocus()
                        }
                        )),
                        window.addEventListener("pagehide", ( () => {
                            e()
                        }
                        )),
                        window.addEventListener("blur", this.handleBlur),
                        window.addEventListener("focus", this.handleFocus)
                    }
                    )),
                    au(this, "componentDidUpdate", ( () => {
                        const {shouldBePaused: e} = this.props;
                        e !== this.isPaused() && (e ? this.stopTicking() : this.startTicking())
                    }
                    )),
                    au(this, "isPaused", ( () => !this.interval)),
                    au(this, "startTicking", ( () => {
                        const {clickHandler: e, start: t} = this.props;
                        this.tick = Date.now(),
                        this.interval = window.setInterval(( () => {
                            this.tick && Date.now() - this.tick > 1e4 ? e() : this.forceUpdate(),
                            this.tick = Date.now()
                        }
                        ), 1e3),
                        t()
                    }
                    )),
                    au(this, "stopTicking", ( () => {
                        const {stop: e} = this.props;
                        this.isPaused() || (this.interval && (this.interval = window.clearInterval(this.interval)),
                        e())
                    }
                    )),
                    au(this, "handleFocus", ( () => {
                        this.pauseTimeout && (window.clearTimeout(this.pauseTimeout),
                        delete this.pauseTimeout)
                    }
                    )),
                    au(this, "handleBlur", ( () => {
                        const {clickHandler: e, timerIsVisible: t} = this.props;
                        t && !this.isPaused() && (Ro.tq && document.hidden && e(),
                        this.pauseTimeout || (this.pauseTimeout = window.setTimeout(e, 3e4)))
                    }
                    ))
                }
                render() {
                    const {clickHandler: e, totalElapsedTime: t, shouldBePaused: n, sessionStartTimestamp: a, timerIsVisible: o} = this.props
                      , i = fe(pe(t, a))
                      , s = "Timer ".concat(n ? "Play" : "Pause", " Button")
                      , l = r.createElement("button", {
                        type: "button",
                        onClick: () => !this.isPaused() && e(),
                        "aria-label": s
                    }, r.createElement("div", {
                        className: "timer-count"
                    }, i), !this.isPaused() && r.createElement(Xi.Z, {
                        icon: "pause"
                    }));
                    return r.createElement("li", {
                        className: "xwd__tool--button xwd__timer--button"
                    }, o && l)
                }
            }
            var iu = (0,
            o.$j)((e => {
                const {transient: t, status: n, timer: r} = e
                  , {isReady: a} = t
                  , {showTimer: o} = ae(e)
                  , {isSolved: i} = n
                  , {totalElapsedTime: s, sessionStartTimestamp: l} = r
                  , c = Ho(e);
                return {
                    shouldBePaused: !a || c || i,
                    totalElapsedTime: s,
                    sessionStartTimestamp: l,
                    timerIsVisible: o
                }
            }
            ), (e => ({
                start: () => e(Pt()),
                stop: () => e(Ct()),
                pauseFailsafe: () => e(Ct(!0))
            })))(ou)
              , su = {
                toolbarContainer: "ToolbarAdapter-module_toolbarContainer__Ni4KN",
                toolbarContainerMobile: "ToolbarAdapter-module_toolbarContainerMobile__bkk2i",
                hidden: "ToolbarAdapter-module_hidden__FkOyP"
            };
            function lu(e) {
                let {children: t, className: n, isHidden: a, bypassPortalsUnlessMobileWeb: o, backButtonElementName: i, overrideHybridBackButton: l} = e;
                const c = (0,
                r.useRef)(document.getElementById(s.Mk))
                  , u = (0,
                r.useRef)(document.getElementById("portal-game-toolbar"))
                  , d = r.useRef(document.getElementById(s.xD))
                  , {isMobileDevice: m, isMobileWeb: p} = (0,
                Eo.vB)();
                r.useEffect(( () => {
                    var e, t;
                    m && (a ? null === (e = d.current) || void 0 === e || e.classList.remove(s.ec) : null === (t = d.current) || void 0 === t || t.classList.add(s.ec))
                }
                ), [a]);
                const f = !p && o
                  , g = l && l.condition
                  , b = l && l.action;
                if (f) {
                    const e = i ? {
                        elementName: i,
                        moduleLabel: "in-game"
                    } : void 0;
                    return r.createElement("div", {
                        className: To()(su.toolbarContainer, n, {
                            [su.hidden]: a,
                            [su.toolbarContainerMobile]: m
                        })
                    }, r.createElement(_s, {
                        trackData: e,
                        override: g ? b : void 0
                    }), t)
                }
                const v = m ? c.current : u.current;
                return v ? (0,
                Ki.createPortal)(t, v) : r.createElement(r.Fragment, null, t)
            }
```

### Step 5: Check for custom events

When I check using originalDispatch, no events are printed (during the start or end of a game).

### Step 6: Examine localStorage / sessionStorage / cookies

Session storage appears empty.

localStorage contains many keys, including this one (which has a number in the key name):

localStorage.getItem("games-state-crossword_mini/53936060")
'{"states":[{"puzzleId":"23806","data":{"cells":{"1":"D","2":"I","3":"N","4":"G","5":"M","6":"O","7":"V","8":"I","9":"E","10":"A","11":"T","12":"O","13":"N","14":"E","15":"S","16":"H","17":"R","18":"E","19":"K","20":"K","21":"E","22":"Y","23":"S"},"confirmed":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23],"penciled":[],"checked":[6,11,16],"revealed":[],"modified":[],"firstSolve":30,"playTimeSeconds":53,"isAutocheckEnabled":true,"isTimerReset":true,"puzzleInfoSeen":false,"firstSolveDate":"2026-03-07T11:53:09.000+00:00","firstSolveUsedAid":true,"firstSolveRevealedOrReset":false,"completionFraction":1,"star":"blue"},"schemaVersion":"0.45.0","timestamp":1773435586,"printDate":"2026-03-03"}]}'

---

Here is what seems to be the main container for the puzzle:

```
<article id="puzzle" aria-label="Main Puzzle Layout" class="xwd__layout_puzzle--desktop"><section class="xwd__layout_clueBarAndBoard" aria-label="Game Board with Clue Bar"><div class="xwd__clue-bar-desktop--bar"><div class="xwd__clue-bar-desktop--number">5A</div><div class="xwd__clue-bar-desktop--text xwd__clue-format">"F1" or "One Battle After Another"</div></div><section class="xwd__board xwd__desktop" aria-label="Game Board"><div class="xwd__board--content" data-testid="zoomable" style="transition: transform; transform: translate(0px, 0px) scale(1); touch-action: none; user-select: none; -webkit-user-drag: none; -webkit-tap-highlight-color: rgba(0, 0, 0, 0);"><svg id="xwd-board" class="xwd__svg" preserveAspectRatio="xMidYMin meet" aria-label="Puzzle Board for the Crossword" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 506.00 506.00"><use xlink:href="#checked"></use><defs><g id="checked" class="xwd__assistance--checked" data-testid="defs-g"><line x1="103.00" y1="3.00" x2="3.00" y2="103.00" class="xwd__assistance--slash"></line></g><g id="modified" class="xwd__assistance--modified" data-testid="defs-g"><polygon points="103.00,3.00 69.67,3.00 103.00,36.33" class="xwd__assistance--flag"></polygon></g><g id="revealed" class="xwd__assistance--revealed" data-testid="defs-g"><polygon points="103.00,3.00 69.67,3.00 103.00,36.33" class="xwd__assistance--flag"></polygon><circle cx="93.24" cy="12.76" r="4.88" class="xwd__assistance--tatter"></circle></g></defs><g data-group="cells" role="table"><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-0" class="xwd__cell--block xwd__cell--nested" x="3.00" y="3.00" width="100.00" height="100.00"></rect></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-1" class="xwd__cell--cell xwd__cell--nested" x="103.00" y="3.00" width="100.00" height="100.00"></rect><text x="105.00" y="36.83" text-anchor="start" font-size="33.33" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text>1</text><text x="153.00" y="94.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-2" class="xwd__cell--cell xwd__cell--nested" x="203.00" y="3.00" width="100.00" height="100.00"></rect><text x="205.00" y="36.83" text-anchor="start" font-size="33.33" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text>2</text><text x="253.00" y="94.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-3" class="xwd__cell--cell xwd__cell--nested" x="303.00" y="3.00" width="100.00" height="100.00"></rect><text x="305.00" y="36.83" text-anchor="start" font-size="33.33" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text>3</text><text x="353.00" y="94.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-4" class="xwd__cell--cell xwd__cell--nested" x="403.00" y="3.00" width="100.00" height="100.00"></rect><text x="405.00" y="36.83" text-anchor="start" font-size="33.33" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text>4</text><text x="453.00" y="94.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 1" id="cell-id-5" class="xwd__cell--highlighted xwd__cell--cell xwd__cell--nested" x="3.00" y="103.00" width="100.00" height="100.00"></rect><text x="5.00" y="136.83" text-anchor="start" font-size="33.33" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text>5</text><text x="53.00" y="194.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="0" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 2" id="cell-id-6" class="xwd__cell--selected xwd__cell--highlighted xwd__cell--cell xwd__cell--nested" x="103.00" y="103.00" width="100.00" height="100.00"></rect><text x="153.00" y="194.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 3" id="cell-id-7" class="xwd__cell--highlighted xwd__cell--cell xwd__cell--nested" x="203.00" y="103.00" width="100.00" height="100.00"></rect><text x="253.00" y="194.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 4" id="cell-id-8" class="xwd__cell--highlighted xwd__cell--cell xwd__cell--nested" x="303.00" y="103.00" width="100.00" height="100.00"></rect><text x="353.00" y="194.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 5" id="cell-id-9" class="xwd__cell--highlighted xwd__cell--cell xwd__cell--nested" x="403.00" y="103.00" width="100.00" height="100.00"></rect><text x="453.00" y="194.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-10" class="xwd__cell--cell xwd__cell--nested" x="3.00" y="203.00" width="100.00" height="100.00"></rect><text x="5.00" y="236.83" text-anchor="start" font-size="33.33" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text>6</text><text x="53.00" y="294.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-11" class="xwd__cell--cell xwd__cell--nested" x="103.00" y="203.00" width="100.00" height="100.00"></rect><text x="153.00" y="294.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-12" class="xwd__cell--cell xwd__cell--nested" x="203.00" y="203.00" width="100.00" height="100.00"></rect><text x="253.00" y="294.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-13" class="xwd__cell--cell xwd__cell--nested" x="303.00" y="203.00" width="100.00" height="100.00"></rect><text x="353.00" y="294.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-14" class="xwd__cell--cell xwd__cell--nested" x="403.00" y="203.00" width="100.00" height="100.00"></rect><text x="453.00" y="294.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-15" class="xwd__cell--cell xwd__cell--nested" x="3.00" y="303.00" width="100.00" height="100.00"></rect><text x="5.00" y="336.83" text-anchor="start" font-size="33.33" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text>7</text><text x="53.00" y="394.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-16" class="xwd__cell--cell xwd__cell--nested" x="103.00" y="303.00" width="100.00" height="100.00"></rect><text x="153.00" y="394.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-17" class="xwd__cell--cell xwd__cell--nested" x="203.00" y="303.00" width="100.00" height="100.00"></rect><text x="253.00" y="394.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-18" class="xwd__cell--cell xwd__cell--nested" x="303.00" y="303.00" width="100.00" height="100.00"></rect><text x="353.00" y="394.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-19" class="xwd__cell--cell xwd__cell--nested" x="403.00" y="303.00" width="100.00" height="100.00"></rect><text x="453.00" y="394.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-20" class="xwd__cell--cell xwd__cell--nested" x="3.00" y="403.00" width="100.00" height="100.00"></rect><text x="5.00" y="436.83" text-anchor="start" font-size="33.33" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text>8</text><text x="53.00" y="494.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-21" class="xwd__cell--cell xwd__cell--nested" x="103.00" y="403.00" width="100.00" height="100.00"></rect><text x="153.00" y="494.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-22" class="xwd__cell--cell xwd__cell--nested" x="203.00" y="403.00" width="100.00" height="100.00"></rect><text x="253.00" y="494.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-23" class="xwd__cell--cell xwd__cell--nested" x="303.00" y="403.00" width="100.00" height="100.00"></rect><text x="353.00" y="494.67" text-anchor="middle" font-size="66.67" data-testid="cell-text"><text class="xwd__cell--hidden" aria-live="polite"></text></text></g><g class="xwd__cell" data-testid="cell-g"><rect role="cell" tabindex="-1" aria-label="5A: &quot;F1&quot; or &quot;One Battle After Another&quot;, Answer: 5 letters, Letter: 0" id="cell-id-24" class="xwd__cell--block xwd__cell--nested" x="403.00" y="403.00" width="100.00" height="100.00"></rect></g></g><g data-group="grid" data-testid="board-g-group"><path d="M3.00,103.00 l500.00,0.00 M3.00,203.00 l500.00,0.00 M3.00,303.00 l500.00,0.00 M3.00,403.00 l500.00,0.00 M103.00,3.00 l0.00,500.00 M203.00,3.00 l0.00,500.00 M303.00,3.00 l0.00,500.00 M403.00,3.00 l0.00,500.00" stroke="dimgray" vector-effect="non-scaling-stroke"></path><rect x="1.50" y="1.50" width="503.00" height="503.00" stroke="black" stroke-width="3.00" fill="none"></rect></g></svg></div></section></section><section class="xwd__layout--cluelists"><div class="xwd__clue-list--wrapper"><h3 class="xwd__clue-list--title">Across</h3><ol class="xwd__clue-list--list"><li class="xwd__clue--li"><span class="xwd__clue--label">1</span><span class="xwd__clue--text xwd__clue-format">When tripled, "That's correct!"</span></li><li class="xwd__clue--li xwd__clue--selected"><span class="xwd__clue--label">5</span><span class="xwd__clue--text xwd__clue-format">"F1" or "One Battle After Another"</span></li><li class="xwd__clue--li"><span class="xwd__clue--label">6</span><span class="xwd__clue--text xwd__clue-format">Make up for one's sins</span></li><li class="xwd__clue--li"><span class="xwd__clue--label">7</span><span class="xwd__clue--text xwd__clue-format">Title film character who says "That'll do, Donkey. That'll do"</span></li><li class="xwd__clue--li"><span class="xwd__clue--label">8</span><span class="xwd__clue--text xwd__clue-format">Pocket janglers</span></li></ol></div><div class="xwd__clue-list--wrapper"><h3 class="xwd__clue-list--title">Down</h3><ol class="xwd__clue-list--list"><li class="xwd__clue--li xwd__clue--highlighted"><span class="xwd__clue--label">1</span><span class="xwd__clue--text xwd__clue-format">Words before "math" or "honors"</span></li><li class="xwd__clue--li"><span class="xwd__clue--label">2</span><span class="xwd__clue--text xwd__clue-format">What the world's first chess set was carved from</span></li><li class="xwd__clue--li"><span class="xwd__clue--label">3</span><span class="xwd__clue--text xwd__clue-format">Highest digits in Sudoku</span></li><li class="xwd__clue--li"><span class="xwd__clue--label">4</span><span class="xwd__clue--text xwd__clue-format">Nerd</span></li><li class="xwd__clue--li"><span class="xwd__clue--label">5</span><span class="xwd__clue--text xwd__clue-format">Cover up</span></li></ol></div></section></article>
```
