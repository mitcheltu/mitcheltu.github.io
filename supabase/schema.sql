-- Community chess game schema. Run in the Supabase SQL editor.
create table if not exists games (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'active',     -- 'active' | 'finished'
  result text,                               -- 'checkmate' | 'stalemate' | 'draw' (when finished)
  current_fen text not null,
  ply_count int not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists moves (
  id bigint generated always as identity primary key,
  game_id uuid not null references games(id) on delete cascade,
  ply int not null,
  san text not null,
  uci text not null,
  fen_after text not null,
  player_name text not null,
  created_at timestamptz not null default now(),
  unique (game_id, ply)                       -- optimistic lock: one move per ply
);

create index if not exists moves_game_idx on moves(game_id, ply);
create index if not exists games_active_idx on games(status, started_at desc);
