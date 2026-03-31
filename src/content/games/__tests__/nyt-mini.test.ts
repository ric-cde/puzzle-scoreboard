import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createNytMiniExtractor, parseFallbackTime, getStateForCurrentPuzzle } from '../nyt-mini';

function makeState(
	dataOverrides: Record<string, unknown> = {},
	topOverrides: Record<string, unknown> = {},
) {
	return {
		puzzleId: '22149',
		printDate: '2024-08-02',
		...topOverrides,
		data: {
			firstSolve: 45,
			playTimeSeconds: 45,
			completionFraction: 1,
			firstSolveUsedAid: false,
			firstSolveDate: '2024-08-02T12:00:00.000+00:00',
			firstSolveRevealedOrReset: false,
			checked: [],
			revealed: [],
			...dataOverrides,
		},
	};
}

function setLocalStorage(userId: string, states: unknown[]) {
	localStorage.setItem(
		`games-state-crossword_mini/${userId}`,
		JSON.stringify({ states }),
	);
}

// Helper to set window.location.pathname for URL date matching
function setPathname(pathname: string) {
	Object.defineProperty(window, 'location', {
		value: { ...window.location, pathname },
		writable: true,
		configurable: true,
	});
}

describe('getStateForCurrentPuzzle', () => {
	beforeEach(() => {
		localStorage.clear();
		// Default: daily puzzle URL (no date) — printDate must match "today"
		setPathname('/crosswords/game/mini');
	});

	it('prefers numeric key over ANON', () => {
		// Set an archive URL so both keys' printDates can match
		setPathname('/crosswords/game/mini/2024/08/02');

		setLocalStorage('53936060', [makeState()]);
		setLocalStorage('ANON', [makeState({
			firstSolve: 99,
			firstSolveDate: '2024-08-02T14:00:00.000+00:00',
		})]);

		const result = getStateForCurrentPuzzle();
		expect(result).not.toBeNull();
		expect(result!.key).toBe('games-state-crossword_mini/53936060');
		expect(result!.state.data.firstSolve).toBe(45);
	});

	it('falls back to ANON when no numeric key exists and printDate matches', () => {
		setPathname('/crosswords/game/mini/2024/08/02');
		setLocalStorage('ANON', [makeState()]);

		const result = getStateForCurrentPuzzle();
		expect(result).not.toBeNull();
		expect(result!.key).toBe('games-state-crossword_mini/ANON');
	});

	it('rejects ANON when numeric key exists (even if numeric key printDate mismatches)', () => {
		setPathname('/crosswords/game/mini/2024/08/02');
		setLocalStorage('53936060', [makeState({}, { printDate: '2024-07-01' })]);
		setLocalStorage('ANON', [makeState()]);

		// Numeric key exists but doesn't match. ANON should NOT be used as fallback.
		const result = getStateForCurrentPuzzle();
		expect(result).toBeNull();
	});

	it('rejects ANON when its printDate does not match the page', () => {
		setPathname('/crosswords/game/mini/2025/01/01');
		setLocalStorage('ANON', [makeState()]); // printDate is 2024-08-02, URL is 2025-01-01

		const result = getStateForCurrentPuzzle();
		expect(result).toBeNull();
	});

	it('matches archive URL date against state printDate', () => {
		setPathname('/crosswords/game/mini/2024/08/02');
		setLocalStorage('53936060', [makeState()]);

		const result = getStateForCurrentPuzzle();
		expect(result).not.toBeNull();
	});

	it('rejects numeric key when printDate does not match archive URL', () => {
		setPathname('/crosswords/game/mini/2025/01/01');
		setLocalStorage('53936060', [makeState()]); // printDate 2024-08-02

		const result = getStateForCurrentPuzzle();
		expect(result).toBeNull();
	});

	it('accepts state for daily puzzle when printDate is today', () => {
		setPathname('/crosswords/game/mini');
		const today = new Date().toISOString().slice(0, 10);
		setLocalStorage('53936060', [makeState({}, { printDate: today })]);

		const result = getStateForCurrentPuzzle();
		expect(result).not.toBeNull();
	});

	it('accepts state for daily puzzle when printDate is yesterday (midnight crossover)', () => {
		setPathname('/crosswords/game/mini');
		const yesterday = new Date();
		yesterday.setDate(yesterday.getDate() - 1);
		const yStr = yesterday.toISOString().slice(0, 10);
		setLocalStorage('53936060', [makeState({}, { printDate: yStr })]);

		const result = getStateForCurrentPuzzle();
		expect(result).not.toBeNull();
	});

	it('rejects state for daily puzzle when printDate is neither today nor yesterday', () => {
		setPathname('/crosswords/game/mini');
		setLocalStorage('53936060', [makeState({}, { printDate: '2020-01-01' })]);

		const result = getStateForCurrentPuzzle();
		expect(result).toBeNull();
	});

	it('returns null when no keys exist', () => {
		expect(getStateForCurrentPuzzle()).toBeNull();
	});
});

