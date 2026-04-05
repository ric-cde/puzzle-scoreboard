-- Enable RLS on all tables
alter table solves enable row level security;
alter table leagues enable row level security;
alter table league_games enable row level security;
alter table league_members enable row level security;
alter table user_games enable row level security;

-- Helper functions (security definer = run as DB owner, bypassing RLS).
-- Required because a policy on table X cannot subquery table X without
-- triggering infinite recursion. Each function exposes only a single boolean.

create or replace function is_league_member(p_league_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
	select exists (
		select 1 from league_members
		where league_id = p_league_id
		and user_id = auth.uid()
	);
$$;

create or replace function is_league_owner(p_league_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
	select exists (
		select 1 from leagues
		where id = p_league_id
		and owner_id = auth.uid()
	);
$$;

-- Can the current user see another user's solve for a given game?
-- True if they share at least one league that includes that game.
create or replace function share_league_for_game(p_other_user_id uuid, p_game text)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
	select exists (
		select 1
		from league_members my_m
		join league_members their_m on my_m.league_id = their_m.league_id
		join league_games lg
			on lg.league_id = my_m.league_id
			and lg.game = p_game
		where my_m.user_id = auth.uid()
		and their_m.user_id = p_other_user_id
	);
$$;

-- solves: insert own rows only
create policy "Users can insert own solves"
	on solves for insert
	with check (auth.uid() = user_id);

-- solves: select own rows, or rows from users who share a league for that game
create policy "Users can view own and co-league-member solves"
	on solves for select
	using (
		auth.uid() = user_id
		or share_league_for_game(user_id, game)
	);

-- leagues: anyone authenticated can create a league (they become owner)
create policy "Users can create leagues"
	on leagues for insert
	with check (auth.uid() = owner_id);

-- leagues: visible to members and owner.
-- The owner policy is needed because PostgREST wraps INSERT ... RETURNING in
-- a CTE whose outer SELECT checks the SELECT policy. Without it, creating a
-- league fails before the owner is added to league_members. (See #7289.)
create policy "Members can view their leagues"
	on leagues for select
	using (is_league_member(id));

create policy "Owners can view own leagues"
	on leagues for select
	using (auth.uid() = owner_id);

-- leagues: owner can update (e.g. transfer ownership, rename)
create policy "Owners can update their leagues"
	on leagues for update
	using (auth.uid() = owner_id);

-- leagues: owner can delete (cascades to league_games and league_members)
create policy "Owners can delete their leagues"
	on leagues for delete
	using (auth.uid() = owner_id);

-- league_games: owner can add games
create policy "Owners can add games to leagues"
	on league_games for insert
	with check (is_league_owner(league_id));

-- league_games: owner can remove games
create policy "Owners can remove games from leagues"
	on league_games for delete
	using (is_league_owner(league_id));

-- league_games: members can see what games a league has
create policy "Members can view league games"
	on league_games for select
	using (is_league_member(league_id));

-- league_members: self-join with valid invite code (capacity enforced in app via
-- validate_invite_and_check_capacity), or owner can add members directly
create policy "Users can join leagues"
	on league_members for insert
	with check (
		auth.uid() = user_id
		or is_league_owner(league_id)
	);

-- league_members: members can see other members in their leagues
create policy "Members can view co-members"
	on league_members for select
	using (is_league_member(league_id));

-- league_members: members can update their own row (e.g. setting nickname)
create policy "Members can update own membership"
	on league_members for update
	using (auth.uid() = user_id)
	with check (auth.uid() = user_id);

-- league_members: member can leave, or owner can remove a member
create policy "Members can leave or owners can remove"
	on league_members for delete
	using (
		auth.uid() = user_id
		or is_league_owner(league_id)
	);

-- user_games: users manage their own subscriptions only
create policy "Users can subscribe to games"
	on user_games for insert
	with check (auth.uid() = user_id);

create policy "Users can view own subscriptions"
	on user_games for select
	using (auth.uid() = user_id);

create policy "Users can unsubscribe from games"
	on user_games for delete
	using (auth.uid() = user_id);
