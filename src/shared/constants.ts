export const GAMES = {
	NYT_MINI: 'nyt-mini',
} as const;

export const STORAGE_KEYS = {
	SOLVE_BUFFER: 'psl_solve_buffer',
	AUTH_SESSION: 'psl_auth_session',
} as const;

export const VALIDATION = {
	MIN_SOLVE_TIME: 1,
	MAX_SOLVE_TIME: 3600,
	MAX_LEAGUE_NAME_LENGTH: 50,
	DEFAULT_MAX_MEMBERS: 30,
} as const;
