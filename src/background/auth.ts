import { getSupabaseClient } from './supabase';
import { flushSolveBuffer } from './buffer';
import * as SolveStore from './solve-store';
import * as LeagueSolveCache from './league-cache';

async function sha256(message: string): Promise<string> {
	const encoder = new TextEncoder();
	const data = encoder.encode(message);
	const hash = await crypto.subtle.digest('SHA-256', data);
	return Array.from(new Uint8Array(hash))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

function generateNonce(): string {
	const array = new Uint8Array(32);
	crypto.getRandomValues(array);
	return Array.from(array)
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

export async function signInWithGoogle(): Promise<{ ok: true; user: { id: string; email: string; display_name: string } } | { ok: false; error: string }> {
	try {
		const nonce = generateNonce();
		const hashedNonce = await sha256(nonce);

		const clientId = chrome.runtime.getManifest().oauth2?.client_id;
		if (!clientId) {
			return { ok: false, error: 'OAuth client ID not configured' };
		}

		const redirectUrl = chrome.identity.getRedirectURL();
		const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
		authUrl.searchParams.set('client_id', clientId);
		authUrl.searchParams.set('redirect_uri', redirectUrl);
		authUrl.searchParams.set('response_type', 'id_token');
		authUrl.searchParams.set('scope', 'openid email profile');
		authUrl.searchParams.set('nonce', hashedNonce);

		const responseUrl = await chrome.identity.launchWebAuthFlow({
			url: authUrl.toString(),
			interactive: true,
		});

		if (!responseUrl) {
			return { ok: false, error: 'Auth flow cancelled' };
		}

		// Extract id_token from the redirect URL fragment
		const hashParams = new URLSearchParams(responseUrl.split('#')[1]);
		const idToken = hashParams.get('id_token');

		if (!idToken) {
			return { ok: false, error: 'No id_token in response' };
		}

		const supabase = getSupabaseClient();
		const { data, error } = await supabase.auth.signInWithIdToken({
			provider: 'google',
			token: idToken,
			nonce,  // Raw nonce to Supabase (it hashes internally to verify)
		});

		if (error) {
			return { ok: false, error: error.message };
		}

		// Flush any buffered solves now that we're signed in
		await flushSolveBuffer();

		// Full-pull sync: populate SolveStore with all user's solves from DB,
		// merged with any remaining buffered solves (10-A2)
		console.log('[PSL] Sign-in: starting full-pull SolveStore sync');
		try {
			const { data: dbSolves } = await supabase
				.from('solves')
				.select('*')
				.eq('user_id', data.user.id);
			await SolveStore.syncFromDb(dbSolves ?? [], data.user.id);
		} catch (e) {
			console.warn('[PSL] SolveStore sync failed on sign-in:', e);
		}

		return {
			ok: true,
			user: {
				id: data.user.id,
				email: data.user.email ?? '',
				display_name: data.user.user_metadata?.full_name ?? data.user.email ?? '',
			},
		};
	} catch (err) {
		return { ok: false, error: err instanceof Error ? err.message : 'Sign-in failed' };
	}
}

export async function signOut(): Promise<{ ok: boolean; error?: string }> {
	const supabase = getSupabaseClient();
	const { error } = await supabase.auth.signOut();
	if (error) return { ok: false, error: error.message };
	// Clear local caches on sign-out (10-A2)
	await SolveStore.clear();
	await LeagueSolveCache.clear();
	return { ok: true };
}

export async function getAuthStatus(): Promise<{ signedIn: boolean; user?: { id: string; email: string; display_name: string } }> {
	const supabase = getSupabaseClient();
	const { data: { session } } = await supabase.auth.getSession();

	if (!session?.user) {
		return { signedIn: false };
	}

	// Refresh expired tokens (see getCurrentUserId for rationale)
	const expiresAt = (session.expires_at ?? 0) * 1000;
	if (Date.now() >= expiresAt - 60_000) {
		const { data, error } = await supabase.auth.refreshSession();
		if (error || !data.session) return { signedIn: false };
		const user = data.session.user;
		return {
			signedIn: true,
			user: {
				id: user.id,
				email: user.email ?? '',
				display_name: user.user_metadata?.full_name ?? user.email ?? '',
			},
		};
	}

	return {
		signedIn: true,
		user: {
			id: session.user.id,
			email: session.user.email ?? '',
			display_name: session.user.user_metadata?.full_name ?? session.user.email ?? '',
		},
	};
}

export async function getCurrentUserId(): Promise<string | null> {
	const supabase = getSupabaseClient();
	const { data: { session } } = await supabase.auth.getSession();
	if (!session) return null;

	// MV3 service workers lose the auto-refresh timer when they go idle.
	// getSession() returns the cached session even if the JWT is expired,
	// so we must refresh proactively before making authenticated API calls.
	const expiresAt = (session.expires_at ?? 0) * 1000;
	if (Date.now() >= expiresAt - 60_000) {
		const { data, error } = await supabase.auth.refreshSession();
		if (error || !data.session) return null;
		return data.session.user.id;
	}

	return session.user.id;
}
