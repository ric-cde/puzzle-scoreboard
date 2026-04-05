-- Generate a random 8-character alphanumeric invite code
create or replace function generate_invite_code()
returns text
language sql
security definer
set search_path = public
as $$
	select string_agg(
		substr('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', (random() * 61)::int + 1, 1),
		''
	)
	from generate_series(1, 8);
$$;

-- Create a league atomically: insert league, add owner as member, add default game.
-- Runs as security definer to bypass RLS ordering issues (the owner can't pass
-- the league SELECT policy until they exist in league_members).
create or replace function create_league(p_name text, p_game text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
	v_user_id uuid := auth.uid();
	v_league_id uuid;
	v_invite_code text;
	v_league jsonb;
begin
	if v_user_id is null then
		raise exception 'Not authenticated';
	end if;

	if p_name is null or length(trim(p_name)) = 0 then
		raise exception 'League name cannot be empty';
	end if;

	if length(p_name) > 50 then
		raise exception 'League name must be 50 characters or less';
	end if;

	-- Enforce owned-league limit
	if (select count(*) from leagues where owner_id = v_user_id) >= 5 then
		raise exception 'You can own at most 5 leagues';
	end if;

	-- Generate invite code
	select generate_invite_code() into v_invite_code;

	-- Create the league
	insert into leagues (name, owner_id, invite_code)
	values (p_name, v_user_id, v_invite_code)
	returning id into v_league_id;

	-- Add owner as member
	insert into league_members (league_id, user_id)
	values (v_league_id, v_user_id);

	-- Add default game
	insert into league_games (league_id, game)
	values (v_league_id, p_game);

	-- Return the league
	select to_jsonb(l) into v_league
	from leagues l where l.id = v_league_id;

	return v_league;
end;
$$;

-- Validate an invite code and check the league has capacity.
-- Returns the league_id on success, raises an exception on failure.
-- Used by the join-league flow to atomically validate before inserting a member.
create or replace function validate_invite_and_check_capacity(p_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	v_league_id uuid;
	v_max_members integer;
	v_current_count integer;
begin
	select id, max_members into v_league_id, v_max_members
	from leagues
	where invite_code = p_invite_code;

	if v_league_id is null then
		raise exception 'Invalid invite code';
	end if;

	-- Enforce joined-league limit for the calling user
	if (select count(*) from league_members where user_id = auth.uid()) >= 8 then
		raise exception 'You can join at most 8 leagues';
	end if;

	select count(*) into v_current_count
	from league_members
	where league_id = v_league_id;

	if v_current_count >= v_max_members then
		raise exception 'League is full';
	end if;

	return v_league_id;
end;
$$;
