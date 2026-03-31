Unless otherwise stated, all console logs below are from the current tab of the specified test. A small number of single-line logs are from the background service worker (I mention this before each of those logs)

### Test 1: First archive puzzle (fresh)

Remove 3 rows (from earlier testing) from database.

#### BEFORE SOLVING

https://www.nytimes.com/crosswords/game/mini/2023/02/01:

[PSL] Content script loaded

dumpMiniState()
5155.6f6a37c0b95f55717b53.js:2 --- MINI STATE DUMP (1 key(s)) ---
5155.6f6a37c0b95f55717b53.js:2 games-state-crossword_mini/53936060 → {puzzleId: '20916', printDate: '2023-02-01', completionFraction: 0, firstSolve: undefined, playTimeSeconds: 7, …}checked: []length: 0[[Prototype]]: Array(0)completionFraction: 0firstSolve: undefinedfirstSolveDate: undefinedplayTimeSeconds: 7printDate: "2023-02-01"puzzleId: "20916"revealed: []length: 0[[Prototype]]: Array(0)[[Prototype]]: Object
5155.6f6a37c0b95f55717b53.js:2 --- END ---

- 1 key (53936060)
- correct printDate 2023-02-01, puzzleId 20916.
- completeFraction 0 (unsolved)
- weirdly `playTimeSeconds` is frozen at 7 even though I haven't clicked start / closed the initial modal.
- No additional [PSL] messages

#### AFTER SOLVING

[PSL] Sending solve:
{
"puzzleId": "20916",
"game": "nyt-mini",
"printDate": "2023-02-01",
"solveTimeSeconds": 62,
"aidsUsed": [
"check"
],
"solvedAt": "2026-03-31T11:31:56.954Z",
"source": "auto"
}

(Also in background service worker: "[PSL] Solve buffered: 20916")

dumpMiniState()
5155.6f6a37c0b95f55717b53.js:2 --- MINI STATE DUMP (1 key(s)) ---
5155.6f6a37c0b95f55717b53.js:2 games-state-crossword_mini/53936060 → {puzzleId: '20916', printDate: '2023-02-01', completionFraction: 1, firstSolve: 62, playTimeSeconds: 62, …}checked: (3) [0, 15, 16]completionFraction: 1firstSolve: 62firstSolveDate: "2026-03-31T12:31:56.000+01:00"playTimeSeconds: 62printDate: "2023-02-01"puzzleId: "20916"revealed: [][Prototype]]: Object
5155.6f6a37c0b95f55717b53.js:2 --- END ---

- still one key (53936060)
- correct printDate 2023-02-01, puzzleId 20916
- completeFraction now 1
- firstSolve 62. playTimeSeconds now also 62 (which is correct - on-screen text says 1:02, i.e. 62 seconds)
- No ANON key
- Sending solve (above) contained correct info.

---

### Test 2: Second archive puzzle (consecutive, new tab)

https://www.nytimes.com/crosswords/game/mini/2023/02/02

- NB at this point in the test I have not logged in yet (since I re-installed the extension).
- This puzzle actually IS one that I have completed before. But as this is another potential test case, I WILL PROCEED and deviate from the instructions (I will document what I do differently).

#### BEFORE SOLVING

[PSL] Content script loaded
index.ts-DxbW4AXs.js:1 [PSL] Already solved, sending: Object
{
"puzzleId": "20916",
"game": "nyt-mini",
"printDate": "2023-02-01",
"solveTimeSeconds": 62,
"aidsUsed": [
"check"
],
"solvedAt": "2026-03-31T12:31:56.000+01:00",
"source": "auto"
}
index.ts-DxbW4AXs.js:1 [PSL] Sending solve: Object
{
"puzzleId": "20916",
"game": "nyt-mini",
"printDate": "2023-02-01",
"solveTimeSeconds": 62,
"aidsUsed": [
"check"
],
"solvedAt": "2026-03-31T12:31:56.000+01:00",
"source": "auto"
}

Note that the above objects are wrong - they are trying to send 2023-02-01 (20916) data (62 seconds), but I'm on 2023/02/02 and the previous solve time is a higher value.

#### PUZZLE ALREADY SOLVED

