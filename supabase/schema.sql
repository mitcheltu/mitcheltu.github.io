-- Supabase schema. Run in the Supabase SQL editor.
--
-- The `games` and `moves` tables were dropped on 2026-08-22 with the community
-- chess game. A match against the engine is played entirely in the browser and
-- reaches the server only as a leaderboard submission, which `scores` holds.
-- Existing deployments still carrying those tables can drop them by hand:
--
--   drop table if exists moves;
--   drop table if exists games;

-- ---------------------------------------------------------------------------
-- Contribution substrate (worn paths + leaderboards), added 2026-08-19.
-- ---------------------------------------------------------------------------

-- Worn paths. The whole world's wear is ONE row holding a base64 grid, not a
-- row per cell: 128x128 = 16,384 cells would otherwise mean a 16k-row upsert on
-- every flush and a table that grows without bound. As a blob it is one read
-- and one write, and the payload is small enough to send whole.
create table if not exists world_grids (
  id text primary key,                       -- 'worn-paths'
  data text not null,                        -- base64 of GRID_SIZE^2 bytes
  updated_at timestamptz not null default now()
);

-- Leaderboards. Every attempt is stored; ranking and trimming happen on read,
-- so a single bad entry can be audited and deleted rather than the board only
-- ever being visible pre-trimmed.
create table if not exists scores (
  id bigint generated always as identity primary key,
  board text not null,                       -- 'dash-100m' | 'biggest-catch'
  name text not null,                        -- already passed through lib/nameFilter
  score double precision not null,           -- already bounds-checked server-side
  created_at timestamptz not null default now()
);

-- Serves the top-N query for both ascending (times) and descending (sizes)
-- boards; Postgres can scan either direction on a btree index.
create index if not exists scores_board_idx on scores(board, score, created_at);

-- Same posture as games/moves: RLS on, no policies. Only the server's
-- service-role key touches these, and it bypasses RLS.
alter table world_grids enable row level security;
alter table scores enable row level security;

-- Owner purge, for when someone gets something past the filter. Deleting the
-- grid row is enough — the app treats a missing or malformed grid as "nobody
-- has walked here yet" rather than erroring.
--   delete from scores where board = 'dash-100m';
--   delete from scores where id = <the offending row>;
--   delete from world_grids where id = 'worn-paths';

-- Public visitor whiteboard. Only the server can read/write via service role.
create table if not exists visitor_thoughts (
  id uuid primary key,
  initials text not null check (initials ~ '^[A-Z]{2}$'),
  message text not null check (char_length(message) between 1 and 240),
  rating integer not null check (rating between 1 and 5),
  color text not null check (color in ('yellow','pink','blue','green')),
  "createdAt" timestamptz not null default now()
);
create index if not exists visitor_thoughts_created_idx on visitor_thoughts ("createdAt" desc);
alter table visitor_thoughts enable row level security;
