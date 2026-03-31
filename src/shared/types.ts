// --- Content script -> Background payload ---

export interface SolveData {
	puzzleId: string;
	game: string;
	printDate: string;
	solveTimeSeconds: number;
	aidsUsed: string[];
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
}

// --- Message protocol ---

export type MessageRequest =
	| { type: 'solve-detected'; data: SolveData }
	| { type: 'get-auth-status' }
	| { type: 'sign-in' }
	| { type: 'sign-out' }
	| { type: 'get-scores'; leagueId: string; printDate: string }
	| { type: 'get-leagues' }
	| { type: 'create-league'; name: string }
	| { type: 'join-league'; inviteCode: string }
	| { type: 'leave-league'; leagueId: string }
	| { type: 'delete-league'; leagueId: string }
	| { type: 'transfer-ownership'; leagueId: string; newOwnerId: string }
	| { type: 'subscribe-game'; game: string }
	| { type: 'get-subscribed-games' };

export type MessageResponse =
	| { ok: true; user?: User; league?: League; leagues?: League[]; solves?: Solve[]; games?: UserGame[] }
	| { ok: false; error: string };
