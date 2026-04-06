create table solves (
	id uuid primary key default gen_random_uuid(),
	user_id uuid references auth.users(id) not null,
	puzzle_id text not null,
	game text not null,
	print_date date not null,
	solve_time_seconds integer not null,
	aids_used text[] not null default '{}',
	metrics jsonb not null default '{}',
	solved_same_day boolean not null default false,
	source text not null default 'auto',
	solved_at timestamptz not null,
	created_at timestamptz not null default now(),
	unique(user_id, game, puzzle_id),
	constraint chk_solve_time check (solve_time_seconds >= 1 and solve_time_seconds <= 3600),
	constraint chk_source check (source in ('auto', 'manual'))
);

create table leagues (
	id uuid primary key default gen_random_uuid(),
	name text not null,
	owner_id uuid references auth.users(id) not null,
	invite_code text unique not null,
	max_members integer not null default 30,
	created_at timestamptz not null default now()
);

create table league_games (
	league_id uuid references leagues(id) on delete cascade not null,
	game text not null,
	added_at timestamptz not null default now(),
	primary key (league_id, game)
);

create table league_members (
	league_id uuid references leagues(id) on delete cascade not null,
	user_id uuid references auth.users(id) not null,
	nickname text,
	joined_at timestamptz not null default now(),
	primary key (league_id, user_id),
	constraint chk_nickname_length check (nickname is null or (length(trim(nickname)) >= 1 and length(nickname) <= 30))
);

create table user_games (
	user_id uuid references auth.users(id) not null,
	game text not null,
	subscribed_at timestamptz not null default now(),
	primary key (user_id, game)
);

create index idx_solves_user_game on solves(user_id, game);
create index idx_solves_game_date on solves(game, print_date);
create index idx_league_members_user on league_members(user_id);
create index idx_leagues_owner on leagues(owner_id);
create index idx_user_games_user on user_games(user_id);
