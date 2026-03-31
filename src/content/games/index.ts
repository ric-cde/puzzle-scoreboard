import type { GameExtractor } from '@shared/types';
import { createNytMiniExtractor } from './nyt-mini';

const EXTRACTOR_MAP: Array<{ pattern: RegExp; factory: () => GameExtractor }> = [
	{
		pattern: /^https:\/\/www\.nytimes\.com\/crosswords\/game\/mini/,
		factory: createNytMiniExtractor,
	},
];

export function getExtractorForUrl(url: string): GameExtractor | null {
	for (const { pattern, factory } of EXTRACTOR_MAP) {
		if (pattern.test(url)) {
			return factory();
		}
	}
	return null;
}
