import { describe, it, expect } from 'vitest';
import type { Solve, LeagueMemberInfo } from '../types';
import { computePersonalStats, computeLeagueStats, getDateRange, filterSolvesByRange, getAvailableYears } from '../stats';

function makeSolve(overrides: Partial<Solve> = {}): Solve {
	return {
		id: 'id-1',
		user_id: 'user-1',
		puzzle_id: 'mini-2026-04-01',
		game: 'nyt-mini',
		print_date: '2026-04-01',
		solve_time_seconds: 60,
		aids_used: [],
		metrics: {},
		solved_same_day: true,
		source: 'auto',
		solved_at: '2026-04-01T12:00:00Z',
		created_at: '2026-04-01T12:00:00Z',
		...overrides,
	};
}

describe('getDateRange', () => {
	it('returns correct range for 7d', () => {
		const range = getDateRange('7d');
		expect(range.to).toBeTruthy();
		// from should be 6 days before to
		const from = new Date(range.from + 'T00:00:00');
		const to = new Date(range.to + 'T00:00:00');
		expect(to.getTime() - from.getTime()).toBe(6 * 86400000);
	});

	it('returns correct range for 6m', () => {
		const range = getDateRange('6m');
		const from = new Date(range.from + 'T00:00:00');
		const to = new Date(range.to + 'T00:00:00');
		expect(to.getTime() - from.getTime()).toBe(182 * 86400000);
	});

	it('returns current year range for year (no arg)', () => {
		const range = getDateRange('year');
		const y = new Date().getFullYear();
		expect(range.from).toBe(`${y}-01-01`);
		// to should be today (current year)
		expect(range.to).toBeTruthy();
	});

	it('returns full year range for a past year', () => {
		const range = getDateRange('year', 2025);
		expect(range.from).toBe('2025-01-01');
		expect(range.to).toBe('2025-12-31');
	});

	it('returns wide range for all', () => {
		const range = getDateRange('all');
		expect(range.from).toBe('2000-01-01');
	});
});

describe('getAvailableYears', () => {
	it('returns distinct years in descending order', () => {
		const solves = [
			makeSolve({ print_date: '2024-06-01' }),
			makeSolve({ print_date: '2026-04-01', puzzle_id: 'p2' }),
			makeSolve({ print_date: '2024-12-31', puzzle_id: 'p3' }),
			makeSolve({ print_date: '2025-01-15', puzzle_id: 'p4' }),
		];
		expect(getAvailableYears(solves)).toEqual([2026, 2025, 2024]);
	});

	it('returns empty array for no solves', () => {
		expect(getAvailableYears([])).toEqual([]);
	});
});

describe('filterSolvesByRange', () => {
	it('filters solves within range', () => {
		const solves = [
			makeSolve({ print_date: '2026-04-01' }),
			makeSolve({ print_date: '2026-04-05' }),
			makeSolve({ print_date: '2026-04-10' }),
		];
		const result = filterSolvesByRange(solves, '2026-04-02', '2026-04-08');
		expect(result).toHaveLength(1);
		expect(result[0].print_date).toBe('2026-04-05');
	});
});

