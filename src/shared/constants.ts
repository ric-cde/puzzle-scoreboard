export const GAMES = {
	NYT_MINI: 'nyt-mini',
} as const;

export const STORAGE_KEYS = {
	SOLVE_BUFFER: 'psl_solve_buffer',
	AUTH_SESSION: 'psl_auth_session',
	CURRENT_PUZZLE_DATE: 'psl_current_puzzle_date',
	DEFAULT_NICKNAME: 'psl_default_nickname',
	SOLVE_STORE: 'psl_solve_store',
	SOLVE_STORE_SYNCED_AT: 'psl_solve_store_synced_at',
	LEAGUE_SOLVE_CACHE: 'psl_league_solve_cache',
} as const;

/** Per-game aid → emoji + tooltip label mapping */
export const AID_EMOJI_MAP: Record<string, Record<string, { emoji: string; label: string }>> = {
	[GAMES.NYT_MINI]: {
		check: { emoji: '✅', label: 'Used Check' },
		reveal: { emoji: '👁️', label: 'Used Reveal' },
	},
};

export const VALIDATION = {
	MIN_SOLVE_TIME: 1,
	MAX_SOLVE_TIME: 3600,
	MAX_LEAGUE_NAME_LENGTH: 50,
	DEFAULT_MAX_MEMBERS: 30,
} as const;

export const LEAGUE_LIMITS = {
	MAX_OWNED: 5,
	MAX_JOINED: 8,
} as const;