At this point I clicked "view solved puzzle", but an error occurred - instead of seeing the original solve time, I get a "You solved The Mini in 0 seconds." modal. When I go back to the puzzle, it shows the solve time as 0:00.

[PSL] Invalid solve data: Invalid solveTimeSeconds
{
"puzzleId": "20917",
"game": "nyt-mini",
"printDate": "2023-02-02",
"solveTimeSeconds": 0,
"aidsUsed": [
"check"
],
"solvedAt": "2026-03-31T11:40:39.953Z",
"source": "auto"
}

dumpMiniState()
--- MINI STATE DUMP (2 key(s)) ---
games-state-crossword_mini/53936060 →
{
"puzzleId": "20917",
"printDate": "2023-02-02",
"completionFraction": 1,
"firstSolve": 0,
"playTimeSeconds": 0,
"firstSolveDate": "2023-02-02T09:12:14.000+00:00",
"checked": [
0,
1
],
"revealed": []
}

games-state-crossword_mini/ANON →

{
"puzzleId": "20917",
"printDate": "2023-02-02",
"completionFraction": 1,
"firstSolve": 0,
"playTimeSeconds": 0,
"firstSolveDate": "2023-02-02T09:12:14.000+00:00",
"checked": [
0,
1
],
"revealed": []
}
--- END ---

- Now this is interesting. When I run dumpMiniState, I get the correct information: 2023-02-02, 20917, firstSolve/playTimeSeconds 0.
- Note that the solve time is obviously a bug on the NYT website (probably an issue reconciling the current 2026 quiz app code with much older quizzes from 2023). I'm not too concerned about this for now.
- However, prior to this, our extension had a [PSL] Sending solve log which sent the incorrect stale data from test 1.

At some point during the above the background service worker logged this same line for a second time (i.e. duplicate of previous 20916 buffer):

(2) [PSL] Solve buffered: 20916

### Test 2B: Second archive puzzle (consecutive, new tab)

- Redoing this test with a fresh quiz that I have not visited before.
  https://www.nytimes.com/crosswords/game/mini/2023/09/21

#### BEFORE SOLVING

[PSL] Content script loaded

dumpMiniState()
--- MINI STATE DUMP (2 key(s)) ---
games-state-crossword_mini/53936060 →
{
"puzzleId": "21442",
"printDate": "2023-09-21",
"completionFraction": 0,
"playTimeSeconds": 0,
"checked": [],
"revealed": []
}
games-state-crossword_mini/ANON →
{
"puzzleId": "20917",
"printDate": "2023-02-02",
"completionFraction": 1,
"firstSolve": 0,
"playTimeSeconds": 0,
"firstSolveDate": "2023-02-02T09:12:14.000+00:00",
"checked": [
0,
1
],
"revealed": []
}
--- END ---

