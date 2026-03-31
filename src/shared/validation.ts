import { GAMES, VALIDATION } from './constants';
import type { SolveData } from './types';

const KNOWN_GAMES: Set<string> = new Set(Object.values(GAMES));

export function validateSolveData(data: SolveData): string | null {
	if (!data.puzzleId || typeof data.puzzleId !== 'string') {
		return 'Invalid puzzleId';
	}
	if (!data.game || !KNOWN_GAMES.has(data.game)) {
		return 'Unknown game';
	}
	if (!isValidPrintDate(data.printDate)) {
		return 'Invalid printDate';
	}
	if (
		typeof data.solveTimeSeconds !== 'number' ||
		data.solveTimeSeconds < VALIDATION.MIN_SOLVE_TIME ||
		data.solveTimeSeconds > VALIDATION.MAX_SOLVE_TIME
	) {
		return 'Invalid solveTimeSeconds';
	}
	if (!Array.isArray(data.aidsUsed)) {
		return 'Invalid aidsUsed';
	}
	if (!data.solvedAt || isNaN(Date.parse(data.solvedAt))) {
		return 'Invalid solvedAt';
	}
	if (data.source !== 'auto' && data.source !== 'manual') {
		return 'Invalid source';
	}
	return null;
}

export function validateLeagueName(name: string): string | null {
	if (!name || name.trim().length === 0) {
		return 'League name cannot be empty';
	}
	if (name.length > VALIDATION.MAX_LEAGUE_NAME_LENGTH) {
		return `League name must be ${VALIDATION.MAX_LEAGUE_NAME_LENGTH} characters or less`;
	}
	return null;
}

export function isValidPrintDate(dateStr: string): boolean {
	if (!dateStr || typeof dateStr !== 'string') return false;
	const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
	if (!match) return false;
	const date = new Date(dateStr + 'T00:00:00Z');
	if (isNaN(date.getTime())) return false;
	// Check the parsed date matches the input (catches invalid dates like 02-31)
	const [, y, m, d] = match;
	if (
		date.getUTCFullYear() !== Number(y) ||
		date.getUTCMonth() + 1 !== Number(m) ||
		date.getUTCDate() !== Number(d)
	) {
		return false;
	}
	// Not in the future (compare date-only)
	const today = new Date();
	const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
	return dateStr <= todayStr;
}
