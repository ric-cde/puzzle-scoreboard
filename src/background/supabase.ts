import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { chromeStorageAdapter } from './storage-adapter';

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
	if (!client) {
		const url = import.meta.env.VITE_SUPABASE_URL;
		const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

		if (!url || !anonKey) {
			throw new Error('Missing Supabase environment variables');
		}

		client = createClient(url, anonKey, {
			auth: {
				storage: chromeStorageAdapter,
				autoRefreshToken: true,
				persistSession: true,
				detectSessionInUrl: false,
			},
		});
	}
	return client;
}
