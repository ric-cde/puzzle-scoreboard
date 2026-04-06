import { vi, beforeEach } from 'vitest';

// Mock chrome APIs globally
const storage = new Map<string, string>();

const chromeStorageLocal = {
	get: vi.fn((keys: string | string[]) => {
		const result: Record<string, unknown> = {};
		const keyArray = typeof keys === 'string' ? [keys] : keys;
		for (const key of keyArray) {
			const val = storage.get(key);
			if (val !== undefined) {
				result[key] = JSON.parse(val);
			}
		}
		return Promise.resolve(result);
	}),
	set: vi.fn((items: Record<string, unknown>) => {
		for (const [key, value] of Object.entries(items)) {
			storage.set(key, JSON.stringify(value));
		}
		return Promise.resolve();
	}),
	remove: vi.fn((keys: string | string[]) => {
		const keyArray = typeof keys === 'string' ? [keys] : keys;
		for (const key of keyArray) {
			storage.delete(key);
		}
		return Promise.resolve();
	}),
	clear: vi.fn(() => {
		storage.clear();
		return Promise.resolve();
	}),
};

const chromeRuntime = {
	sendMessage: vi.fn(),
	onMessage: {
		addListener: vi.fn(),
		removeListener: vi.fn(),
	},
	onInstalled: {
		addListener: vi.fn(),
	},
	onStartup: {
		addListener: vi.fn(),
	},
	lastError: null as chrome.runtime.LastError | null,
};

const chromeIdentity = {
	launchWebAuthFlow: vi.fn(),
};

const chromeAction = {
	setBadgeText: vi.fn().mockResolvedValue(undefined),
	setBadgeBackgroundColor: vi.fn().mockResolvedValue(undefined),
	openPopup: vi.fn().mockResolvedValue(undefined),
};

Object.assign(globalThis, {
	chrome: {
		storage: { local: chromeStorageLocal },
		runtime: chromeRuntime,
		identity: chromeIdentity,
		action: chromeAction,
	},
});

// Reset storage between tests
beforeEach(() => {
	storage.clear();
	vi.clearAllMocks();
});
