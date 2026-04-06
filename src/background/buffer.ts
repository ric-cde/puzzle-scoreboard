import { STORAGE_KEYS } from '@shared/constants';
import type { SolveData } from '@shared/types';
import { computeSolvedSameDay } from '@shared/solve-utils';
import { getSupabaseClient } from './supabase';
import { getCurrentUserId } from './auth';

export async function bufferSolve(data: SolveData): Promise<void> {
	const result = await chrome.storage.local.get(STORAGE_KEYS.SOLVE_BUFFER);
	const buffer = (result[STORAGE_KEYS.SOLVE_BUFFER] as SolveData[] | undefined) ?? [];
	buffer.push(data);
	await chrome.storage.local.set({ [STORAGE_KEYS.SOLVE_BUFFER]: buffer });
	console.log('[PSL] Solve buffered:', data.puzzleId);
	await updateBadge(buffer.length);
}

export async function getBufferedSolves(): Promise<SolveData[]> {
	const result = await chrome.storage.local.get(STORAGE_KEYS.SOLVE_BUFFER);
	return (result[STORAGE_KEYS.SOLVE_BUFFER] as SolveData[] | undefined) ?? [];
}

export async function flushSolveBuffer(): Promise<void> {
	const userId = await getCurrentUserId();
	if (!userId) return;

	const buffer = await getBufferedSolves();
	if (buffer.length === 0) return;

	const supabase = getSupabaseClient();
	const remaining: SolveData[] = [];

	for (const solve of buffer) {
		const { error } = await supabase.from('solves').upsert(
			{
				user_id: userId,
				puzzle_id: solve.puzzleId,
				game: solve.game,
				print_date: solve.printDate,
				solve_time_seconds: solve.solveTimeSeconds,
				aids_used: solve.aidsUsed,
				metrics: solve.metrics ?? {},
				solved_same_day: computeSolvedSameDay(solve.printDate, solve.solvedAt),
				source: solve.source,
				solved_at: solve.solvedAt,
			},
			{ onConflict: 'user_id,game,puzzle_id', ignoreDuplicates: true },
		);

		if (error) {
			// Keep network failures for retry; dedup conflicts are fine
			if (!error.message.includes('duplicate')) {
				console.warn('[PSL] Failed to flush solve:', error.message);
				remaining.push(solve);
			}
		}
	}

	await chrome.storage.local.set({ [STORAGE_KEYS.SOLVE_BUFFER]: remaining });
	console.log(`[PSL] Buffer flushed: ${buffer.length - remaining.length} inserted, ${remaining.length} remaining`);
	await updateBadge(remaining.length);
}

/** Update the extension action badge to reflect the number of unsynced buffered solves. */
export async function updateBadge(count?: number): Promise<void> {
	const n = count ?? (await getBufferedSolves()).length;
	chrome.action.setBadgeText({ text: n > 0 ? String(n) : '' });
	if (n > 0) {
		chrome.action.setBadgeBackgroundColor({ color: '#4a6cf7' });
	}
}
