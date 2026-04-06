import { describe, it, expect, beforeEach } from 'vitest';
import * as LeagueSolveCache from '../league-cache';
import type { Solve, LeagueMemberInfo } from '@shared/types';

function makeSolve(overrides: Partial<Solve> = {}): Solve {
	return {
		id: 'solve-1',
		user_id: 'user-1',
		puzzle_id: '22149',
		game: 'nyt-mini',
		print_date: '2024-08-02',
		solve_time_seconds: 45,
		aids_used: [],
		metrics: {},
		solved_same_day: true,
		source: 'auto',
		solved_at: '2024-08-02T12:00:00Z',
		created_at: '2024-08-02T12:00:00Z',
		...overrides,
	};
}

const members: LeagueMemberInfo[] = [
	{ user_id: 'user-1', nickname: 'Alice' },
	{ user_id: 'user-2', nickname: 'Bob' },
];

describe('LeagueSolveCache', () => {
	beforeEach(async () => {
		await LeagueSolveCache.clear();
	});

	it('get returns null for uncached league', async () => {
		const entry = await LeagueSolveCache.get('league-1', 'nyt-mini');
		expect(entry).toBeNull();
	});

	it('set and get round-trips', async () => {
		const solves = [makeSolve()];
		await LeagueSolveCache.set('league-1', 'nyt-mini', {
			solves,
			members,
			fetchedRange: { from: '2024-08-02', to: '2024-08-02' },
			updatedAt: Date.now(),
		});

		const entry = await LeagueSolveCache.get('league-1', 'nyt-mini');
		expect(entry).not.toBeNull();
		expect(entry!.solves).toHaveLength(1);
		expect(entry!.members).toHaveLength(2);
	});

	it('merge creates new entry when none exists', async () => {
		const solves = [makeSolve()];
		const entry = await LeagueSolveCache.merge(
			'league-1', 'nyt-mini', solves, members,
			{ from: '2024-08-02', to: '2024-08-02' },
		);

		expect(entry.solves).toHaveLength(1);
		expect(entry.fetchedRange).toEqual({ from: '2024-08-02', to: '2024-08-02' });
	});

	it('merge deduplicates by solve id', async () => {
		await LeagueSolveCache.merge(
			'league-1', 'nyt-mini',
			[makeSolve({ id: 's1' })], members,
			{ from: '2024-08-02', to: '2024-08-02' },
		);

		const entry = await LeagueSolveCache.merge(
			'league-1', 'nyt-mini',
			[makeSolve({ id: 's1' }), makeSolve({ id: 's2', puzzle_id: '22150' })], members,
			{ from: '2024-08-02', to: '2024-08-02' },
		);

		expect(entry.solves).toHaveLength(2);
	});

	it('merge extends fetchedRange', async () => {
		await LeagueSolveCache.merge(
			'league-1', 'nyt-mini',
			[makeSolve({ id: 's1' })], members,
			{ from: '2024-08-02', to: '2024-08-02' },
		);

		const entry = await LeagueSolveCache.merge(
			'league-1', 'nyt-mini',
			[makeSolve({ id: 's2', print_date: '2024-08-03' })], members,
			{ from: '2024-08-03', to: '2024-08-03' },
		);

		expect(entry.fetchedRange).toEqual({ from: '2024-08-02', to: '2024-08-03' });
	});

	it('filterByDate returns solves for the date', () => {
		const entry: LeagueSolveCache.LeagueSolveCacheEntry = {
			solves: [
				makeSolve({ id: 's1', print_date: '2024-08-01' }),
				makeSolve({ id: 's2', print_date: '2024-08-02' }),
				makeSolve({ id: 's3', print_date: '2024-08-02' }),
			],
			members,
			fetchedRange: { from: '2024-08-01', to: '2024-08-02' },
			updatedAt: Date.now(),
		};

		const result = LeagueSolveCache.filterByDate(entry, '2024-08-02');
		expect(result).toHaveLength(2);
	});

	it('filterByDate returns null for out-of-range date', () => {
		const entry: LeagueSolveCache.LeagueSolveCacheEntry = {
			solves: [],
			members,
			fetchedRange: { from: '2024-08-01', to: '2024-08-02' },
			updatedAt: Date.now(),
		};

		expect(LeagueSolveCache.filterByDate(entry, '2024-08-03')).toBeNull();
	});

	it('filterByRange returns solves within range', () => {
		const entry: LeagueSolveCache.LeagueSolveCacheEntry = {
			solves: [
				makeSolve({ id: 's1', print_date: '2024-08-01' }),
				makeSolve({ id: 's2', print_date: '2024-08-02' }),
				makeSolve({ id: 's3', print_date: '2024-08-03' }),
			],
			members,
			fetchedRange: { from: '2024-08-01', to: '2024-08-03' },
			updatedAt: Date.now(),
		};

		const result = LeagueSolveCache.filterByRange(entry, '2024-08-01', '2024-08-02');
		expect(result).toHaveLength(2);
	});

	it('evictLeague removes all entries for a league', async () => {
		await LeagueSolveCache.set('league-1', 'nyt-mini', {
			solves: [], members, fetchedRange: { from: '2024-08-02', to: '2024-08-02' }, updatedAt: Date.now(),
		});
		await LeagueSolveCache.set('league-1', 'other-game', {
			solves: [], members, fetchedRange: { from: '2024-08-02', to: '2024-08-02' }, updatedAt: Date.now(),
		});
		await LeagueSolveCache.set('league-2', 'nyt-mini', {
			solves: [], members, fetchedRange: { from: '2024-08-02', to: '2024-08-02' }, updatedAt: Date.now(),
		});

		await LeagueSolveCache.evictLeague('league-1');

		expect(await LeagueSolveCache.get('league-1', 'nyt-mini')).toBeNull();
		expect(await LeagueSolveCache.get('league-1', 'other-game')).toBeNull();
		expect(await LeagueSolveCache.get('league-2', 'nyt-mini')).not.toBeNull();
	});

	it('clear removes everything', async () => {
		await LeagueSolveCache.set('league-1', 'nyt-mini', {
			solves: [], members, fetchedRange: { from: '2024-08-02', to: '2024-08-02' }, updatedAt: Date.now(),
		});

		await LeagueSolveCache.clear();

		expect(await LeagueSolveCache.get('league-1', 'nyt-mini')).toBeNull();
	});
});