describe('computePersonalStats', () => {
	it('returns empty stats for no solves', () => {
		const stats = computePersonalStats([]);
		expect(stats.fastestTime).toBeNull();
		expect(stats.averageTime).toBeNull();
		expect(stats.totalSolves).toBe(0);
		expect(stats.topTen).toHaveLength(0);
	});

	it('computes fastest, average, and total time', () => {
		const solves = [
			makeSolve({ solve_time_seconds: 30 }),
			makeSolve({ solve_time_seconds: 60, puzzle_id: 'p2', print_date: '2026-04-02' }),
			makeSolve({ solve_time_seconds: 90, puzzle_id: 'p3', print_date: '2026-04-03' }),
		];
		const stats = computePersonalStats(solves);
		expect(stats.fastestTime).toBe(30);
		expect(stats.averageTime).toBe(60);
		expect(stats.totalSeconds).toBe(180);
		expect(stats.totalSolves).toBe(3);
	});

	it('computes top 10 sorted by fastest', () => {
		const solves = Array.from({ length: 15 }, (_, i) =>
			makeSolve({ solve_time_seconds: 100 - i, puzzle_id: `p${i}`, print_date: `2026-04-${String(i + 1).padStart(2, '0')}` }),
		);
		const stats = computePersonalStats(solves);
		expect(stats.topTen).toHaveLength(10);
		expect(stats.topTen[0].solve_time_seconds).toBe(86); // 100-14
		expect(stats.topTen[9].solve_time_seconds).toBe(95); // 100-5
	});

	it('computes streaks from consecutive same-day solves', () => {
		// Streak of 3: Apr 1, 2, 3
		const solves = [
			makeSolve({ print_date: '2026-04-01', solved_same_day: true }),
			makeSolve({ print_date: '2026-04-02', solved_same_day: true, puzzle_id: 'p2' }),
			makeSolve({ print_date: '2026-04-03', solved_same_day: true, puzzle_id: 'p3' }),
			// Gap — Apr 4 missing
			makeSolve({ print_date: '2026-04-05', solved_same_day: true, puzzle_id: 'p5' }),
		];
		const stats = computePersonalStats(solves);
		expect(stats.longestStreak).toBe(3);
	});

	it('current streak is 0 if last same-day solve is old', () => {
		const solves = [
			makeSolve({ print_date: '2025-01-01', solved_same_day: true }),
			makeSolve({ print_date: '2025-01-02', solved_same_day: true, puzzle_id: 'p2' }),
		];
		const stats = computePersonalStats(solves);
		expect(stats.currentStreak).toBe(0);
		expect(stats.longestStreak).toBe(2);
	});

	it('handles solves with solved_same_day false', () => {
		const solves = [
			makeSolve({ print_date: '2026-04-01', solved_same_day: false }),
			makeSolve({ print_date: '2026-04-02', solved_same_day: false, puzzle_id: 'p2' }),
		];
		const stats = computePersonalStats(solves);
		expect(stats.currentStreak).toBe(0);
		expect(stats.longestStreak).toBe(0);
	});
});

