import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockFrom = vi.fn();
const mockRpc = vi.fn();

vi.mock('../supabase', () => ({
	getSupabaseClient: vi.fn(() => ({
		from: mockFrom,
		rpc: mockRpc,
		auth: {
			getSession: vi.fn().mockResolvedValue({
				data: { session: { user: { id: 'user-1' } } },
			}),
		},
	})),
}));

vi.mock('../auth', () => ({
	signInWithGoogle: vi.fn().mockResolvedValue({ ok: true, user: { id: 'user-1', email: 'a@b.com', display_name: 'A' } }),
	signOut: vi.fn().mockResolvedValue({ ok: true }),
	getAuthStatus: vi.fn().mockResolvedValue({ signedIn: true, user: { id: 'user-1', email: 'a@b.com', display_name: 'A' } }),
	getCurrentUserId: vi.fn().mockResolvedValue('user-1'),
}));

vi.mock('../buffer', () => ({
	bufferSolve: vi.fn().mockResolvedValue(undefined),
	getBufferedSolves: vi.fn().mockResolvedValue([]),
}));

vi.mock('../solve-store', () => ({
	putFromSolveData: vi.fn().mockResolvedValue(undefined),
	getByDate: vi.fn().mockResolvedValue(null),
	getBest: vi.fn().mockResolvedValue(null),
	getAll: vi.fn().mockResolvedValue([]),
	isStale: vi.fn().mockResolvedValue(false),
}));

vi.mock('../league-cache', () => ({
	get: vi.fn().mockResolvedValue(null),
	merge: vi.fn().mockResolvedValue(undefined),
	evictLeague: vi.fn().mockResolvedValue(undefined),
	clear: vi.fn().mockResolvedValue(undefined),
}));

import { handleMessage } from '../messages';

const sender = {} as chrome.runtime.MessageSender;

