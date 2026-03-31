import { defineConfig } from 'vitest/config';
import { crx } from '@crxjs/vite-plugin';
import { resolve } from 'path';
import manifest from './manifest.json';

export default defineConfig({
	plugins: [
		crx({ manifest }),
	],
	// Replace `window` with `globalThis` at build time so supabase-js works
	// in MV3 service workers, which have no `window` object.
	// Safe for content scripts too: in a page context, window === globalThis.
	define: {
		'window': 'globalThis',
	},
	resolve: {
		alias: {
			'@shared': resolve(__dirname, 'src/shared'),
		},
	},
	test: {
		environment: 'jsdom',
		setupFiles: ['src/test/vitest.setup.ts'],
	},
});