describe('computeLeagueStats', () => {
	const members: LeagueMemberInfo[] = [
		{ user_id: 'alice', nickname: 'Alice' },
		{ user_id: 'bob', nickname: 'Bob' },
	];

	it('returns empty stats for no solves', () => {
		const stats = computeLeagueStats([], members);
		expect(stats.members).toHaveLength(2);
		expect(stats.headlines.fastestTime).toBeNull();
		expect(stats.headlines.ties).toBe(0);
	});

	it('computes per-member stats', () => {
		const solves = [
			makeSolve({ user_id: 'alice', solve_time_seconds: 30, print_date: '2026-04-01' }),
			makeSolve({ user_id: 'alice', solve_time_seconds: 50, print_date: '2026-04-02', puzzle_id: 'p2' }),
			makeSolve({ user_id: 'bob', solve_time_seconds: 40, print_date: '2026-04-01', puzzle_id: 'p3' }),
		];
		const stats = computeLeagueStats(solves, members);
		const alice = stats.members.find((m) => m.userId === 'alice')!;
		const bob = stats.members.find((m) => m.userId === 'bob')!;

		expect(alice.fastestTime).toBe(30);
		expect(alice.averageTime).toBe(40);
		expect(alice.totalSolves).toBe(2);
		expect(bob.fastestTime).toBe(40);
		expect(bob.totalSolves).toBe(1);
	});

	it('computes wins (sole fastest on a date)', () => {
		const solves = [
			// Day 1: Alice wins (30 < 40)
			makeSolve({ user_id: 'alice', solve_time_seconds: 30, print_date: '2026-04-01' }),
			makeSolve({ user_id: 'bob', solve_time_seconds: 40, print_date: '2026-04-01', puzzle_id: 'p2' }),
			// Day 2: Bob wins (25 < 35)
			makeSolve({ user_id: 'alice', solve_time_seconds: 35, print_date: '2026-04-02', puzzle_id: 'p3' }),
			makeSolve({ user_id: 'bob', solve_time_seconds: 25, print_date: '2026-04-02', puzzle_id: 'p4' }),
		];
		const stats = computeLeagueStats(solves, members);
		const alice = stats.members.find((m) => m.userId === 'alice')!;
		const bob = stats.members.find((m) => m.userId === 'bob')!;
		expect(alice.wins).toBe(1);
		expect(bob.wins).toBe(1);
	});

	it('counts ties correctly (no winner on tied days)', () => {
		const solves = [
			// Day 1: tie at 30s
			makeSolve({ user_id: 'alice', solve_time_seconds: 30, print_date: '2026-04-01' }),
			makeSolve({ user_id: 'bob', solve_time_seconds: 30, print_date: '2026-04-01', puzzle_id: 'p2' }),
		];
		const stats = computeLeagueStats(solves, members);
		const alice = stats.members.find((m) => m.userId === 'alice')!;
		const bob = stats.members.find((m) => m.userId === 'bob')!;
		expect(alice.wins).toBe(0);
		expect(bob.wins).toBe(0);
		expect(stats.headlines.ties).toBe(1);
	});

	it('computes headline stats with correct nicknames', () => {
		const solves = [
			makeSolve({ user_id: 'alice', solve_time_seconds: 20, print_date: '2026-04-01' }),
			makeSolve({ user_id: 'bob', solve_time_seconds: 40, print_date: '2026-04-01', puzzle_id: 'p2' }),
		];
		const stats = computeLeagueStats(solves, members);
		expect(stats.headlines.fastestTime?.nickname).toBe('Alice');
		expect(stats.headlines.fastestTime?.value).toBe(20);
	});

	it('does not count a win when only one solver on a date', () => {
		const solves = [
			// Day 1: only Alice solves
			makeSolve({ user_id: 'alice', solve_time_seconds: 30, print_date: '2026-04-01' }),
			// Day 2: both solve — Bob wins
			makeSolve({ user_id: 'alice', solve_time_seconds: 50, print_date: '2026-04-02', puzzle_id: 'p2' }),
			makeSolve({ user_id: 'bob', solve_time_seconds: 25, print_date: '2026-04-02', puzzle_id: 'p3' }),
		];
		const stats = computeLeagueStats(solves, members);
		const alice = stats.members.find((m) => m.userId === 'alice')!;
		const bob = stats.members.find((m) => m.userId === 'bob')!;
		// Day 1 has only 1 solver — no win awarded
		expect(alice.wins).toBe(0);
		expect(bob.wins).toBe(1);
	});

	it('computes totalSeconds per member', () => {
		const solves = [
			makeSolve({ user_id: 'alice', solve_time_seconds: 30, print_date: '2026-04-01' }),
			makeSolve({ user_id: 'alice', solve_time_seconds: 50, print_date: '2026-04-02', puzzle_id: 'p2' }),
			makeSolve({ user_id: 'bob', solve_time_seconds: 40, print_date: '2026-04-01', puzzle_id: 'p3' }),
		];
		const stats = computeLeagueStats(solves, members);
		const alice = stats.members.find((m) => m.userId === 'alice')!;
		const bob = stats.members.find((m) => m.userId === 'bob')!;
		expect(alice.totalSeconds).toBe(80);
		expect(bob.totalSeconds).toBe(40);
		// Headline lowestTotal should be Bob (40 < 80)
		expect(stats.headlines.lowestTotal?.nickname).toBe('Bob');
		expect(stats.headlines.lowestTotal?.value).toBe(40);
	});

	it('handles single-member league (no wins without opponent)', () => {
		const solves = [
			makeSolve({ user_id: 'alice', solve_time_seconds: 30, print_date: '2026-04-01' }),
		];
		const stats = computeLeagueStats(solves, [members[0]]);
		const alice = stats.members.find((m) => m.userId === 'alice')!;
		// Wins require 2+ solvers on a day
		expect(alice.wins).toBe(0);
		expect(stats.headlines.ties).toBe(0);
	});
});
