import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../buffer', () => ({
	getBufferedSolves: vi.fn().mockResolvedValue([]),
}));

import * as SolveStore from '../solve-store';
import type { Solve, SolveData } from '@shared/types';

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

describe('SolveStore', () => {
	beforeEach(async () => {
		await SolveStore.clear();
	});

	it('put and getAll', async () => {
		const solve = makeSolve();
		await SolveStore.put(solve);

		const all = await SolveStore.getAll();
		expect(all).toHaveLength(1);
		expect(all[0].puzzle_id).toBe('22149');
	});

	it('getAll filters by game', async () => {
		await SolveStore.put(makeSolve({ puzzle_id: '1', game: 'nyt-mini' }));
		await SolveStore.put(makeSolve({ puzzle_id: '2', game: 'other-game' }));

		const mini = await SolveStore.getAll('nyt-mini');
		expect(mini).toHaveLength(1);
		expect(mini[0].game).toBe('nyt-mini');

		const all = await SolveStore.getAll();
		expect(all).toHaveLength(2);
	});

	it('getByDate returns matching solve', async () => {
		await SolveStore.put(makeSolve({ print_date: '2024-08-01' }));
		await SolveStore.put(makeSolve({ puzzle_id: '22150', print_date: '2024-08-02' }));

		const solve = await SolveStore.getByDate('nyt-mini', '2024-08-02');
		expect(solve).not.toBeNull();
		expect(solve!.puzzle_id).toBe('22150');
	});

	it('getByDate returns null when not found', async () => {
		const solve = await SolveStore.getByDate('nyt-mini', '2024-08-02');
		expect(solve).toBeNull();
	});

	it('getBest returns fastest solve', async () => {
		await SolveStore.put(makeSolve({ puzzle_id: '1', solve_time_seconds: 60 }));
		await SolveStore.put(makeSolve({ puzzle_id: '2', solve_time_seconds: 30 }));
		await SolveStore.put(makeSolve({ puzzle_id: '3', solve_time_seconds: 90 }));

		const best = await SolveStore.getBest('nyt-mini');
		expect(best).not.toBeNull();
		expect(best!.solve_time_seconds).toBe(30);
	});

	it('getBest returns null for unknown game', async () => {
		const best = await SolveStore.getBest('unknown');
		expect(best).toBeNull();
	});

	it('putMany adds multiple solves', async () => {
		await SolveStore.putMany([
			makeSolve({ puzzle_id: '1' }),
			makeSolve({ puzzle_id: '2' }),
			makeSolve({ puzzle_id: '3' }),
		]);

		const all = await SolveStore.getAll();
		expect(all).toHaveLength(3);
	});

	it('putMany overwrites existing entries', async () => {
		await SolveStore.put(makeSolve({ puzzle_id: '1', solve_time_seconds: 99 }));
		await SolveStore.putMany([
			makeSolve({ puzzle_id: '1', solve_time_seconds: 42 }),
		]);

		const all = await SolveStore.getAll();
		expect(all).toHaveLength(1);
		expect(all[0].solve_time_seconds).toBe(42);
	});

	it('clear removes all data', async () => {
		await SolveStore.put(makeSolve());
		await SolveStore.clear();

		const all = await SolveStore.getAll();
		expect(all).toHaveLength(0);
	});

	it('putFromSolveData does not overwrite a real DB record', async () => {
		// Put a DB record (has real id)
		await SolveStore.put(makeSolve({ id: 'db-id-123', solve_time_seconds: 45 }));

		// Try to overwrite with a local record
		const data: SolveData = {
			puzzleId: '22149',
			game: 'nyt-mini',
			printDate: '2024-08-02',
			solveTimeSeconds: 99,
			aidsUsed: [],
			metrics: {},
			solvedAt: '2024-08-02T12:00:00Z',
			source: 'auto',
		};
		await SolveStore.putFromSolveData(data, 'user-1');

		const all = await SolveStore.getAll();
		expect(all).toHaveLength(1);
		expect(all[0].solve_time_seconds).toBe(45); // DB record preserved
	});

	it('syncFromDb merges DB solves over buffer', async () => {
		const { getBufferedSolves } = await import('../buffer');
		vi.mocked(getBufferedSolves).mockResolvedValueOnce([
			{
				puzzleId: '1',
				game: 'nyt-mini',
				printDate: '2024-08-01',
				solveTimeSeconds: 99,
				aidsUsed: [],
				metrics: {},
				solvedAt: '2024-08-01T12:00:00Z',
				source: 'auto',
			},
		]);

		const dbSolves = [
			makeSolve({ id: 'db-1', puzzle_id: '1', solve_time_seconds: 45 }),
		];

		await SolveStore.syncFromDb(dbSolves, 'user-1');

		const all = await SolveStore.getAll();
		expect(all).toHaveLength(1);
		// DB record wins over buffer
		expect(all[0].id).toBe('db-1');
		expect(all[0].solve_time_seconds).toBe(45);
	});

	it('isStale returns true when never synced', async () => {
		expect(await SolveStore.isStale()).toBe(true);
	});

	it('isStale returns false right after sync', async () => {
		await SolveStore.syncFromDb([], 'user-1');
		expect(await SolveStore.isStale()).toBe(false);
	});
});
