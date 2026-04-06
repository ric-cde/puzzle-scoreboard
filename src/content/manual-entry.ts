import type { SolveData } from '@shared/types';
import { getStateForCurrentPuzzle, getPrintDateFromUrl } from './games/nyt-mini';
import { info } from './log';

export function showManualEntryPrompt(
	game: string,
	callback: (data: SolveData) => void,
): void {
	// Avoid duplicate prompts
	if (document.querySelector('#psl-manual-entry-host')) return;

	const host = document.createElement('div');
	host.id = 'psl-manual-entry-host';
	const shadow = host.attachShadow({ mode: 'closed' });

	shadow.innerHTML = `
		<style>
			.psl-bar {
				position: fixed;
				top: 0;
				left: 0;
				right: 0;
				z-index: 999999;
				background: #1a1a2e;
				color: #fff;
				padding: 12px 16px;
				display: flex;
				align-items: center;
				gap: 12px;
				font-family: -apple-system, BlinkMacSystemFont, sans-serif;
				font-size: 14px;
				box-shadow: 0 2px 8px rgba(0,0,0,0.3);
			}
			input {
				width: 60px;
				padding: 4px 8px;
				border: 1px solid #555;
				border-radius: 4px;
				background: #2a2a3e;
				color: #fff;
				font-size: 14px;
				text-align: center;
			}
			button {
				padding: 4px 12px;
				border: none;
				border-radius: 4px;
				cursor: pointer;
				font-size: 14px;
			}
			.submit { background: #4caf50; color: #fff; }
			.dismiss { background: transparent; color: #aaa; }
		</style>
		<div class="psl-bar">
			<span>Auto-detection failed. Enter your solve time:</span>
			<input type="text" placeholder="M:SS" id="time-input">
			<button class="submit" id="submit-btn">Submit</button>
			<button class="dismiss" id="dismiss-btn">\u2715</button>
		</div>
	`;

	const input = shadow.getElementById('time-input') as HTMLInputElement;
	const submitBtn = shadow.getElementById('submit-btn')!;
	const dismissBtn = shadow.getElementById('dismiss-btn')!;

	function parseTimeInput(value: string): number | null {
		// M:SS
		const mssMatch = value.match(/^(\d+):(\d{2})$/);
		if (mssMatch) {
			return parseInt(mssMatch[1], 10) * 60 + parseInt(mssMatch[2], 10);
		}
		// Pure seconds
		const secMatch = value.match(/^(\d+)$/);
		if (secMatch) {
			return parseInt(secMatch[1], 10);
		}
		return null;
	}

	submitBtn.addEventListener('click', () => {
		const seconds = parseTimeInput(input.value.trim());
		if (seconds === null || seconds <= 0) {
			input.style.borderColor = '#f44336';
			return;
		}

		// Use the improved key selection for puzzle identity
		const result = getStateForCurrentPuzzle();
		const puzzleId = result?.state.puzzleId ?? 'unknown';
		const printDate = result?.state.printDate ?? getPrintDateFromUrl() ?? new Date().toISOString().slice(0, 10);

		const data: SolveData = {
			puzzleId,
			game,
			printDate,
			solveTimeSeconds: seconds,
			aidsUsed: [],
			metrics: {},
			solvedAt: new Date().toISOString(),
			source: 'manual',
		};

		info('Manual entry submitted:', data);
		callback(data);
		host.remove();
	});

	dismissBtn.addEventListener('click', () => {
		host.remove();
	});

	document.body.prepend(host);
}
