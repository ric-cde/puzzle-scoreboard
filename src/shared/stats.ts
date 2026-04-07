import type {
	Solve,
	PersonalStats,
	LeagueStats,
	LeagueMemberStats,
	LeagueHeadlineStats,
	HeadlineStat,
	LeagueMemberInfo,
	TimeRange,
} from './types';

// --- Date range helpers ---

function formatDateStr(d: Date): string {
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDaysToDate(d: Date, days: number): string {
	const result = new Date(d);
	result.setDate(result.getDate() + days);
	return formatDateStr(result);
}

/** Get the date range for a time-range filter. For 'year', pass a specific year (defaults to current). */
export function getDateRange(range: TimeRange, year?: number): { from: string; to: string } {
	const today = new Date();
	const to = formatDateStr(today);
	switch (range) {
		case '7d': return { from: addDaysToDate(today, -6), to };
		case '30d': return { from: addDaysToDate(today, -29), to };
		case '6m': return { from: addDaysToDate(today, -182), to };
		case 'year': {
			const y = year ?? today.getFullYear();
			const isCurrentYear = y === today.getFullYear();
			return { from: `${y}-01-01`, to: isCurrentYear ? to : `${y}-12-31` };
		}
		case 'all': return { from: '2000-01-01', to };
	}
}

/** Extract distinct years that have at least one solve. */
export function getAvailableYears(solves: Solve[]): number[] {
	const years = new Set<number>();
	for (const s of solves) {
		years.add(parseInt(s.print_date.slice(0, 4), 10));
	}
	return [...years].sort((a, b) => b - a); // descending (newest first)
}

/** Filter solves to a date range. */
export function filterSolvesByRange(solves: Solve[], from: string, to: string): Solve[] {
	return solves.filter((s) => s.print_date >= from && s.print_date <= to);
}

// --- Streak computation ---

/** Check if two YYYY-MM-DD dates are consecutive calendar days. */
function isConsecutiveDay(earlier: string, later: string): boolean {
	const d = new Date(earlier + 'T00:00:00');
	d.setDate(d.getDate() + 1);
	return formatDateStr(d) === later;
}

/**
 * Compute current and longest streaks from a set of dates with same-day solves.
 * Current streak counts consecutive days ending at the most recent date,
 * but only if that date is today or yesterday (otherwise streak is broken).
 */
function computeStreaks(sameDayDates: string[]): { current: number; longest: number } {
	if (sameDayDates.length === 0) return { current: 0, longest: 0 };

	const sorted = [...sameDayDates].sort();
	let longest = 1;
	let run = 1;
	const runs: { end: string; length: number }[] = [];

	for (let i = 1; i < sorted.length; i++) {
		if (isConsecutiveDay(sorted[i - 1], sorted[i])) {
			run++;
		} else {
			runs.push({ end: sorted[i - 1], length: run });
			if (run > longest) longest = run;
			run = 1;
		}
	}
	runs.push({ end: sorted[sorted.length - 1], length: run });
	if (run > longest) longest = run;

	// Current streak: the last run, but only if it ends today or yesterday
	const lastRun = runs[runs.length - 1];
	const today = formatDateStr(new Date());
	const yesterday = addDaysToDate(new Date(), -1);
	const current = (lastRun.end === today || lastRun.end === yesterday) ? lastRun.length : 0;

	return { current, longest };
}

// --- Personal stats (10-B4) ---

export function computePersonalStats(solves: Solve[]): PersonalStats {
	if (solves.length === 0) {
		return { fastestTime: null, averageTime: null, totalSeconds: 0, currentStreak: 0, longestStreak: 0, totalSolves: 0, topTen: [] };
	}

	const times = solves.map((s) => s.solve_time_seconds);
	const fastestTime = Math.min(...times);
	const averageTime = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
	const totalSeconds = times.reduce((a, b) => a + b, 0);

	// Streaks: consecutive days with solved_same_day === true
	const sameDayDates = solves.filter((s) => s.solved_same_day).map((s) => s.print_date);
	const uniqueDates = [...new Set(sameDayDates)];
	const { current: currentStreak, longest: longestStreak } = computeStreaks(uniqueDates);

	// Top 10 fastest
	const topTen = [...solves].sort((a, b) => a.solve_time_seconds - b.solve_time_seconds).slice(0, 10);

	return { fastestTime, averageTime, totalSeconds, currentStreak, longestStreak, totalSolves: solves.length, topTen };
}

// --- League stats (10-B6) ---

export function computeLeagueStats(solves: Solve[], members: LeagueMemberInfo[]): LeagueStats {
	const nicknameMap = new Map<string, string>();
	for (const m of members) {
		nicknameMap.set(m.user_id, m.nickname || m.user_id.slice(0, 8));
	}
	const nick = (userId: string) => nicknameMap.get(userId) || userId.slice(0, 8);

	// Group solves by date, then by user
	const byDate = new Map<string, Map<string, Solve>>();
	for (const s of solves) {
		if (!byDate.has(s.print_date)) byDate.set(s.print_date, new Map());
		const dateMap = byDate.get(s.print_date)!;
		// If a user has multiple solves for the same date, keep the fastest
		const existing = dateMap.get(s.user_id);
		if (!existing || s.solve_time_seconds < existing.solve_time_seconds) {
			dateMap.set(s.user_id, s);
		}
	}

	// Compute per-date winners and ties
	// A win only counts on days where 2+ members submitted solves
	const dailyWinners = new Map<string, string[]>(); // date → [userId, ...]
	let ties = 0;
	for (const [date, dateMap] of byDate) {
		if (dateMap.size < 2) continue; // need 2+ solvers for a competitive day
		const entries = [...dateMap.values()].sort((a, b) => a.solve_time_seconds - b.solve_time_seconds);
		const bestTime = entries[0].solve_time_seconds;
		const winners = entries.filter((s) => s.solve_time_seconds === bestTime);
		if (winners.length > 1) {
			ties++;
			// Tied — no sole winner for this date
			dailyWinners.set(date, []);
		} else {
			dailyWinners.set(date, [winners[0].user_id]);
		}
	}

	// Per-member stats
	const memberStatsMap = new Map<string, LeagueMemberStats>();
	for (const m of members) {
		memberStatsMap.set(m.user_id, {
			userId: m.user_id,
			nickname: nick(m.user_id),
			fastestTime: null,
			wins: 0,
			longestStreak: 0,
			attempts: 0,
			averageTime: null,
			totalSeconds: 0,
			totalSolves: 0,
		});
	}

	// Aggregate per-member
	const userSolves = new Map<string, Solve[]>();
	for (const s of solves) {
		if (!userSolves.has(s.user_id)) userSolves.set(s.user_id, []);
		userSolves.get(s.user_id)!.push(s);
	}

	for (const [userId, uSolves] of userSolves) {
		let ms = memberStatsMap.get(userId);
		if (!ms) {
			// User has solves but isn't in members list (edge case)
			ms = { userId, nickname: nick(userId), fastestTime: null, wins: 0, longestStreak: 0, attempts: 0, averageTime: null, totalSeconds: 0, totalSolves: 0 };
			memberStatsMap.set(userId, ms);
		}
		const times = uSolves.map((s) => s.solve_time_seconds);
		ms.fastestTime = Math.min(...times);
		ms.averageTime = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
		ms.totalSeconds = times.reduce((a, b) => a + b, 0);
		ms.totalSolves = uSolves.length;
		ms.attempts = uSolves.length;

		// Solve streaks
		const sameDayDates = [...new Set(uSolves.filter((s) => s.solved_same_day).map((s) => s.print_date))];
		const { longest } = computeStreaks(sameDayDates);
		ms.longestStreak = longest;
	}

	// Count wins per member
	for (const winners of dailyWinners.values()) {
		for (const userId of winners) {
			const ms = memberStatsMap.get(userId);
			if (ms) ms.wins++;
		}
	}

	// Compute win streaks per member
	const sortedDates = [...dailyWinners.keys()].sort();
	const winStreaks = new Map<string, number>(); // userId → longest win streak
	const currentWinStreaks = new Map<string, number>(); // userId → current run

	for (const date of sortedDates) {
		const winners = dailyWinners.get(date)!;
		// For each member: if they won this date, extend their streak; otherwise reset
		for (const [userId] of memberStatsMap) {
			if (winners.includes(userId)) {
				const current = (currentWinStreaks.get(userId) ?? 0) + 1;
				currentWinStreaks.set(userId, current);
				const best = winStreaks.get(userId) ?? 0;
				if (current > best) winStreaks.set(userId, current);
			} else {
				currentWinStreaks.set(userId, 0);
			}
		}
	}

	// Headline stats
	const allMembers = [...memberStatsMap.values()];
	const headlines: LeagueHeadlineStats = {
		fastestTime: pickBest(allMembers, (m) => m.fastestTime, 'min'),
		mostWins: pickBest(allMembers, (m) => m.wins, 'max'),
		longestStreak: pickBest(allMembers, (m) => m.longestStreak, 'max'),
		longestWinStreak: pickBestFromMap(winStreaks, nicknameMap),
		lowestTotal: pickBest(allMembers, (m) => m.totalSeconds > 0 ? m.totalSeconds : null, 'min'),
		ties,
	};

	return { members: allMembers, headlines };
}

function pickBest(
	members: LeagueMemberStats[],
	getValue: (m: LeagueMemberStats) => number | null,
	mode: 'min' | 'max',
): HeadlineStat | null {
	let best: LeagueMemberStats | null = null;
	let bestVal: number | null = null;
	for (const m of members) {
		const v = getValue(m);
		if (v === null || v === 0) continue;
		if (bestVal === null || (mode === 'min' ? v < bestVal : v > bestVal)) {
			bestVal = v;
			best = m;
		}
	}
	if (!best || bestVal === null) return null;
	return { value: bestVal, userId: best.userId, nickname: best.nickname };
}

function pickBestFromMap(
	map: Map<string, number>,
	nicknameMap: Map<string, string>,
): HeadlineStat | null {
	let bestId: string | null = null;
	let bestVal = 0;
	for (const [userId, val] of map) {
		if (val > bestVal) {
			bestVal = val;
			bestId = userId;
		}
	}
	if (!bestId || bestVal === 0) return null;
	return { value: bestVal, userId: bestId, nickname: nicknameMap.get(bestId) || bestId.slice(0, 8) };
}
