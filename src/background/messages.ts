import type { MessageRequest, MessageResponse } from '@shared/types';
import { validateSolveData, validateLeagueName } from '@shared/validation';
import { GAMES, LEAGUE_LIMITS } from '@shared/constants';
import { getSupabaseClient } from './supabase';
import { signInWithGoogle, signOut, getAuthStatus, getCurrentUserId } from './auth';
import { bufferSolve } from './buffer';

export async function handleMessage(
	message: MessageRequest,
	_sender: chrome.runtime.MessageSender,
): Promise<MessageResponse> {
	switch (message.type) {
		case 'solve-detected':
			return handleSolveDetected(message);
		case 'get-auth-status':
			return handleGetAuthStatus();
		case 'sign-in':
			return signInWithGoogle();
		case 'sign-out':
			return handleSignOut();
		case 'get-scores':
			return handleGetScores(message);
		case 'get-leagues':
			return handleGetLeagues();
		case 'create-league':
			return handleCreateLeague(message);
		case 'join-league':
			return handleJoinLeague(message);
		case 'leave-league':
			return handleLeaveLeague(message);
		case 'delete-league':
			return handleDeleteLeague(message);
		case 'transfer-ownership':
			return handleTransferOwnership(message);
		case 'subscribe-game':
			return handleSubscribeGame(message);
		case 'get-subscribed-games':
			return handleGetSubscribedGames();
		case 'rename-league':
			return handleRenameLeague(message);
		case 'set-nickname':
			return handleSetNickname(message);
		case 'get-personal-score':
			return handleGetPersonalScore(message);
		default:
			return { ok: false, error: 'Unknown message type' };
	}
}

async function handleSolveDetected(
	message: Extract<MessageRequest, { type: 'solve-detected' }>,
): Promise<MessageResponse> {
	const error = validateSolveData(message.data);
	if (error) return { ok: false, error };

	const userId = await getCurrentUserId();
	if (!userId) {
		await bufferSolve(message.data);
		// Open the popup so the user sees the sign-in prompt (9-S1).
		// openPopup() is Chrome 127+; silently ignore if unavailable.
		try { await chrome.action.openPopup(); } catch { /* not available in all contexts */ }
		return { ok: true };
	}

	const supabase = getSupabaseClient();
	const { error: dbError } = await supabase.from('solves').upsert(
		{
			user_id: userId,
			puzzle_id: message.data.puzzleId,
			game: message.data.game,
			print_date: message.data.printDate,
			solve_time_seconds: message.data.solveTimeSeconds,
			aids_used: message.data.aidsUsed,
			source: message.data.source,
			solved_at: message.data.solvedAt,
		},
		{ onConflict: 'user_id,game,puzzle_id', ignoreDuplicates: true },
	);

	if (dbError) {
		console.warn('[PSL] Failed to insert solve:', dbError.message);
		await bufferSolve(message.data);
		return { ok: false, error: dbError.message };
	}

	return { ok: true };
}

async function handleGetAuthStatus(): Promise<MessageResponse> {
	const status = await getAuthStatus();
	if (status.signedIn && status.user) {
		return { ok: true, user: status.user };
	}
	return { ok: true };
}

async function handleSignOut(): Promise<MessageResponse> {
	const result = await signOut();
	if (!result.ok) return { ok: false, error: result.error! };
	return { ok: true };
}

async function handleGetScores(
	message: Extract<MessageRequest, { type: 'get-scores' }>,
): Promise<MessageResponse> {
	const userId = await getCurrentUserId();
	if (!userId) return { ok: false, error: 'Not signed in' };

	const supabase = getSupabaseClient();

	// Get league members with nicknames
	const { data: members, error: membersError } = await supabase
		.from('league_members')
		.select('user_id, nickname')
		.eq('league_id', message.leagueId);

	if (membersError) return { ok: false, error: membersError.message };

	// Get league game IDs
	const { data: games, error: gamesError } = await supabase
		.from('league_games')
		.select('game')
		.eq('league_id', message.leagueId);

	if (gamesError) return { ok: false, error: gamesError.message };

	const memberIds = members.map((m) => m.user_id);
	const gameIds = games.map((g) => g.game);

	if (memberIds.length === 0 || gameIds.length === 0) {
		return { ok: true, solves: [], members: members ?? [] };
	}

	const { data: solves, error: solvesError } = await supabase
		.from('solves')
		.select('*')
		.in('user_id', memberIds)
		.in('game', gameIds)
		.eq('print_date', message.printDate);

	if (solvesError) return { ok: false, error: solvesError.message };

	return { ok: true, solves: solves ?? [], members: members ?? [] };
}

