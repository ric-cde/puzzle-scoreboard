import { describe, it, expect } from 'vitest';
import { computeSolvedSameDay } from '../solve-utils';

describe('computeSolvedSameDay', () => {
	const printDate = '2026-04-06';

	it('returns true for solve at noon on print date', () => {
		expect(computeSolvedSameDay(printDate, '2026-04-06T12:00:00')).toBe(true);
	});

	it('returns true for solve at midnight start of print date', () => {
		expect(computeSolvedSameDay(printDate, '2026-04-06T00:00:00')).toBe(true);
	});

	it('returns true for solve at 11:59 PM on print date', () => {
		expect(computeSolvedSameDay(printDate, '2026-04-06T23:59:59')).toBe(true);
	});

	it('returns true for solve at 5:59 AM next day (within 30-hour grace)', () => {
		expect(computeSolvedSameDay(printDate, '2026-04-07T05:59:00')).toBe(true);
	});

	it('returns true for solve at exactly 6:00 AM next day (boundary)', () => {
		expect(computeSolvedSameDay(printDate, '2026-04-07T06:00:00')).toBe(true);
	});

	it('returns false for solve at 6:01 AM next day (outside window)', () => {
		expect(computeSolvedSameDay(printDate, '2026-04-07T06:01:00')).toBe(false);
	});

	it('returns false for solve the day before print date', () => {
		expect(computeSolvedSameDay(printDate, '2026-04-05T23:59:59')).toBe(false);
	});

	it('returns false for solve two days after print date', () => {
		expect(computeSolvedSameDay(printDate, '2026-04-08T12:00:00')).toBe(false);
	});
});
