/**
 * Compute whether a solve happened on the same day as the puzzle's print date.
 * Uses a 30-hour window: midnight of printDate to 6 AM the following day,
 * in the user's local timezone. This grace period accounts for people who
 * solve shortly after midnight.
 *
 * @param printDate — puzzle date in YYYY-MM-DD format
 * @param solvedAt — ISO timestamp of when the solve happened
 */
export function computeSolvedSameDay(printDate: string, solvedAt: string): boolean {
	const [year, month, day] = printDate.split('-').map(Number);
	// Window start: midnight local time on printDate
	const windowStart = new Date(year, month - 1, day, 0, 0, 0);
	// Window end: 6 AM local time on the day after printDate (30-hour window)
	const windowEnd = new Date(year, month - 1, day + 1, 6, 0, 0);

	const solved = new Date(solvedAt);
	return solved >= windowStart && solved <= windowEnd;
}