async function handleGetLeagues(): Promise<MessageResponse> {
	const userId = await getCurrentUserId();
	if (!userId) return { ok: false, error: 'Not signed in' };

	const supabase = getSupabaseClient();

	// Get leagues the user is a member of
	const { data: memberships, error: memError } = await supabase
		.from('league_members')
		.select('league_id')
		.eq('user_id', userId);

	if (memError) return { ok: false, error: memError.message };

	if (!memberships || memberships.length === 0) {
		return { ok: true, leagues: [] };
	}

	const leagueIds = memberships.map((m) => m.league_id);

	const { data: leagues, error: leaguesError } = await supabase
		.from('leagues')
		.select('*')
		.in('id', leagueIds);

	if (leaguesError) return { ok: false, error: leaguesError.message };

	return { ok: true, leagues: leagues ?? [] };
}

async function handleCreateLeague(
	message: Extract<MessageRequest, { type: 'create-league' }>,
): Promise<MessageResponse> {
	const nameError = validateLeagueName(message.name);
	if (nameError) return { ok: false, error: nameError };

	const userId = await getCurrentUserId();
	if (!userId) return { ok: false, error: 'Not signed in' };

	const supabase = getSupabaseClient();

	// Client-side pre-check: max owned leagues (DB also enforces this)
	const { count: ownedCount, error: ownedError } = await supabase
		.from('leagues')
		.select('*', { count: 'exact', head: true })
		.eq('owner_id', userId);
	if (ownedError) return { ok: false, error: ownedError.message };
	if ((ownedCount ?? 0) >= LEAGUE_LIMITS.MAX_OWNED) {
		return { ok: false, error: `You can own at most ${LEAGUE_LIMITS.MAX_OWNED} leagues` };
	}

	// Atomic RPC: creates league, adds owner as member, adds default game.
	// Uses security definer to avoid the PostgREST INSERT+RETURNING RLS
	// timing issue where the SELECT policy runs before league_members exists.
	const { data: league, error } = await supabase.rpc('create_league', {
		p_name: message.name,
		p_game: GAMES.NYT_MINI,
	});

	if (error) return { ok: false, error: error.message };

	return { ok: true, league };
}

async function handleJoinLeague(
	message: Extract<MessageRequest, { type: 'join-league' }>,
): Promise<MessageResponse> {
	const userId = await getCurrentUserId();
	if (!userId) return { ok: false, error: 'Not signed in' };

	const supabase = getSupabaseClient();

	// Client-side pre-check: max joined leagues (DB also enforces this)
	const { count: joinedCount, error: joinedCountError } = await supabase
		.from('league_members')
		.select('*', { count: 'exact', head: true })
		.eq('user_id', userId);
	if (joinedCountError) return { ok: false, error: joinedCountError.message };
	if ((joinedCount ?? 0) >= LEAGUE_LIMITS.MAX_JOINED) {
		return { ok: false, error: `You can join at most ${LEAGUE_LIMITS.MAX_JOINED} leagues` };
	}

	// Validate invite code and check capacity
	const { data: leagueId, error: validateError } = await supabase.rpc(
		'validate_invite_and_check_capacity',
		{ p_invite_code: message.inviteCode },
	);

	if (validateError) return { ok: false, error: validateError.message };

	// Add member
	const { error: joinError } = await supabase.from('league_members').insert({
		league_id: leagueId,
		user_id: userId,
	});

	if (joinError) {
		// Duplicate primary key means user is already a member
		if (joinError.message.includes('duplicate') || joinError.code === '23505') {
			return { ok: false, error: 'You are already a member of this league' };
		}
		return { ok: false, error: joinError.message };
	}

	// Return the league
	const { data: league, error: leagueError } = await supabase
		.from('leagues')
		.select('*')
		.eq('id', leagueId)
		.single();

	if (leagueError) return { ok: false, error: leagueError.message };

	return { ok: true, league };
}

async function handleLeaveLeague(
	message: Extract<MessageRequest, { type: 'leave-league' }>,
): Promise<MessageResponse> {
	const userId = await getCurrentUserId();
	if (!userId) return { ok: false, error: 'Not signed in' };

	const supabase = getSupabaseClient();

	// Check if user is owner
	const { data: league } = await supabase
		.from('leagues')
		.select('owner_id')
		.eq('id', message.leagueId)
		.single();

	if (league?.owner_id === userId) {
		return { ok: false, error: 'Owner cannot leave. Transfer ownership first.' };
	}

	const { error } = await supabase
		.from('league_members')
		.delete()
		.eq('league_id', message.leagueId)
		.eq('user_id', userId);

	if (error) return { ok: false, error: error.message };

	return { ok: true };
}

async function handleDeleteLeague(
	message: Extract<MessageRequest, { type: 'delete-league' }>,
): Promise<MessageResponse> {
	const userId = await getCurrentUserId();
	if (!userId) return { ok: false, error: 'Not signed in' };

	const supabase = getSupabaseClient();

	// Verify ownership
	const { data: league } = await supabase
		.from('leagues')
		.select('owner_id')
		.eq('id', message.leagueId)
		.single();

	if (!league || league.owner_id !== userId) {
		return { ok: false, error: 'Only the owner can delete a league' };
	}

	const { error } = await supabase
		.from('leagues')
		.delete()
		.eq('id', message.leagueId);

	if (error) return { ok: false, error: error.message };

	return { ok: true };
}

