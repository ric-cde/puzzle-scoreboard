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

	select count(*) into v_current_count
	from league_members
	where league_id = v_league_id;

	if v_current_count >= v_max_members then
		raise exception 'League is full';
	end if;

	return v_league_id;
end;
$$;