describe('handleMessage', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('handles solve-detected with valid data', async () => {
		const mockUpsert = vi.fn().mockResolvedValue({ error: null });
		mockFrom.mockReturnValue({ upsert: mockUpsert });

		const result = await handleMessage({
			type: 'solve-detected',
			data: {
				puzzleId: '22149',
				game: 'nyt-mini',
				printDate: '2024-08-02',
				solveTimeSeconds: 45,
				aidsUsed: [],
				metrics: {},
				solvedAt: '2024-08-02T12:00:00Z',
				source: 'auto',
			},
		}, sender);

		expect(result.ok).toBe(true);
		expect(mockFrom).toHaveBeenCalledWith('solves');
	});

	it('rejects solve-detected with invalid data', async () => {
		const result = await handleMessage({
			type: 'solve-detected',
			data: {
				puzzleId: '',
				game: 'nyt-mini',
				printDate: '2024-08-02',
				solveTimeSeconds: 45,
				aidsUsed: [],
				metrics: {},
				solvedAt: '2024-08-02T12:00:00Z',
				source: 'auto',
			},
		}, sender);

		expect(result.ok).toBe(false);
	});

	it('handles get-auth-status', async () => {
		const result = await handleMessage({ type: 'get-auth-status' }, sender);
		expect(result.ok).toBe(true);
	});

	it('handles sign-in', async () => {
		const result = await handleMessage({ type: 'sign-in' }, sender);
		expect(result.ok).toBe(true);
	});

	it('handles sign-out', async () => {
		const result = await handleMessage({ type: 'sign-out' }, sender);
		expect(result.ok).toBe(true);
	});

	it('handles get-leagues', async () => {
		const mockSelect = vi.fn().mockReturnValue({
			eq: vi.fn().mockResolvedValue({
				data: [{ league_id: 'league-1' }],
				error: null,
			}),
		});
		const mockSelect2 = vi.fn().mockReturnValue({
			in: vi.fn().mockResolvedValue({
				data: [{ id: 'league-1', name: 'Test', owner_id: 'user-1', invite_code: 'ABC', max_members: 30 }],
				error: null,
			}),
		});

		let callCount = 0;
		mockFrom.mockImplementation(() => {
			callCount++;
			return {
				select: callCount === 1 ? mockSelect : mockSelect2,
			};
		});

		const result = await handleMessage({ type: 'get-leagues' }, sender);
		expect(result.ok).toBe(true);
	});

	it('handles create-league', async () => {
		// Pre-check: owned league count
		mockFrom.mockReturnValue({
			select: vi.fn().mockReturnValue({
				eq: vi.fn().mockResolvedValue({ count: 0, error: null }),
			}),
		});

		mockRpc.mockResolvedValue({
			data: { id: 'league-1', name: 'Test', owner_id: 'user-1', invite_code: 'ABCD1234', max_members: 30 },
			error: null,
		});

		const result = await handleMessage({ type: 'create-league', name: 'Test' }, sender);
		expect(result.ok).toBe(true);
		expect(mockRpc).toHaveBeenCalledWith('create_league', { p_name: 'Test', p_game: 'nyt-mini' });
	});

	it('rejects create-league with empty name', async () => {
		const result = await handleMessage({ type: 'create-league', name: '' }, sender);
		expect(result.ok).toBe(false);
	});

	it('handles join-league', async () => {
		mockRpc.mockResolvedValue({ data: 'league-1', error: null });

		const mockInsert = vi.fn().mockResolvedValue({ error: null });
		const mockLeagueSelect = vi.fn().mockReturnValue({
			eq: vi.fn().mockReturnValue({
				single: vi.fn().mockResolvedValue({
					data: { id: 'league-1', name: 'Test' },
					error: null,
				}),
			}),
		});

		let callCount = 0;
		mockFrom.mockImplementation(() => {
			callCount++;
			// 1st call: joined-league count pre-check
			if (callCount === 1) return {
				select: vi.fn().mockReturnValue({
					eq: vi.fn().mockResolvedValue({ count: 0, error: null }),
				}),
			};
			// 2nd call: insert member
			if (callCount === 2) return { insert: mockInsert };
			// 3rd call: fetch league
			return { select: mockLeagueSelect };
		});

		const result = await handleMessage({ type: 'join-league', inviteCode: 'ABCD1234' }, sender);
		expect(result.ok).toBe(true);
	});

	it('handles leave-league (non-owner)', async () => {
		const mockSelect = vi.fn().mockReturnValue({
			eq: vi.fn().mockReturnValue({
				single: vi.fn().mockResolvedValue({
					data: { owner_id: 'other-user' },
					error: null,
				}),
			}),
		});
		const mockDelete = vi.fn().mockReturnValue({
			eq: vi.fn().mockReturnValue({
				eq: vi.fn().mockResolvedValue({ error: null }),
			}),
		});

		let callCount = 0;
		mockFrom.mockImplementation(() => {
			callCount++;
			if (callCount === 1) return { select: mockSelect };
			return { delete: mockDelete };
		});

		const result = await handleMessage({ type: 'leave-league', leagueId: 'league-1' }, sender);
		expect(result.ok).toBe(true);
	});

	it('blocks owner from leaving', async () => {
		const mockSelect = vi.fn().mockReturnValue({
			eq: vi.fn().mockReturnValue({
				single: vi.fn().mockResolvedValue({
					data: { owner_id: 'user-1' },
					error: null,
				}),
			}),
		});

		mockFrom.mockReturnValue({ select: mockSelect });

		const result = await handleMessage({ type: 'leave-league', leagueId: 'league-1' }, sender);
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.error).toContain('Transfer ownership');
		}
	});

	it('handles delete-league (owner)', async () => {
		const mockSelect = vi.fn().mockReturnValue({
			eq: vi.fn().mockReturnValue({
				single: vi.fn().mockResolvedValue({
					data: { owner_id: 'user-1' },
					error: null,
				}),
			}),
		});
		const mockDelete = vi.fn().mockReturnValue({
			eq: vi.fn().mockResolvedValue({ error: null }),
		});

		let callCount = 0;
		mockFrom.mockImplementation(() => {
			callCount++;
			if (callCount === 1) return { select: mockSelect };
			return { delete: mockDelete };
		});

		const result = await handleMessage({ type: 'delete-league', leagueId: 'league-1' }, sender);
		expect(result.ok).toBe(true);
	});

	it('handles transfer-ownership', async () => {
		const mockSelect = vi.fn().mockReturnValue({
			eq: vi.fn().mockReturnValue({
				single: vi.fn().mockResolvedValue({
					data: { owner_id: 'user-1' },
					error: null,
				}),
			}),
		});
		const mockMemberSelect = vi.fn().mockReturnValue({
			eq: vi.fn().mockReturnValue({
				eq: vi.fn().mockReturnValue({
					single: vi.fn().mockResolvedValue({
						data: { user_id: 'user-2' },
						error: null,
					}),
				}),
			}),
		});
		const mockUpdate = vi.fn().mockReturnValue({
			eq: vi.fn().mockResolvedValue({ error: null }),
		});

		let callCount = 0;
		mockFrom.mockImplementation(() => {
			callCount++;
			if (callCount === 1) return { select: mockSelect };
			if (callCount === 2) return { select: mockMemberSelect };
			return { update: mockUpdate };
		});

		const result = await handleMessage({
			type: 'transfer-ownership',
			leagueId: 'league-1',
			newOwnerId: 'user-2',
		}, sender);

		expect(result.ok).toBe(true);
	});
});
