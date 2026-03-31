// Log level: 'debug' for development, 'info' for production.
// Debug logs include state reads, retry attempts, key selection.
// Info logs include solve sent, buffered. Warn logs include mismatches, fallbacks.
const LOG_LEVEL: 'debug' | 'info' | 'warn' = 'debug';

const PREFIX = '[PSL]';
const levels = { debug: 0, info: 1, warn: 2 } as const;

export function debug(...args: unknown[]): void {
	if (levels[LOG_LEVEL] <= levels.debug) {
		console.log(PREFIX, ...args);
	}
}

export function info(...args: unknown[]): void {
	if (levels[LOG_LEVEL] <= levels.info) {
		console.log(PREFIX, ...args);
	}
}

export function warn(...args: unknown[]): void {
	if (levels[LOG_LEVEL] <= levels.warn) {
		console.warn(PREFIX, ...args);
	}
}
