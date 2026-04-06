import { STORAGE_KEYS } from '@shared/constants';
import type { Solve, LeagueMemberInfo } from '@shared/types';

/**
 * LeagueSolveCache — local cache of league members' solves for fast popup UX.
 *
 * Keyed by "{leagueId}_{game}". Each entry stores an array of solves, member
 * info, and the date range that has been fetched. The popup reads from cache
 * first (instant), then the background refreshes from DB and notifies the
 * popup via chrome.storage.onChanged if anything changed.
 *
 * Solves are immutable, so cached data is safe to trust for dates already
 * fetched. Only the current day needs refreshing (new solves may arrive).
 */

export interface LeagueSolveCacheEntry {
	solves: Solve[];
	members: LeagueMemberInfo[];
	fetchedRange: { from: string; to: string };
	updatedAt: number;
}

type CacheMap = Record<string, LeagueSolveCacheEntry>;

function cacheKey(leagueId: string, game: string): string {
	return `${leagueId}_${game}`;
}

// --- Storage helpers ---

async function loadCache(): Promise<CacheMap> {
	const result = await chrome.storage.local.get(STORAGE_KEYS.LEAGUE_SOLVE_CACHE);
	return (result[STORAGE_KEYS.LEAGUE_SOLVE_CACHE] as CacheMap | undefined) ?? {};
}

async function saveCache(cache: CacheMap): Promise<void> {
	await chrome.storage.local.set({ [STORAGE_KEYS.LEAGUE_SOLVE_CACHE]: cache });
}

// --- Public API ---

/** Get cached entry for a league+game, or null if not cached. */
export async function get(
	leagueId: string,
	game: string,
): Promise<LeagueSolveCacheEntry | null> {
	const cache = await loadCache();
	return cache[cacheKey(leagueId, game)] ?? null;
}

/** Store/update a cache entry for a league+game. */
export async function set(
	leagueId: string,
	game: string,
	entry: LeagueSolveCacheEntry,
): Promise<void> {
	const cache = await loadCache();
	cache[cacheKey(leagueId, game)] = entry;
	await saveCache(cache);
}

/** Merge new solves into an existing cache entry, extending the fetched range.
 *  Deduplicates by solve id. Updates members list. */
export async function merge(
	leagueId: string,
	game: string,
	newSolves: Solve[],
	members: LeagueMemberInfo[],
	range: { from: string; to: string },
): Promise<LeagueSolveCacheEntry> {
	const cache = await loadCache();
	const key = cacheKey(leagueId, game);
	const existing = cache[key];

	if (!existing) {
		const entry: LeagueSolveCacheEntry = {
			solves: newSolves,
			members,
			fetchedRange: range,
			updatedAt: Date.now(),
		};
		cache[key] = entry;
		await saveCache(cache);
		return entry;
	}

	// Merge solves: build a map by id to dedup, then combine
	const solveMap = new Map<string, Solve>();
	for (const s of existing.solves) solveMap.set(s.id, s);
	for (const s of newSolves) solveMap.set(s.id, s);

	const entry: LeagueSolveCacheEntry = {
		solves: Array.from(solveMap.values()),
		members,
		fetchedRange: {
			from: range.from < existing.fetchedRange.from ? range.from : existing.fetchedRange.from,
			to: range.to > existing.fetchedRange.to ? range.to : existing.fetchedRange.to,
		},
		updatedAt: Date.now(),
	};
	cache[key] = entry;
	await saveCache(cache);
	return entry;
}

/** Get solves from cache filtered by a single date. Returns null if date is outside fetched range. */
export function filterByDate(
	entry: LeagueSolveCacheEntry,
	date: string,
): Solve[] | null {
	if (date < entry.fetchedRange.from || date > entry.fetchedRange.to) {
		return null; // date not in cached range
	}
	return entry.solves.filter((s) => s.print_date === date);
}

/** Get solves from cache filtered by a date range. Returns null if range extends beyond fetched range. */
export function filterByRange(
	entry: LeagueSolveCacheEntry,
	from: string,
	to: string,
): Solve[] | null {
	if (from < entry.fetchedRange.from || to > entry.fetchedRange.to) {
		return null; // requested range not fully cached
	}
	return entry.solves.filter((s) => s.print_date >= from && s.print_date <= to);
}

/** Remove a specific league's cache entries (e.g. when user leaves a league). */
export async function evictLeague(leagueId: string): Promise<void> {
	const cache = await loadCache();
	let changed = false;
	for (const key of Object.keys(cache)) {
		if (key.startsWith(leagueId + '_')) {
			delete cache[key];
			changed = true;
		}
	}
	if (changed) await saveCache(cache);
}

/** Evict cache entries with solves older than 30 days. Called on each sync. */
export async function evictStale(): Promise<void> {
	const cache = await loadCache();
	const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
	let changed = false;
	for (const [key, entry] of Object.entries(cache)) {
		if (entry.updatedAt < cutoff) {
			delete cache[key];
			changed = true;
		}
	}
	if (changed) await saveCache(cache);
}

/** Clear the entire league cache (used on sign-out). */
export async function clear(): Promise<void> {
	await chrome.storage.local.remove(STORAGE_KEYS.LEAGUE_SOLVE_CACHE);
}
