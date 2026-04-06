import { describe, it, expect } from 'vitest';
import { validateSolveData, validateLeagueName, isValidPrintDate } from '../validation';
import type { SolveData } from '../types';

function validSolve(overrides: Partial<SolveData> = {}): SolveData {
	return {
		puzzleId: '22149',
		game: 'nyt-mini',
		printDate: '2024-08-02',
		solveTimeSeconds: 45,
		aidsUsed: [],
		metrics: {},
		solvedAt: '2024-08-02T12:00:00Z',
		source: 'auto',
		...overrides,
	};
}

describe('validateSolveData', () => {
	it('accepts valid data', () => {
		expect(validateSolveData(validSolve())).toBeNull();
	});

	it('rejects empty puzzleId', () => {
		expect(validateSolveData(validSolve({ puzzleId: '' }))).toBe('Invalid puzzleId');
	});

	it('rejects unknown game', () => {
		expect(validateSolveData(validSolve({ game: 'unknown' }))).toBe('Unknown game');
	});

	it('rejects solve time of 0', () => {
		expect(validateSolveData(validSolve({ solveTimeSeconds: 0 }))).toBe('Invalid solveTimeSeconds');
	});

	it('rejects solve time of 3601', () => {
		expect(validateSolveData(validSolve({ solveTimeSeconds: 3601 }))).toBe('Invalid solveTimeSeconds');
	});

	it('accepts solve time at boundaries', () => {
		expect(validateSolveData(validSolve({ solveTimeSeconds: 1 }))).toBeNull();
		expect(validateSolveData(validSolve({ solveTimeSeconds: 3600 }))).toBeNull();
	});

	it('rejects future printDate', () => {
		expect(validateSolveData(validSolve({ printDate: '2099-01-01' }))).toBe('Invalid printDate');
	});

	it('rejects invalid source', () => {
		expect(validateSolveData(validSolve({ source: 'bot' as 'auto' }))).toBe('Invalid source');
	});

	it('rejects invalid solvedAt', () => {
		expect(validateSolveData(validSolve({ solvedAt: 'not-a-date' }))).toBe('Invalid solvedAt');
	});
});

describe('validateLeagueName', () => {
	it('accepts valid name', () => {
		expect(validateLeagueName('My League')).toBeNull();
	});

	it('rejects empty name', () => {
		expect(validateLeagueName('')).toBe('League name cannot be empty');
	});

	it('rejects whitespace-only name', () => {
		expect(validateLeagueName('   ')).toBe('League name cannot be empty');
	});

	it('rejects name over 50 chars', () => {
		expect(validateLeagueName('a'.repeat(51))).toBe('League name must be 50 characters or less');
	});

	it('accepts name at exactly 50 chars', () => {
		expect(validateLeagueName('a'.repeat(50))).toBeNull();
	});
});

describe('isValidPrintDate', () => {
	it('accepts valid past date', () => {
		expect(isValidPrintDate('2024-08-02')).toBe(true);
	});

	it('rejects future date', () => {
		expect(isValidPrintDate('2099-01-01')).toBe(false);
	});

	it('rejects invalid format', () => {
		expect(isValidPrintDate('08-02-2024')).toBe(false);
	});

	it('rejects invalid date values', () => {
		expect(isValidPrintDate('2024-02-31')).toBe(false);
	});

	it('rejects empty string', () => {
		expect(isValidPrintDate('')).toBe(false);
	});
});
