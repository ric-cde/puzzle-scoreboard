import { describe, it, expect } from 'vitest';
import { formatTime } from '@shared/format';

describe('formatTime', () => {
	it('formats seconds under 60', () => {
		expect(formatTime(5)).toBe('5s');
		expect(formatTime(45)).toBe('45s');
		expect(formatTime(59)).toBe('59s');
	});

	it('formats exactly 60 seconds', () => {
		expect(formatTime(60)).toBe('1:00');
	});

	it('formats minutes and seconds', () => {
		expect(formatTime(237)).toBe('3:57');
		expect(formatTime(125)).toBe('2:05');
	});

	it('formats with zero-padded seconds', () => {
		expect(formatTime(61)).toBe('1:01');
		expect(formatTime(600)).toBe('10:00');
	});
});
