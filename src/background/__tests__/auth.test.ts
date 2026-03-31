import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock supabase before importing auth
const mockSignInWithIdToken = vi.fn();
const mockSignOut = vi.fn();
const mockGetSession = vi.fn();

vi.mock('../supabase', () => ({
	getSupabaseClient: vi.fn(() => ({
		auth: {
			signInWithIdToken: mockSignInWithIdToken,
			signOut: mockSignOut,
			getSession: mockGetSession,
		},
	})),
}));

vi.mock('../buffer', () => ({
	flushSolveBuffer: vi.fn().mockResolvedValue(undefined),
}));

import { signInWithGoogle, signOut, getAuthStatus, getCurrentUserId } from '../auth';

describe('auth', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	describe('signInWithGoogle', () => {
		it('exchanges id_token with Supabase using raw nonce', async () => {
			// Mock chrome.runtime.getManifest
			(chrome.runtime as unknown as Record<string, unknown>).getManifest = vi.fn(() => ({
				oauth2: { client_id: 'test-client-id' },
			}));

			// Mock chrome.identity
			(chrome.identity as unknown as Record<string, unknown>).getRedirectURL = vi.fn(
				() => 'https://redirect.test',
			);
			(chrome.identity.launchWebAuthFlow as ReturnType<typeof vi.fn>).mockResolvedValue(
				'https://redirect.test#id_token=mock-id-token&token_type=Bearer',
			);

			mockSignInWithIdToken.mockResolvedValue({
				data: {
					user: {
						id: 'user-1',
						email: 'test@example.com',
						user_metadata: { full_name: 'Test User' },
					},
				},
				error: null,
			});

			const result = await signInWithGoogle();

			expect(result.ok).toBe(true);
			if (result.ok) {
				expect(result.user.id).toBe('user-1');
				expect(result.user.email).toBe('test@example.com');
			}

			// Verify Supabase was called with raw nonce (not hashed)
			expect(mockSignInWithIdToken).toHaveBeenCalledWith({
				provider: 'google',
				token: 'mock-id-token',
				nonce: expect.any(String),
			});

			// The nonce passed to Supabase should be the raw nonce (64 hex chars)
			const nonce = mockSignInWithIdToken.mock.calls[0][0].nonce;
			expect(nonce).toMatch(/^[0-9a-f]{64}$/);
		});
	});

	describe('getAuthStatus', () => {
		it('returns signedIn: false when no session', async () => {
			mockGetSession.mockResolvedValue({
				data: { session: null },
			});

			const result = await getAuthStatus();
			expect(result.signedIn).toBe(false);
		});

		it('returns user info when session exists', async () => {
			mockGetSession.mockResolvedValue({
				data: {
					session: {
						user: {
							id: 'user-1',
							email: 'test@example.com',
							user_metadata: { full_name: 'Test User' },
						},
					},
				},
			});

			const result = await getAuthStatus();
			expect(result.signedIn).toBe(true);
			expect(result.user?.id).toBe('user-1');
		});
	});

	describe('getCurrentUserId', () => {
		it('returns null when no session', async () => {
			mockGetSession.mockResolvedValue({
				data: { session: null },
			});

			expect(await getCurrentUserId()).toBeNull();
		});

		it('returns user id when session exists', async () => {
			mockGetSession.mockResolvedValue({
				data: {
					session: { user: { id: 'user-1' } },
				},
			});

			expect(await getCurrentUserId()).toBe('user-1');
		});
	});
});
