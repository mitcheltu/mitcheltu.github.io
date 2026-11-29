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

-- ---------------------------------------------------------------------------
-- Browser access, added 2026-11-27.
--
-- The site is a static export on GitHub Pages: there is no server, so the
-- browser talks to Supabase directly with the publishable (anon) key. That key
-- can do only what the policies below allow:
--   * mail   — anyone may send a letter; nobody but you (the dashboard / the
--              service-role key) can read one.
--   * scores — anyone may read the boards and post a score inside the bounds.
-- Run this whole block once in the SQL editor. It is safe to run again.
-- ---------------------------------------------------------------------------

-- Letters from the mailbox in the world: a message, and who it is from.
create table if not exists mail (
  id bigint generated always as identity primary key,
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);
create index if not exists mail_created_idx on mail (created_at desc);
alter table mail enable row level security;
-- A table made by an earlier version of this file had an optional reply-to
-- field and an optional name. Bring it in line (old unsigned letters keep '?').
alter table mail drop column if exists contact;
update mail set name = '?' where name is null or btrim(name) = '';
alter table mail alter column name set not null;

-- The evidence that came with a score (strides, or the chess game), for auditing.
alter table scores add column if not exists meta jsonb;

-- Database-side bounds, matching src/lib/leaderboard.ts.
alter table scores drop constraint if exists scores_valid;
alter table scores add constraint scores_valid check (
  char_length(btrim(name)) between 1 and 24 and (
    (board = 'dash-100m' and score between 6 and 120) or
    (board = 'biggest-catch' and score between 4 and 48) or
    (board = 'beat-the-engine' and score in (1, 2, 3))
  )
);

grant usage on schema public to anon;
grant insert (message, name) on mail to anon;
grant select (board, name, score, created_at) on scores to anon;
grant insert (board, name, score, meta) on scores to anon;

drop policy if exists "anyone can send a letter" on mail;
create policy "anyone can send a letter" on mail for insert to anon with check (true);
drop policy if exists "anyone can read the boards" on scores;
create policy "anyone can read the boards" on scores for select to anon using (true);
drop policy if exists "anyone can post a score" on scores;
create policy "anyone can post a score" on scores for insert to anon with check (true);

-- A brake on floods: past a burst of rows in ten minutes, refuse more for a while.
create or replace function refuse_floods() returns trigger language plpgsql security definer set search_path = public as $$
declare recent int;
begin
  if tg_table_name = 'mail' then
    select count(*) into recent from mail where created_at > now() - interval '10 minutes';
    if recent >= 30 then raise exception 'too many letters, try again later'; end if;
  else
    select count(*) into recent from scores where created_at > now() - interval '10 minutes';
    if recent >= 120 then raise exception 'too many scores, try again later'; end if;
  end if;
  return new;
end $$;
drop trigger if exists mail_floods on mail;
create trigger mail_floods before insert on mail for each row execute function refuse_floods();
drop trigger if exists scores_floods on scores;
create trigger scores_floods before insert on scores for each row execute function refuse_floods();

-- Reading your mail: in the dashboard's Table Editor, or
--   select created_at, name as "from", message from mail order by created_at desc;
