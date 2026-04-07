// --- Content script -> Background payload ---

export interface SolveData {
	puzzleId: string;
	game: string;
	printDate: string;
	solveTimeSeconds: number;
	aidsUsed: string[];
	metrics: Record<string, unknown>;
	solvedAt: string;
	source: 'auto' | 'manual';
}

// --- DB shapes ---

export interface Solve {
	id: string;
	user_id: string;
	puzzle_id: string;
	game: string;
	print_date: string;
	solve_time_seconds: number;
	aids_used: string[];
	metrics: Record<string, unknown>;
	solved_same_day: boolean;
	source: string;
	solved_at: string;
	created_at: string;
}

export interface League {
	id: string;
	name: string;
	owner_id: string;
	invite_code: string;
	max_members: number;
	created_at: string;
}

export interface LeagueMember {
	league_id: string;
	user_id: string;
	joined_at: string;
}

export interface LeagueGame {
	league_id: string;
	game: string;
	added_at: string;
}

export interface User {
	id: string;
	email: string;
	display_name: string;
}

export interface UserGame {
	user_id: string;
	game: string;
	subscribed_at: string;
}

// --- Game extractor interface ---

export interface GameExtractor {
	game: string;
	checkAlreadySolved(): SolveData | null;
	observeCompletion(callback: (data: SolveData) => void): void;
	parseFallbackTime(element: Element): number | null;
	/** Return the puzzle date for the current page (from URL or today). */
	getPuzzleDateForPage?(): string | null;
}

// --- Stats types (10-B4, 10-B6) ---

export type TimeRange = '7d' | '30d' | '6m' | 'year' | 'all';

export interface PersonalStats {
	fastestTime: number | null;
	averageTime: number | null;
	totalSeconds: number;
	currentStreak: number;
	longestStreak: number;
	totalSolves: number;
	topTen: Solve[];
}

export interface LeagueMemberStats {
	userId: string;
	nickname: string;
	fastestTime: number | null;
	wins: number;
	longestStreak: number;
	attempts: number;
	averageTime: number | null;
	totalSeconds: number;
	totalSolves: number;
}

export interface HeadlineStat {
	value: number;
	userId: string;
	nickname: string;
}

export interface LeagueHeadlineStats {
	fastestTime: HeadlineStat | null;
	mostWins: HeadlineStat | null;
	longestStreak: HeadlineStat | null;
	longestWinStreak: HeadlineStat | null;
	lowestTotal: HeadlineStat | null;
	ties: number;
}

export interface LeagueStats {
	members: LeagueMemberStats[];
	headlines: LeagueHeadlineStats;
}

// --- Message protocol ---

export interface LeagueMemberInfo {
	user_id: string;
	nickname: string | null;
}

export type MessageRequest =
	| { type: 'solve-detected'; data: SolveData }
	| { type: 'get-auth-status' }
	| { type: 'sign-in' }
	| { type: 'sign-out' }
	| { type: 'get-scores'; leagueId: string; game: string; printDate: string }
	| { type: 'get-leagues' }
	| { type: 'create-league'; name: string }
	| { type: 'join-league'; inviteCode: string }
	| { type: 'leave-league'; leagueId: string }
	| { type: 'delete-league'; leagueId: string }
	| { type: 'transfer-ownership'; leagueId: string; newOwnerId: string }
	| { type: 'subscribe-game'; game: string }
	| { type: 'get-subscribed-games' }
	| { type: 'rename-league'; leagueId: string; name: string }
	| { type: 'set-nickname'; leagueId: string; nickname: string }
	| { type: 'get-personal-score'; game: string; printDate: string }
	| { type: 'get-personal-solves'; game?: string; dateFrom?: string; dateTo?: string }
	| { type: 'get-league-stats'; leagueId: string; game: string };

export interface PersonalScore {
	solve: Solve | null;
	bestTime: number | null;
}

export type MessageResponse =
	| { ok: true; user?: User; league?: League; leagues?: League[]; solves?: Solve[]; games?: UserGame[]; members?: LeagueMemberInfo[]; personalScore?: PersonalScore; leagueStats?: LeagueStats }
	| { ok: false; error: string };
