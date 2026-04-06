# Personal stats screen

1. Inside the personal score personal-score-card, add an icon and a link to 'Your stats'. Use this icon from Lucide:

https://lucide.dev/icons/chart-column-increasing

Clicking this navigates to a Personal stats screen in the pop-up. Show a 'Back to main' link in the top left.

- Show the user's default nickname as a title at the top.
- Show a stats card for each subscribed game as follows:
    - Stat picker: dropdown which allows you to pick a relevant metric. (For NYT-Mini, only option is First Solve - all relevant head to head stats below will use First Solve).
    - Chart: choose an appropriate, attractive means to display charts with JS in a Chrome Extension like ours.
        - Y-axis should display up to 3 metrics. (For now, we just want solve time (seconds).
        - X-axis (left to right) should each be a date with solve data for that date.
        - A filter allows user to filter by: last week (7 days), last month (30 days), year so far, last year (365 days), and all time.
        - By default, display last 7 days.
        - Stats are pulled from local cache.
    - A grid of key stats for metrics associated with the game. Include:
        - Fastest ever time (i.e. metric 1 for NYT). Unit: seconds
        - Average time.
        - Current solve streak. (i.e. consecutive number of days where a user solves on print date according to solved_same_day)
        - Longest solve streak.
        - Total Solves. Unit: solves.
    - A short table of top 10 fastest times (in order of fastest), each of which is a hyperlink to the relevant puzzle.

Remember: this stats page must be written in a relatively generic way that allow us to use it for other games in future with different data shape. Thus it needs to be a template.

# League stats screen (per game)

2. Inside the league leaderboard card, add an icon and a link to 'League stats'. Use same icon from Lucide.

Clicking this navigates to a League stats screen in the pop-up for the currently selected game (see 10-C2). Show a 'Back to main' link in the top left.

Reuse some of the same template/components as the personal stats screen.

    - Chart: same as personal chart. However, instead of just one set of data, we should now have x data points (where x is the number of members of the league). E.g. if we had 3 users, the chart should display a point for the solve time of each user (y-axis) on each date they complete the puzzle.
    - Implement some clever, attractive, interesting way to design this chart which makes it easy to compare times of the users. I.e. it should be easy to see the fast times and the outliers and the relative difference between times each day.
    - Again,  filter allows user to filter by: last week (7 days), last month (30 days), year so far, last year (365 days), and all time.
    - Stats probably need to be pulled from database?
    - A grid of key stats for metrics associated with the game. Show the relevant user nickname next to each stat. Include:
    	- Fastest ever time (i.e. metric 1 for NYT). Unit: seconds.
    	- Most wins. (I.e. finished faster on a given date than anyone else on leaderboard)
    	- Longest solve streak (i.e. consecutive number of days where a user solves on print date according to solved_same_day). Unit: days.
    	- Longest win streak (i.e. consecutive wins).
    	- Ties. (Where each user had same score).
    - Next, show a table of stats for each user. Click to order (ascending/descending) on any column header. It should feed from same data that feeds the chart (i.e. the chart filter should apply to it). It should have a column for each user which shows:
    	- Fastest time.
    	- Wins.
    	- Longest streak.
    	- Attempts.
    	- Average time.
    	- Total Solves. Unit: solves.
