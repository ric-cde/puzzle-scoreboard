import { validateSolveData } from '@shared/validation';
import type { SolveData } from '@shared/types';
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

function main(): void {
	info('Content script loaded');

	const extractor = getExtractorForUrl(window.location.href);
	if (!extractor) {
		info('No extractor for this URL');
		return;
	}

	// Auto-subscribe to this game on page load
	chrome.runtime.sendMessage({ type: 'subscribe-game', game: extractor.game });

	// Check if already solved on page load
	const existingSolve = extractor.checkAlreadySolved();
	if (existingSolve) {
		sendSolve(existingSolve);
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
		sendSolve(data);
	});
}

main();
