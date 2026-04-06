import { GAMES } from '@shared/constants';
import type { GameExtractor, SolveData } from '@shared/types';
import { debug, info, warn } from '../log';

interface NytMiniState {
	puzzleId: string;
	printDate: string;
	data: {
		firstSolve: number;
		playTimeSeconds: number;
		completionFraction: number;
		firstSolveUsedAid: boolean;
		firstSolveDate: string;
		firstSolveRevealedOrReset: boolean;
		checked: number[];
		revealed: number[];
	};
}

interface NytMiniLocalStorage {
	states: NytMiniState[];
}

// ---------------------------------------------------------------------------
// localStorage helpers
// ---------------------------------------------------------------------------

function findLocalStorageKeys(): string[] {
	const keys: string[] = [];
	for (let i = 0; i < localStorage.length; i++) {
		const key = localStorage.key(i);
		if (key && /^games-state-crossword_mini\//.test(key)) {
			keys.push(key);
		}
	}
	return keys;
}

function readLocalStorage(key: string): NytMiniLocalStorage | null {
	try {
		const raw = localStorage.getItem(key);
		if (!raw) return null;
		return JSON.parse(raw) as NytMiniLocalStorage;
	} catch {
		return null;
	}
}

/** True if the key suffix is a numeric user ID (7+ digits), not "ANON". */
function isNumericKey(key: string): boolean {
	return /\/\d{7,}$/.test(key);
}

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------

/** Extract expected printDate from archive URLs like /crosswords/game/mini/2023/03/02 */
export function getPrintDateFromUrl(): string | null {
	const match = window.location.pathname.match(/\/(\d{4})\/(\d{2})\/(\d{2})(?:\/|$)/);
	if (!match) return null;
	return `${match[1]}-${match[2]}-${match[3]}`;
}

/** For daily puzzles (no date in URL), accept today or yesterday to handle midnight crossover. */
function getTodayAndYesterday(): [string, string] {
	const today = new Date();
	const yesterday = new Date(today);
	yesterday.setDate(yesterday.getDate() - 1);
	return [formatDate(today), formatDate(yesterday)];
}