async function handleTransferOwnership(
	message: Extract<MessageRequest, { type: 'transfer-ownership' }>,
): Promise<MessageResponse> {
	const userId = await getCurrentUserId();
	if (!userId) return { ok: false, error: 'Not signed in' };

	const supabase = getSupabaseClient();

	// Verify current ownership
	const { data: league } = await supabase
		.from('leagues')
		.select('owner_id')
		.eq('id', message.leagueId)
		.single();

	if (!league || league.owner_id !== userId) {
		return { ok: false, error: 'Only the owner can transfer ownership' };
	}

	// Verify new owner is a member
	const { data: membership } = await supabase
		.from('league_members')
		.select('user_id')
		.eq('league_id', message.leagueId)
		.eq('user_id', message.newOwnerId)
		.single();

	if (!membership) {
		return { ok: false, error: 'New owner must be a league member' };
	}

	const { error } = await supabase
		.from('leagues')
		.update({ owner_id: message.newOwnerId })
		.eq('id', message.leagueId);

	if (error) return { ok: false, error: error.message };

	return { ok: true };
}

async function handleSubscribeGame(
	message: Extract<MessageRequest, { type: 'subscribe-game' }>,
): Promise<MessageResponse> {
	const userId = await getCurrentUserId();
	if (!userId) return { ok: true }; // Silently skip if not signed in

	const supabase = getSupabaseClient();
	await supabase.from('user_games').upsert(
		{ user_id: userId, game: message.game },
		{ onConflict: 'user_id,game', ignoreDuplicates: true },
	);

	// Auto-add this game to all of the user's leagues that don't have it yet (9-C2)
	const { data: memberships } = await supabase
		.from('league_members')
		.select('league_id')
		.eq('user_id', userId);

	if (memberships && memberships.length > 0) {
		const inserts = memberships.map((m) => ({ league_id: m.league_id, game: message.game }));
		await supabase
			.from('league_games')
			.upsert(inserts, { onConflict: 'league_id,game', ignoreDuplicates: true });
	}

	return { ok: true };
}

async function handleGetSubscribedGames(): Promise<MessageResponse> {
	const userId = await getCurrentUserId();
	if (!userId) return { ok: false, error: 'Not signed in' };

	const supabase = getSupabaseClient();
	const { data, error } = await supabase
		.from('user_games')
		.select('*')
		.eq('user_id', userId);

	if (error) return { ok: false, error: error.message };

	return { ok: true, games: data ?? [] };
}

async function handleRenameLeague(
	message: Extract<MessageRequest, { type: 'rename-league' }>,
): Promise<MessageResponse> {
	const nameError = validateLeagueName(message.name);
	if (nameError) return { ok: false, error: nameError };

	const userId = await getCurrentUserId();
	if (!userId) return { ok: false, error: 'Not signed in' };

	const supabase = getSupabaseClient();

	// RLS ensures only owner can update
	const { error } = await supabase
		.from('leagues')
		.update({ name: message.name })
		.eq('id', message.leagueId);

	if (error) return { ok: false, error: error.message };

	return { ok: true };
}

async function handleSetNickname(
	message: Extract<MessageRequest, { type: 'set-nickname' }>,
): Promise<MessageResponse> {
	const nickname = message.nickname.trim();
	if (nickname.length > 30) return { ok: false, error: 'Nickname must be 30 characters or less' };

	const userId = await getCurrentUserId();
	if (!userId) return { ok: false, error: 'Not signed in' };

	const supabase = getSupabaseClient();

	// RLS ensures users can only update their own membership row
	const { error } = await supabase
		.from('league_members')
		.update({ nickname: nickname || null })
		.eq('league_id', message.leagueId)
		.eq('user_id', userId);

	if (error) return { ok: false, error: error.message };

	return { ok: true };
}

async function handleGetPersonalScore(
	message: Extract<MessageRequest, { type: 'get-personal-score' }>,
): Promise<MessageResponse> {
	const userId = await getCurrentUserId();
	if (!userId) return { ok: false, error: 'Not signed in' };

	const supabase = getSupabaseClient();

	// Fetch today's solve and all-time best in parallel
	const [solveResult, bestResult] = await Promise.all([
		supabase
			.from('solves')
			.select('*')
			.eq('user_id', userId)
			.eq('game', message.game)
			.eq('print_date', message.printDate)
			.maybeSingle(),
		supabase
			.from('solves')
			.select('solve_time_seconds')
			.eq('user_id', userId)
			.eq('game', message.game)
			.order('solve_time_seconds', { ascending: true })
			.limit(1)
			.maybeSingle(),
	]);

	if (solveResult.error) return { ok: false, error: solveResult.error.message };
	if (bestResult.error) return { ok: false, error: bestResult.error.message };

	return {
		ok: true,
		personalScore: {
			solve: solveResult.data ?? null,
			bestTime: bestResult.data?.solve_time_seconds ?? null,
		},
	};
}