- Note that for this new archived quiz, the 53936060 key has correct info (2023-09-21, puzzleId 21442).
- ANON object has incorrect info (2023-02-02, 20917) - which is the data from the previous quiz viewed (i.e. for the original test #2).
- However, [PSL] Already solved did not seem to fire.

#### AFTER SOLVING

- NB: this appeared in background service worker: [PSL] Solve buffered: 20917 (not sure if it appeared before or after solve below). Probably appeared after.

[PSL] Sending solve:
{
"puzzleId": "20917",
"game": "nyt-mini",
"printDate": "2023-02-02",
"solveTimeSeconds": 51,
"aidsUsed": [
"check"
],
"solvedAt": "2026-03-31T11:51:41.479Z",
"source": "auto"
}

- All of this is incorrect solve data (from previous 20917 puzzle on 2023-02-02). I.e. original test #2.
- Also note that 20917 now has a solveTimeSeconds of 51 (when previously it was 0).

dumpMiniState()
--- MINI STATE DUMP (2 key(s)) ---

games-state-crossword_mini/53936060 →
{
"puzzleId": "21442",
"printDate": "2023-09-21",
"completionFraction": 1,
"firstSolve": 51,
"playTimeSeconds": 51,
"firstSolveDate": "2026-03-31T12:51:41.000+01:00",
"checked": [
3,
8,
10,
11,
13
],
"revealed": []
}

games-state-crossword_mini/ANON →
{
"puzzleId": "20917",
"printDate": "2023-02-02",
"completionFraction": 1,
"firstSolve": 0,
"playTimeSeconds": 0,
"firstSolveDate": "2023-02-02T09:12:14.000+00:00",
"checked": [
0,
1
],
"revealed": []
}

--- END ---

- Again, 53936060 key shows correct id and date, while ANON shows incorrect data (from previous puzzle).

#### AFTER COMPLETING OTHER TESTS BELOW

- After completing all tests (including the ones after this below), I returned to this tab (which was originally on 2023/09/21 and still had that written in the URL). There was no back button, but I noticed on screen that the page says my time was 0:00 and that the date was February 2, 2023. (The phantom/bugged state being stored in ANON).
- I hit refresh, and the URL updated to:

https://www.nytimes.com/crosswords/game/mini/2023/02/02

- So I think some kind of auto-navigation or history is at foot here.
- Here's what I got after running dumpMiniState again (after all subsequent tests completed):

dumpMiniState()
--- MINI STATE DUMP (2 key(s)) ---
games-state-crossword_mini/53936060 →
{
"puzzleId": "20917",
"printDate": "2023-02-02",
"completionFraction": 1,
"firstSolve": 0,
"playTimeSeconds": 0,
"firstSolveDate": "2023-02-02T09:12:14.000+00:00",
"checked": [
0,
1
],
"revealed": []
}
games-state-crossword_mini/ANON →
{
"puzzleId": "20917",
"printDate": "2023-02-02",
"completionFraction": 1,
"firstSolve": 0,
"playTimeSeconds": 0,
"firstSolveDate": "2023-02-02T09:12:14.000+00:00",
"checked": [
0,
1
],
"revealed": []
}
--- END ---

- Note that both are technically correct (20916, 2023-02-02) and playTimeSeconds is 0, and match what appear on screen. But there was odd behaviour happening on this tab.

### Test 3: Third archive puzzle (same tab navigation)

https://www.nytimes.com/crosswords/game/mini/2023/09/24

#### BEFORE SOLVING

- Background service worker: [PSL] Solve buffered: 21442
- Not sure if this was before/after I loaded new, current quiz (test 3). I think after.
- I forgot to check the game state keys with dumpMiniState() before this one.

[PSL] Content script loaded
[PSL] Already solved, sending:
{
"puzzleId": "21442",
"game": "nyt-mini",
"printDate": "2023-09-21",
"solveTimeSeconds": 51,
"aidsUsed": [
"check"
],
"solvedAt": "2026-03-31T12:51:41.000+01:00",
"source": "auto"
}[PSL] Sending solve:
{
"puzzleId": "21442",
"game": "nyt-mini",
"printDate": "2023-09-21",
"solveTimeSeconds": 51,
"aidsUsed": [
"check"
],
"solvedAt": "2026-03-31T12:51:41.000+01:00",
"source": "auto"
}

- Both objects incorrect as I'm on 2023/09/24

#### AFTER SOLVE

- Background service worker: [PSL] Solve buffered: 20917
- Definitely appeared after solving this time.

[PSL] Sending solve:
{
"puzzleId": "20917",
"game": "nyt-mini",
"printDate": "2023-02-02",
"solveTimeSeconds": 43,
"aidsUsed": [
"check"
],
"solvedAt": "2026-03-31T11:59:38.632Z",
"source": "auto"
}

- NB incorrect solve again (from test #2): 20917, 2023-02-02
- Note that 20917 now has a solve time of 43 seconds, when previously it was 51 (and before that 0). 0 is, I think, the correct time (due to a NYT bug).

--- MINI STATE DUMP (2 key(s)) ---
games-state-crossword_mini/53936060 →
{
"puzzleId": "21443",
"printDate": "2023-09-24",
"completionFraction": 1,
"firstSolve": 43,
"playTimeSeconds": 43,
"firstSolveDate": "2026-03-31T12:59:38.000+01:00",
"checked": [
2,
4,
11,
12
],
"revealed": []
}

games-state-crossword_mini/ANON →
{
"puzzleId": "20917",
"printDate": "2023-02-02",
"completionFraction": 1,
"firstSolve": 0,
"playTimeSeconds": 0,
"firstSolveDate": "2023-02-02T09:12:14.000+00:00",
"checked": [
0,
1
],
"revealed": []
}
--- END ---

- 53936060 state shows correct data (2023-09-24, 21443)
- ANON again shows correct data from 20917.
- NB at this point (and during test 2B and 3), I still have the 20916 2023-02-02 tab open in the background (though I haven't navigated to it or looked at its console).

### Test 4: Today's daily puzzle (no date in URL) (in a new tab)

https://www.nytimes.com/crosswords/game/mini

This is the 2026-03-31 quiz.

#### BEFORE SOLVING

- Background service worker: [PSL] Solve buffered: 21443
- This appeared right when I opened the new tab.

[PSL] Content script loaded
[PSL] Already solved, sending:
{
"puzzleId": "21443",
"game": "nyt-mini",
"printDate": "2023-09-24",
"solveTimeSeconds": 43,
"aidsUsed": [
"check"
],
"solvedAt": "2026-03-31T12:59:38.000+01:00",
"source": "auto"
}

[PSL] Sending solve:
{
"puzzleId": "21443",
"game": "nyt-mini",
"printDate": "2023-09-24",
"solveTimeSeconds": 43,
"aidsUsed": [
"check"
],
"solvedAt": "2026-03-31T12:59:38.000+01:00",
"source": "auto"
}

- Note again that we're sending stale date from the most recent puzzle/tab (21443, 2023-09-24).

dumpMiniState()
--- MINI STATE DUMP (2 key(s)) ---
games-state-crossword_mini/53936060 →
{
"puzzleId": "23912",
"printDate": "2026-03-31",
"completionFraction": 0,
"playTimeSeconds": 0,
"checked": [],
"revealed": []
}

games-state-crossword_mini/ANON →
{
"puzzleId": "20917",
"printDate": "2023-02-02",
"completionFraction": 1,
"firstSolve": 0,
"playTimeSeconds": 0,
"firstSolveDate": "2023-02-02T09:12:14.000+00:00",
"checked": [
0,
1
],
"revealed": []
}
--- END ---

#### AFTER SOLVING

- Background service worker: [PSL] Solve buffered: 20917

[PSL] Sending solve:
{
"puzzleId": "20917",
"game": "nyt-mini",
"printDate": "2023-02-02",
"solveTimeSeconds": 29,
"aidsUsed": [
"check"
],
"solvedAt": "2026-03-31T12:11:37.057Z",
"source": "auto"
}

- Again, stale solve data (from test 2) is trying to be sent (20917, 2023-02-02).
- Solve time for 20917 has now updated to 29 seconds (!!) after previously being other values.

dumpMiniState()
--- MINI STATE DUMP (2 key(s)) ---
games-state-crossword_mini/53936060 →
{
"puzzleId": "23912",
"printDate": "2026-03-31",
"completionFraction": 1,
"firstSolve": 29,
"playTimeSeconds": 29,
"firstSolveDate": "2026-03-31T13:11:37.000+01:00",
"checked": [],
"revealed": []
}

games-state-crossword_mini/ANON →
{
"puzzleId": "20917",
"printDate": "2023-02-02",
"completionFraction": 1,
"firstSolve": 0,
"playTimeSeconds": 0,
"firstSolveDate": "2023-02-02T09:12:14.000+00:00",
"checked": [
0,
1
],
"revealed": []
}
--- END ---

- Again, 53936060 has correct info (23912, 2026-03-01)
- ANON is still stuck on 20917 (2023-02-02).

#### Test 5: Logging in and observing solve writes

https://www.nytimes.com/crosswords/game/mini

#### BEFORE LOGGING IN

1 row in DB:

{"idx":0,"id":"88b5feab-2fdd-4d0c-8ac6-44f631b061b8","user_id":"ed673695-140b-422b-bc1c-3bd4a91e8836","puzzle_id":"20975","game":"nyt-mini","print_date":"2023-03-02","solve_time_seconds":81,"aids_used":["check"],"source":"auto","solved_at":"2026-03-30 15:55:30+00","created_at":"2026-03-31 11:22:39.660726+00"}

Not sure when this was added. Possibly after I removed 3 rows before the testing, but before I removed the extension and cleared localStorage. The row (puzzle_id 20975) doesn't seem to match any of the ones we were working on in these tests, although the date is close (2023-03-02).

#### AFTER SIGNING IN

Background Service Worker:
[PSL] Buffer flushed: 7 inserted, 0 remaining

Current tab (game/mini from test #4):
nothing logged

dumpMiniState()
(returns same data as test #4 after puzzle).

After this I went to Application > Extension storage > Puzzle Scoreboard > Local and found this:

psl_solve_buffer: []
sb-anpsbufdplagxceehqbd-auth-token: {"access_token":"REDACTED","token_type":"bearer","expires_in":3600,"expires_at":1774963264,"refresh_token":"6ljkt6xdmhal","user":{"id":"ed673695-140b-422b-bc1c-3bd4a91e8836","aud":"authenticated","role":"authenticated","email":"REDACTED@gmail.com","email_confirmed_at":"2026-03-30T14:04:21.474371Z","phone":"","confirmed_at":"2026-03-30T14:04:21.474371Z","last_sign_in_at":"2026-03-31T12:21:04.927204794Z","app_metadata":{"provider":"google","providers":["google"]},"user_metadata":{"avatar_url":"https://lh3.googleusercontent.com/a/ACg8ocKKExaJT1CSuUbKQCJPz6mfWJAdAFUuke5YbgtfixdfvOOTOTtMvQ=s96-c","email":"REDACTED","email_verified":true,"full_name":"REDACTED","iss":"https://accounts.google.com","name":"REDACTED","phone_verified":false,"picture":"https://lh3.googleusercontent.com/a/ACg8ocKKExaJT1CSuUbKQCJPz6mfWJAdAFUuke5YbgtfixdfvOOTOTtMvQ=s96-c","provider_id":"104141808940338807248","sub":"104141808940338807248"},"identities":[{"identity_id":"4f132637-3287-4008-af08-6de2a40955c7","id":"104141808940338807248","user_id":"ed673695-140b-422b-bc1c-3bd4a91e8836","identity_data":{"avatar_url":"https://lh3.googleusercontent.com/a/ACg8ocKKExaJT1CSuUbKQCJPz6mfWJAdAFUuke5YbgtfixdfvOOTOTtMvQ=s96-c","email":"REDACTED@gmail.com","email_verified":true,"full_name":"REDACTED","iss":"https://accounts.google.com","name":"REDACTED","phone_verified":false,"picture":"https://lh3.googleusercontent.com/a/ACg8ocKKExaJT1CSuUbKQCJPz6mfWJAdAFUuke5YbgtfixdfvOOTOTtMvQ=s96-c","provider_id":"104141808940338807248","sub":"104141808940338807248"},"provider":"google","last_sign_in_at":"2026-03-30T14:04:21.466003Z","created_at":"2026-03-30T14:04:21.46606Z","updated_at":"2026-03-30T15:44:50.719792Z","email":"REDACTED@gmail.com"}],"created_at":"2026-03-30T14:04:21.435944Z","updated_at":"2026-03-31T12:21:04.950188Z","is_anonymous":false}}

In the database, I see 4 extra rows (now 5 total) with:

puzzleId, print_Date, solve_time_seconds
20916, 2023-02-01, 62
20917, 2023-02-02, 51
20975, 2023-03-02, 81
21443, 2023-09-24, 43
21442, 2023-09-21, 51

Note that 20917 - the solve data that repeatedly came up again and again on different quizzes (and was stored in the ANON game state), appears to have a solve time of 51 seconds. Originally it was 0 seconds (which is correct - as it was bugged).

Out of curiosity, I tried to find other localStorage keys that have user ID:

for (const [key, value] of Object.entries(localStorage)) {
if (key.includes("53936060")) {
console.log(key)
}
}
localforage/53936060#pendingCommits
localforage/53936060@21032
localforage/53936060@20916
localforage/53936060@21443#lastPlayed
localforage/53936060@21442#lastPlayed
games-state-crossword_mini/53936060
prd-rh-53936060

And more. Seems like localforage tracks game state with commits or something.
