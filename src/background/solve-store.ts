import { STORAGE_KEYS } from '@shared/constants';
import type { Solve, SolveData } from '@shared/types';
import { getBufferedSolves } from './buffer';

/**
 * SolveStore — local cache of all personal solves in chrome.storage.local.
 *
 * Solves are immutable (a solve for game+puzzleId never changes once written),
 * so this cache is safe to trust. The popup reads from here for instant UX;
 * the background syncs from DB on sign-in and appends on new solves.
 *
 * Internal format: map of "{game}_{puzzleId}" → Solve record.
 */

type SolveMap = Record<string, Solve>;

function solveKey(game: string, puzzleId: string): string {
	return `${game}_${puzzleId}`;
}

/** Convert a SolveData (from extractor/buffer) to a Solve-like record for local storage.
 *  These "local" records lack a real DB id/created_at — they get overwritten
 *  when the DB record arrives via sync. */
function solveDataToLocalSolve(data: SolveData, userId: string): Solve {
	return {
		id: '', // placeholder — no DB id yet
		user_id: userId,
		puzzle_id: data.puzzleId,
		game: data.game,
		print_date: data.printDate,
		solve_time_seconds: data.solveTimeSeconds,
		aids_used: data.aidsUsed,
		metrics: data.metrics ?? {},
		solved_same_day: false, // placeholder — computed properly during DB write
		source: data.source,
		solved_at: data.solvedAt,
		created_at: data.solvedAt,
	};
}

// --- Storage helpers ---

async function loadMap(): Promise<SolveMap> {
	const result = await chrome.storage.local.get(STORAGE_KEYS.SOLVE_STORE);
	return (result[STORAGE_KEYS.SOLVE_STORE] as SolveMap | undefined) ?? {};
}

async function saveMap(map: SolveMap): Promise<void> {
	await chrome.storage.local.set({ [STORAGE_KEYS.SOLVE_STORE]: map });
}

// --- Public API ---

/** Get all solves, optionally filtered by game. */
export async function getAll(game?: string): Promise<Solve[]> {
	const map = await loadMap();
	const solves = Object.values(map);
	if (game) return solves.filter((s) => s.game === game);
	return solves;
}

/** Get a single solve for a specific game + date. */
export async function getByDate(game: string, printDate: string): Promise<Solve | null> {
	const map = await loadMap();
	for (const solve of Object.values(map)) {
		if (solve.game === game && solve.print_date === printDate) {
			return solve;
		}
	}
	return null;
}

/** Get the fastest solve time for a game. */
export async function getBest(game: string): Promise<Solve | null> {
	const map = await loadMap();
	let best: Solve | null = null;
	for (const solve of Object.values(map)) {
		if (solve.game === game) {
			if (!best || solve.solve_time_seconds < best.solve_time_seconds) {
				best = solve;
			}
		}
	}
	return best;
}

/** Add or overwrite a single solve. */
export async function put(solve: Solve): Promise<void> {
	const map = await loadMap();
	map[solveKey(solve.game, solve.puzzle_id)] = solve;
	await saveMap(map);
}

/** Bulk add solves. Existing entries are overwritten (DB records take precedence). */
export async function putMany(solves: Solve[]): Promise<void> {
	const map = await loadMap();
	for (const solve of solves) {
		map[solveKey(solve.game, solve.puzzle_id)] = solve;
	}
	await saveMap(map);
}

/** Optimistically append a SolveData (from extractor) to the local store.
 *  Will be overwritten by the canonical DB record on next sync. */
export async function putFromSolveData(data: SolveData, userId: string): Promise<void> {
	const map = await loadMap();
	const key = solveKey(data.game, data.puzzleId);
	// Don't overwrite a real DB record with a local placeholder
	if (map[key]?.id) return;
	map[key] = solveDataToLocalSolve(data, userId);
	await saveMap(map);
	console.log('[PSL] SolveStore: optimistic append for', data.game, data.puzzleId);
}

/** Wipe the entire store (used on sign-out). */
export async function clear(): Promise<void> {
	console.log('[PSL] SolveStore: cleared');
	await chrome.storage.local.remove([
		STORAGE_KEYS.SOLVE_STORE,
		STORAGE_KEYS.SOLVE_STORE_SYNCED_AT,
	]);
}

/** Merge DB solves with any buffered (unsynced) solves into the store.
 *  DB records always win over local/buffer records (they have canonical id). */
export async function syncFromDb(dbSolves: Solve[], userId: string): Promise<void> {
	const map: SolveMap = {};

	// First, add buffered solves as local placeholders
	const buffered = await getBufferedSolves();
	for (const data of buffered) {
		const key = solveKey(data.game, data.puzzleId);
		map[key] = solveDataToLocalSolve(data, userId);
	}

	// Then layer DB solves on top (they win, since they have real id/created_at)
	for (const solve of dbSolves) {
		map[solveKey(solve.game, solve.puzzle_id)] = solve;
	}

	await saveMap(map);
	await chrome.storage.local.set({
		[STORAGE_KEYS.SOLVE_STORE_SYNCED_AT]: Date.now(),
	});
	console.log(`[PSL] SolveStore: synced ${dbSolves.length} DB solves + ${buffered.length} buffered → ${Object.keys(map).length} total`);
}

/** Check if the store is stale (>5 minutes since last sync). */
export async function isStale(): Promise<boolean> {
	const result = await chrome.storage.local.get(STORAGE_KEYS.SOLVE_STORE_SYNCED_AT);
	const syncedAt = result[STORAGE_KEYS.SOLVE_STORE_SYNCED_AT] as number | undefined;
	if (!syncedAt) return true;
	return Date.now() - syncedAt > 5 * 60 * 1000;
}

/** Get the lastSyncedAt timestamp (or null if never synced). */
export async function getLastSyncedAt(): Promise<number | null> {
	const result = await chrome.storage.local.get(STORAGE_KEYS.SOLVE_STORE_SYNCED_AT);
	return (result[STORAGE_KEYS.SOLVE_STORE_SYNCED_AT] as number | undefined) ?? null;
}
