import { describe, it, expect } from 'vitest';
import { getExtractorForUrl } from '../index';

describe('getExtractorForUrl', () => {
	it('returns extractor for NYT Mini URL', () => {
		const extractor = getExtractorForUrl('https://www.nytimes.com/crosswords/game/mini');
		expect(extractor).not.toBeNull();
		expect(extractor!.game).toBe('nyt-mini');
	});

	it('returns extractor for NYT Mini URL with date', () => {
		const extractor = getExtractorForUrl('https://www.nytimes.com/crosswords/game/mini/2024/08/02');
		expect(extractor).not.toBeNull();
	});

	it('returns null for non-matching URL', () => {
		expect(getExtractorForUrl('https://www.google.com')).toBeNull();
	});

	it('returns null for other NYT crossword URLs', () => {
		expect(getExtractorForUrl('https://www.nytimes.com/crosswords/game/daily')).toBeNull();
	});
});
