import { describe, it, expect, vi, beforeEach } from 'vitest';
import { bufferSolve, getBufferedSolves, flushSolveBuffer } from '../buffer';
import type { SolveData } from '@shared/types';

// Mock supabase and auth modules
vi.mock('../supabase', () => ({
	getSupabaseClient: vi.fn(() => mockSupabase),
}));

vi.mock('../auth', () => ({
	getCurrentUserId: vi.fn(() => Promise.resolve('user-123')),
}));

const mockSupabase = {
	from: vi.fn(),
};

function makeSolve(overrides: Partial<SolveData> = {}): SolveData {
	return {
		puzzleId: '22149',
		game: 'nyt-mini',
		printDate: '2024-08-02',
		solveTimeSeconds: 45,
		aidsUsed: [],
		metrics: {},
		solvedAt: '2024-08-02T12:00:00Z',
		source: 'auto',
		...overrides,
	};
}

describe('buffer', () => {
	it('stores a solve in the buffer', async () => {
		const solve = makeSolve();
		await bufferSolve(solve);

		const buffered = await getBufferedSolves();
		expect(buffered).toHaveLength(1);
		expect(buffered[0].puzzleId).toBe('22149');
	});

	it('appends multiple solves', async () => {
		await bufferSolve(makeSolve({ puzzleId: '1' }));
		await bufferSolve(makeSolve({ puzzleId: '2' }));

		const buffered = await getBufferedSolves();
		expect(buffered).toHaveLength(2);
	});

	it('flushes successful solves', async () => {
		await bufferSolve(makeSolve());

		const mockUpsert = vi.fn().mockResolvedValue({ error: null });
		mockSupabase.from.mockReturnValue({ upsert: mockUpsert });

		await flushSolveBuffer();

		const remaining = await getBufferedSolves();
		expect(remaining).toHaveLength(0);
	});

	it('retains solves on failure', async () => {
		await bufferSolve(makeSolve());

		const mockUpsert = vi.fn().mockResolvedValue({
			error: { message: 'Network error' },
		});
		mockSupabase.from.mockReturnValue({ upsert: mockUpsert });

		await flushSolveBuffer();

		const remaining = await getBufferedSolves();
		expect(remaining).toHaveLength(1);
	});
});