function formatDate(d: Date): string {
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

/**
 * Check whether a state's printDate is plausible for the current page.
 * - Archive URL: must match exactly.
 * - Daily URL (no date): must be today or yesterday (midnight crossover tolerance).
 */
function printDateMatchesPage(printDate: string): boolean {
	const urlDate = getPrintDateFromUrl();
	if (urlDate) {
		return printDate === urlDate;
	}
	const [today, yesterday] = getTodayAndYesterday();
	return printDate === today || printDate === yesterday;
}

// ---------------------------------------------------------------------------
// Key selection — replaces getMostRecentState()
// ---------------------------------------------------------------------------

interface StateResult {
	state: NytMiniState;
	key: string;
}

/**
 * Get the localStorage state for the puzzle on the current page.
 *
 * 1. Prefer a numeric-ID key whose printDate matches the page.
 * 2. Fall back to ANON only if no numeric key exists AND its printDate matches.
 * 3. Return null if nothing matches.
 */
export function getStateForCurrentPuzzle(): StateResult | null {
	const keys = findLocalStorageKeys();
	if (keys.length === 0) {
		debug('No localStorage keys found');
		return null;
	}

	debug('Found localStorage keys:', keys);

	let numericResult: StateResult | null = null;
	let anonResult: StateResult | null = null;

	for (const key of keys) {
		const parsed = readLocalStorage(key);
		if (!parsed?.states?.[0]) continue;
		const state = parsed.states[0];

		if (isNumericKey(key)) {
			numericResult = { state, key };
		} else {
			anonResult = { state, key };
		}
	}

	// Prefer numeric key
	if (numericResult) {
		const { state, key } = numericResult;
		if (printDateMatchesPage(state.printDate)) {
			debug('Using numeric key', key, '— printDate', state.printDate, 'matches page');
			return numericResult;
		}
		// Expected during archive navigation — NYT loads the new puzzle's state
		// asynchronously, so the key may briefly hold stale data from the
		// previous page. The content script's page-load poll will retry.
		info('Numeric key', key, 'has printDate', state.printDate, 'which does not match the current page — skipping');
	}

	// Fall back to ANON only if no numeric key was found
	if (!numericResult && anonResult) {
		const { state, key } = anonResult;
		if (printDateMatchesPage(state.printDate)) {
			debug('No numeric key; using ANON key', key, '— printDate', state.printDate, 'matches page');
			return anonResult;
		}
		info('ANON key', key, 'has printDate', state.printDate, 'which does not match the current page — skipping');
	}

	return null;
}

// ---------------------------------------------------------------------------
// Polling helper for observeCompletion timing race
// ---------------------------------------------------------------------------

/**
 * After the congrats modal fires, localStorage may not yet reflect the solved state.
 * Poll until the state shows completionFraction === 1, or until timeout.
 */
function waitForSolvedState(
	onResult: (result: StateResult | null) => void,
): void {
	const MAX_WAIT_MS = 2000;
	const INTERVAL_MS = 100;
	const start = Date.now();

	function check(): void {
		const result = getStateForCurrentPuzzle();
		// Wait for both completionFraction AND firstSolve — NYT may write
		// completionFraction before firstSolve, so returning early would
		// force an unnecessary fallback to modal text parsing.
		if (result && result.state.data.completionFraction === 1 && result.state.data.firstSolve > 0) {
			debug('Poll: found solved state after', Date.now() - start, 'ms');
			onResult(result);
			return;
		}
		if (Date.now() - start >= MAX_WAIT_MS) {
			warn('Poll: timed out after', MAX_WAIT_MS, 'ms waiting for solved state');
			onResult(result); // hand off whatever we have; caller handles fallback
			return;
		}
		debug('Poll: state not yet solved, retrying...');
		setTimeout(check, INTERVAL_MS);
	}

	check();
}

// ---------------------------------------------------------------------------
// Solve data construction
// ---------------------------------------------------------------------------

function deriveAidsUsed(data: NytMiniState['data']): string[] {
	const aids: string[] = [];
	if (data.checked?.length > 0) aids.push('check');
	if (data.revealed?.length > 0) aids.push('reveal');
	return aids;
}

function stateToSolveData(state: NytMiniState): SolveData {
	return {
		puzzleId: state.puzzleId,
		game: GAMES.NYT_MINI,
		printDate: state.printDate,
		solveTimeSeconds: state.data.firstSolve,
		aidsUsed: deriveAidsUsed(state.data),
		metrics: {},
		solvedAt: state.data.firstSolveDate,
		source: 'auto',
	};
}

// ---------------------------------------------------------------------------
// Fallback time parsing from congrats modal text
// ---------------------------------------------------------------------------

export function parseFallbackTime(element: Element): number | null {
	const text = element.textContent ?? '';

	// M:SS format: "in 3:57"
	const mssMatch = text.match(/in (\d+):(\d{2})/);
	if (mssMatch) {
		return parseInt(mssMatch[1], 10) * 60 + parseInt(mssMatch[2], 10);
	}

	// Seconds-only format: "in 52 seconds" or "in 1 second"
	const secMatch = text.match(/in (\d+) second/);
	if (secMatch) {
		return parseInt(secMatch[1], 10);
	}

	return null;
}

// ---------------------------------------------------------------------------
// Extractor
// ---------------------------------------------------------------------------

export function createNytMiniExtractor(): GameExtractor {
	return {
		game: GAMES.NYT_MINI,

		checkAlreadySolved(): SolveData | null {
			const result = getStateForCurrentPuzzle();
			if (!result) {
				debug('checkAlreadySolved: no matching state for current page');
				return null;
			}

			const { state } = result;
			if (state.data.completionFraction !== 1) {
				debug('checkAlreadySolved: puzzle not completed (completionFraction:', state.data.completionFraction, ')');
				return null;
			}

			if (state.data.firstSolve <= 0) {
				warn('checkAlreadySolved: puzzle completed but firstSolve is', state.data.firstSolve, '— skipping');
				return null;
			}

			const data = stateToSolveData(state);
			info('checkAlreadySolved: found completed puzzle:', data);
			return data;
		},

		observeCompletion(callback: (data: SolveData) => void): void {
			const observer = new MutationObserver((mutations) => {
				for (const mutation of mutations) {
					for (const node of mutation.addedNodes) {
						if (!(node instanceof HTMLElement)) continue;

						const modal =
							node.classList.contains('modal-system-container')
								? node
								: node.querySelector?.('.modal-system-container');

						if (!modal) continue;

						const text = modal.textContent ?? '';
						if (!text.includes('Congratulations')) continue;

						info('Congrats modal detected');

						// Capture fallback time from modal immediately (before any async wait)
						const fallbackTime = parseFallbackTime(modal);
						debug('Modal fallback time:', fallbackTime);

						// Try immediate read — state may already be updated
						const immediate = getStateForCurrentPuzzle();
						if (
							immediate &&
							immediate.state.data.completionFraction === 1 &&
							immediate.state.data.firstSolve > 0
						) {
							const data = stateToSolveData(immediate.state);
							info('observeCompletion: solved state available immediately:', data);
							callback(data);
							return;
						}

						debug('observeCompletion: state not yet solved, starting poll');

						// Poll until localStorage catches up
						waitForSolvedState((polled) => {
							// Poll succeeded with a solved state
							if (
								polled &&
								polled.state.data.completionFraction === 1 &&
								polled.state.data.firstSolve > 0
							) {
								const data = stateToSolveData(polled.state);
								info('observeCompletion: solved state found after polling:', data);
								callback(data);
								return;
							}

							// State found but firstSolve is 0 or missing — try modal fallback for time
							if (polled && polled.state.data.completionFraction === 1 && fallbackTime !== null && fallbackTime > 0) {
								const data = stateToSolveData(polled.state);
								data.solveTimeSeconds = fallbackTime;
								data.solvedAt = new Date().toISOString();
								warn('observeCompletion: firstSolve is', polled.state.data.firstSolve, '— using modal fallback time:', fallbackTime);
								callback(data);
								return;
							}

							// State found with correct puzzle identity but no valid time anywhere —
							// trigger manual entry via a zero-time solve that validation will reject,
							// signalling the content script to show the manual entry prompt.
							if (polled && polled.state.data.completionFraction === 1) {
								warn('observeCompletion: no valid solve time from state or modal — triggering manual entry');
								const data = stateToSolveData(polled.state);
								data.solveTimeSeconds = 0;
								data.source = 'manual';
								callback(data);
								return;
							}

							// No matching state at all after polling — trigger manual entry.
							// We know the user solved (congrats modal appeared) but can't read the state.
							warn('observeCompletion: no matching state found after polling — triggering manual entry');
							const urlDate = getPrintDateFromUrl();
							callback({
								puzzleId: 'unknown',
								game: GAMES.NYT_MINI,
								printDate: urlDate ?? new Date().toISOString().slice(0, 10),
								solveTimeSeconds: 0,
								aidsUsed: [],
								metrics: {},
								solvedAt: new Date().toISOString(),
								source: 'manual',
							});
						});
						return;
					}
				}
			});

			observer.observe(document.body, {
				childList: true,
				subtree: true,
			});
		},

		parseFallbackTime,

		getPuzzleDateForPage(): string | null {
			const urlDate = getPrintDateFromUrl();
			if (urlDate) return urlDate;
			// Daily puzzle — return today's date
			return formatDate(new Date());
		},

	};
}
