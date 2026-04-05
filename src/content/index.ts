import { validateSolveData } from '@shared/validation';
import type { SolveData } from '@shared/types';
import { STORAGE_KEYS } from '@shared/constants';
import { getExtractorForUrl } from './games/index';
import { showManualEntryPrompt } from './manual-entry';
import { info, warn } from './log';

function sendSolve(data: SolveData): void {
	const error = validateSolveData(data);
	if (error) {
		warn('Invalid solve data:', error, data);
		return;
	}
	info('Sending solve:', data);
	chrome.runtime.sendMessage({ type: 'solve-detected', data });
}

/** Store the current puzzle's date so the popup can default to it. */
function storePuzzleDate(date: string): void {
	chrome.storage.local.set({ [STORAGE_KEYS.CURRENT_PUZZLE_DATE]: date });
}


function main(): void {
	info('Content script loaded');

	const extractor = getExtractorForUrl(window.location.href);
	if (!extractor) {
		info('No extractor for this URL');
		return;
	}

	// Auto-subscribe to this game on page load
	chrome.runtime.sendMessage({ type: 'subscribe-game', game: extractor.game });

	// Store the puzzle date for the popup and check NYT login status
	if (extractor.getPuzzleDateForPage) {
		const puzzleDate = extractor.getPuzzleDateForPage();
		if (puzzleDate) {
			storePuzzleDate(puzzleDate);
		}
	}
	// Check if already solved on page load.
	// NYT loads game state asynchronously, so localStorage may not be
	// populated yet on initial navigation. Poll for up to 5s if needed.
	const existingSolve = extractor.checkAlreadySolved();
	if (existingSolve) {
		sendSolve(existingSolve);
	} else {
		const POLL_INTERVAL = 500;
		const MAX_POLL = 5000;
		const pollStart = Date.now();
		const pollTimer = setInterval(() => {
			const solve = extractor.checkAlreadySolved();
			if (solve) {
				clearInterval(pollTimer);
				info('checkAlreadySolved: found solve after', Date.now() - pollStart, 'ms');
				storePuzzleDate(solve.printDate);
				sendSolve(solve);
			} else if (Date.now() - pollStart >= MAX_POLL) {
				clearInterval(pollTimer);
			}
		}, POLL_INTERVAL);
	}

	// Observe for new completions
	extractor.observeCompletion((data) => {
		// If the extractor signals manual entry needed (solveTimeSeconds === 0, source === 'manual'),
		// show the manual entry prompt instead of sending invalid data.
		if (data.solveTimeSeconds === 0 && data.source === 'manual') {
			info('Solve time unavailable — showing manual entry prompt');
			showManualEntryPrompt(extractor.game, (manualData) => {
				sendSolve(manualData);
			});
			return;
		}
		// Store the puzzle date whenever a solve is detected
		storePuzzleDate(data.printDate);
		sendSolve(data);
	});
}

main();