describe('createNytMiniExtractor', () => {
	beforeEach(() => {
		localStorage.clear();
		// Default to an archive URL so makeState's printDate (2024-08-02) matches
		setPathname('/crosswords/game/mini/2024/08/02');
	});

	describe('checkAlreadySolved', () => {
		it('returns solve data when puzzle is completed', () => {
			setLocalStorage('53936060', [makeState()]);
			const extractor = createNytMiniExtractor();
			const result = extractor.checkAlreadySolved();

			expect(result).not.toBeNull();
			expect(result!.puzzleId).toBe('22149');
			expect(result!.game).toBe('nyt-mini');
			expect(result!.solveTimeSeconds).toBe(45);
			expect(result!.aidsUsed).toEqual([]);
			expect(result!.source).toBe('auto');
		});

		it('returns null when not completed', () => {
			setLocalStorage('53936060', [makeState({ completionFraction: 0.5 })]);
			const extractor = createNytMiniExtractor();
			expect(extractor.checkAlreadySolved()).toBeNull();
		});

		it('returns null when no localStorage key exists', () => {
			const extractor = createNytMiniExtractor();
			expect(extractor.checkAlreadySolved()).toBeNull();
		});

		it('returns null when completionFraction < 1', () => {
			setLocalStorage('53936060', [makeState({ completionFraction: 0.8 })]);
			const extractor = createNytMiniExtractor();
			expect(extractor.checkAlreadySolved()).toBeNull();
		});

		it('uses firstSolve, not playTimeSeconds', () => {
			setLocalStorage('53936060', [
				makeState({ firstSolve: 120, playTimeSeconds: 0 }),
			]);
			const extractor = createNytMiniExtractor();
			const result = extractor.checkAlreadySolved();
			expect(result!.solveTimeSeconds).toBe(120);
		});

		it('derives aids from checked/revealed arrays', () => {
			setLocalStorage('53936060', [makeState({ checked: [5, 9], revealed: [3] })]);
			const extractor = createNytMiniExtractor();
			const result = extractor.checkAlreadySolved();
			expect(result!.aidsUsed).toEqual(['check', 'reveal']);
		});

		it('derives only check aid when revealed is empty', () => {
			setLocalStorage('53936060', [makeState({ checked: [1] })]);
			const extractor = createNytMiniExtractor();
			const result = extractor.checkAlreadySolved();
			expect(result!.aidsUsed).toEqual(['check']);
		});

		it('returns null when state printDate does not match page URL', () => {
			setPathname('/crosswords/game/mini/2025/01/01');
			setLocalStorage('53936060', [makeState()]); // printDate 2024-08-02
			const extractor = createNytMiniExtractor();
			expect(extractor.checkAlreadySolved()).toBeNull();
		});

		it('returns null when firstSolve is 0', () => {
			setLocalStorage('53936060', [makeState({ firstSolve: 0 })]);
			const extractor = createNytMiniExtractor();
			expect(extractor.checkAlreadySolved()).toBeNull();
		});

		it('ignores stale ANON key when numeric key has current unsolved puzzle', () => {
			// THE BUG: numeric key has current puzzle (unsolved), ANON has old solved puzzle.
			// Old code would pick ANON via getMostRecentState(). New code should return null.
			setPathname('/crosswords/game/mini/2024/08/02');
			setLocalStorage('53936060', [makeState({ completionFraction: 0, firstSolve: 0, firstSolveDate: undefined })]);
			setLocalStorage('ANON', [makeState(
				{ firstSolve: 36, firstSolveDate: '2023-03-24T10:00:00.000+00:00' },
				{ printDate: '2023-03-24', puzzleId: '21032' },
			)]);

			const extractor = createNytMiniExtractor();
			const result = extractor.checkAlreadySolved();
			// Must be null — the current puzzle is unsolved, and ANON's stale data must be ignored
			expect(result).toBeNull();
		});
	});

	describe('observeCompletion', () => {
		it('calls callback when congrats modal appears and state is solved', async () => {
			setLocalStorage('53936060', [makeState()]);
			const extractor = createNytMiniExtractor();
			const callback = vi.fn();

			extractor.observeCompletion(callback);

			// Simulate modal
			const modal = document.createElement('div');
			modal.className = 'modal-system-container';
			modal.textContent = 'Congratulations! You solved it!';
			document.body.appendChild(modal);

			// Wait for MutationObserver
			await new Promise((r) => setTimeout(r, 50));

			expect(callback).toHaveBeenCalledOnce();
			expect(callback.mock.calls[0][0].solveTimeSeconds).toBe(45);

			modal.remove();
		});

		it('polls until state becomes solved', async () => {
			// Start with unsolved state
			setLocalStorage('53936060', [makeState({ completionFraction: 0, firstSolve: 0, firstSolveDate: undefined })]);
			const extractor = createNytMiniExtractor();
			const callback = vi.fn();

			extractor.observeCompletion(callback);

			// Simulate modal
			const modal = document.createElement('div');
			modal.className = 'modal-system-container';
			modal.textContent = 'Congratulations! You solved The Mini in 1:02';
			document.body.appendChild(modal);

			// After 150ms, update localStorage to solved state (simulating delayed write)
			setTimeout(() => {
				setLocalStorage('53936060', [makeState()]);
			}, 150);

			// Wait for poll to find the solved state
			await new Promise((r) => setTimeout(r, 500));

			expect(callback).toHaveBeenCalledOnce();
			expect(callback.mock.calls[0][0].solveTimeSeconds).toBe(45);
			expect(callback.mock.calls[0][0].puzzleId).toBe('22149');

			modal.remove();
		});

		it('falls back to modal text when firstSolve is 0 after polling', async () => {
			// State is "complete" but firstSolve is 0 (NYT bug on old puzzles)
			setLocalStorage('53936060', [makeState({ firstSolve: 0 })]);
			const extractor = createNytMiniExtractor();
			const callback = vi.fn();

			extractor.observeCompletion(callback);

			const modal = document.createElement('div');
			modal.className = 'modal-system-container';
			modal.textContent = 'Congratulations! You solved The Mini in 3:57';
			document.body.appendChild(modal);

			await new Promise((r) => setTimeout(r, 2500));

			expect(callback).toHaveBeenCalledOnce();
			expect(callback.mock.calls[0][0].solveTimeSeconds).toBe(237);
			expect(callback.mock.calls[0][0].puzzleId).toBe('22149');

			modal.remove();
		});

		it('signals manual entry when firstSolve is 0 and modal time is also 0', async () => {
			setLocalStorage('53936060', [makeState({ firstSolve: 0 })]);
			const extractor = createNytMiniExtractor();
			const callback = vi.fn();

			extractor.observeCompletion(callback);

			const modal = document.createElement('div');
			modal.className = 'modal-system-container';
			modal.textContent = 'Congratulations! You solved The Mini in 0 seconds.';
			document.body.appendChild(modal);

			await new Promise((r) => setTimeout(r, 2500));

			expect(callback).toHaveBeenCalledOnce();
			// Signals manual entry: solveTimeSeconds 0, source 'manual'
			expect(callback.mock.calls[0][0].solveTimeSeconds).toBe(0);
			expect(callback.mock.calls[0][0].source).toBe('manual');

			modal.remove();
		});

		it('ignores stale ANON key and polls numeric key until solved', async () => {
			// THE BUG (completion variant): numeric key has current puzzle (unsolved),
			// ANON has old solved puzzle from a different date. Modal fires before
			// localStorage updates. Must wait for numeric key, not grab ANON.
			setPathname('/crosswords/game/mini/2024/08/02');
			setLocalStorage('53936060', [makeState({ completionFraction: 0, firstSolve: 0, firstSolveDate: undefined })]);
			setLocalStorage('ANON', [makeState(
				{ firstSolve: 36, firstSolveDate: '2023-03-24T10:00:00.000+00:00' },
				{ printDate: '2023-03-24', puzzleId: '21032' },
			)]);

			const extractor = createNytMiniExtractor();
			const callback = vi.fn();

			extractor.observeCompletion(callback);

			const modal = document.createElement('div');
			modal.className = 'modal-system-container';
			modal.textContent = 'Congratulations! You solved The Mini in 1:21';
			document.body.appendChild(modal);

			// After 150ms, simulate localStorage updating with solved state for the current puzzle
			setTimeout(() => {
				setLocalStorage('53936060', [makeState()]);
			}, 150);

			await new Promise((r) => setTimeout(r, 500));

			expect(callback).toHaveBeenCalledOnce();
			// Must be the current puzzle's data (22149, 45s), NOT ANON's stale data (21032, 36s)
			expect(callback.mock.calls[0][0].puzzleId).toBe('22149');
			expect(callback.mock.calls[0][0].printDate).toBe('2024-08-02');
			expect(callback.mock.calls[0][0].solveTimeSeconds).toBe(45);

			modal.remove();
		});

		it('triggers manual entry when no matching state exists at all', async () => {
			// No localStorage keys — e.g. cleared or corrupted
			setPathname('/crosswords/game/mini/2024/08/02');
			const extractor = createNytMiniExtractor();
			const callback = vi.fn();

			extractor.observeCompletion(callback);

			const modal = document.createElement('div');
			modal.className = 'modal-system-container';
			modal.textContent = 'Congratulations! You solved The Mini in 0:45';
			document.body.appendChild(modal);

			await new Promise((r) => setTimeout(r, 2500));

			expect(callback).toHaveBeenCalledOnce();
			expect(callback.mock.calls[0][0].solveTimeSeconds).toBe(0);
			expect(callback.mock.calls[0][0].source).toBe('manual');
			expect(callback.mock.calls[0][0].printDate).toBe('2024-08-02'); // from URL

			modal.remove();
		});

		it('ignores pause modal', async () => {
			const extractor = createNytMiniExtractor();
			const callback = vi.fn();

			extractor.observeCompletion(callback);

			const modal = document.createElement('div');
			modal.className = 'modal-system-container pause-modal';
			modal.textContent = 'Game paused';
			document.body.appendChild(modal);

			await new Promise((r) => setTimeout(r, 50));

			expect(callback).not.toHaveBeenCalled();

			modal.remove();
		});
	});
});

describe('parseFallbackTime', () => {
	function makeEl(text: string): Element {
		const el = document.createElement('div');
		el.textContent = text;
		return el;
	}

	it('parses M:SS format "in 3:57"', () => {
		expect(parseFallbackTime(makeEl('You solved it in 3:57'))).toBe(237);
	});

	it('parses seconds-only "in 52 seconds"', () => {
		expect(parseFallbackTime(makeEl('You solved it in 52 seconds'))).toBe(52);
	});

	it('parses "in 1:00"', () => {
		expect(parseFallbackTime(makeEl('in 1:00'))).toBe(60);
	});

	it('returns null for non-matching text', () => {
		expect(parseFallbackTime(makeEl('Game paused'))).toBeNull();
	});
});
