export const GAMES = {
	NYT_MINI: 'nyt-mini',
} as const;

/** Display names and game-specific config for each supported game. */
export const GAME_CONFIG: Record<string, {
	displayName: string;
	icon: string;
	puzzleUrlTemplate?: string;
	metrics: { key: string; label: string }[];
}> = {
	[GAMES.NYT_MINI]: {
		displayName: 'NYT Mini',
		icon: '🧩',  // placeholder — replace with real icon later
		puzzleUrlTemplate: 'https://www.nytimes.com/crosswords/game/mini/{YYYY}/{MM}/{DD}',
		metrics: [{ key: 'solve_time_seconds', label: 'First Solve' }],
	},
};

export const TIME_RANGE_BUTTONS: { value: string; label: string }[] = [
	{ value: '7d', label: '1W' },
	{ value: '30d', label: '1M' },
	{ value: '6m', label: '6M' },
	{ value: 'year', label: 'Year' },
	{ value: 'all', label: 'Max' },
];

export const STORAGE_KEYS = {
	SOLVE_BUFFER: 'psl_solve_buffer',
	AUTH_SESSION: 'psl_auth_session',
	CURRENT_PUZZLE_DATE: 'psl_current_puzzle_date',
	DEFAULT_NICKNAME: 'psl_default_nickname',
	SOLVE_STORE: 'psl_solve_store',
	SOLVE_STORE_SYNCED_AT: 'psl_solve_store_synced_at',
	LEAGUE_SOLVE_CACHE: 'psl_league_solve_cache',
	SUBSCRIBED_GAMES_CACHE: 'psl_subscribed_games',
	SUBSCRIBED_GAMES_CACHED_AT: 'psl_subscribed_games_cached_at',
	LAST_SOLVED_GAME: 'psl_last_solved_game',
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
