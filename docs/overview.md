---
version: 0.1.0
createdAt: 2026-03-31
updatedAt: 2026-03-31
---

# Puzzle Score League

This is an overview and brainstorming document for a Chrome extension used between two friends to keep track of their scores when doing the NYT mini crossword puzzle.

# Background

- Every day of the week, The New York Times add a new Mini crossword puzzle: https://www.nytimes.com/crosswords/game/mini
- Each new quiz has a popup modal over the quiz: "Ready to start solving?", along with the day of the week and date,and a Play button.
- When you click play, a timer starts counting. When you fill in all correct answers, the timer stops and a final time is recorded. E.g. "Congratulations! You solved The Mini in 30 seconds."
- You must be logged in to play.
- Having an active subscription also lets you do Mini puzzles posted on other days.

# Features

- Chrome extension which sees/tracks a users final time for each Mini puzzle.
- User's first solve time for a given Mini is recorded by the extension, and then stored remotely in a PostgreSQL database.
- The extension should have 1 or two fallbacks in case the time is not recorded correctly, including a manual pop-up which invites the user to enter their score (which only fires if the puzzle was completed but)
- Fallback: if for some reason the puzzle time extraction fails, the extension will prompt the user to enter their time in manually.

# Stretch features (extended)

- A) On a given Mini puzzle, the extension pulls details of attempts from other user(s) from the sheet/server.
- B) On the Mini puzzle page (which displays a "Ready to start solving?" modal), any other user's attempts and associated times are listed inline but behind "click to reveal".
- C) After starting, as the time counts up towards the "best" score of any other users, the background should flash colour (with pass-through opacity) in the last 10 seconds to signify that time is running out to be the best score. E.g. the white background goes a shade of yellow, and every second the shade increases towards pure yellow or red as the time to beat approaches. (Perhaps on the last second the background goes a different colour, like red, to give one last short sharp visual indicator). This feature also needs to be configurable (see below).
- D) User settings (preferences) view in extension. Should be configurable in extension. (Don't think necessary to persist to DB - settings will be very basic).
- F) Expand support for other puzzles/games (Spelling Bee)
- G) In settings, view for all games to which a user is subscribed. Discuss: should we let users remove subscribed games? Delete data?
- H) Right to be forgotten. Delete all user data. (2 confirmation screens, plus a "type your email" prompt).
- I) Individual score tracking + toasts/awards. E.g. when puzzle completed, "Your fastest time this year!".
- J) Notifications/toasts about other users' scores. E.g. "Ric scored better than you yesterday". Scenario: you're the first to do Monday's quiz. You come back on Tuesday to do another quiz - but extension should show you how you fared vs. the other person without needing to go looking.

# Names

TBD
PuzzlePals
CrossCrunch
Puzzle Rankr
Clue Bird
PuzzNudge
