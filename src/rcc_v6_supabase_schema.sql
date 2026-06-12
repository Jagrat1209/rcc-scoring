-- RCC Scoring V6 Supabase schema
-- Run this once in Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.rcc_matches (
  id uuid primary key default gen_random_uuid(),
  app_match_id text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  match_name text not null,
  match_size integer not null check (match_size between 4 and 8),
  match_label text not null,
  format text,
  status text not null default 'live',
  result text,
  summary text,
  match_json jsonb not null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rcc_player_match_stats (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.rcc_matches(id) on delete cascade,
  app_match_id text not null,
  created_by uuid references auth.users(id) on delete set null,
  player_name text not null,
  player_name_key text not null,
  match_size integer not null check (match_size between 4 and 8),
  match_label text not null,
  matches_played integer not null default 1,
  runs integer not null default 0,
  balls integer not null default 0,
  fours integer not null default 0,
  sixes integer not null default 0,
  innings_batted integer not null default 0,
  outs integer not null default 0,
  not_outs integer not null default 0,
  bowling_balls integer not null default 0,
  bowling_runs integer not null default 0,
  wickets integer not null default 0,
  wides integer not null default 0,
  no_balls integer not null default 0,
  fielding_dismissals integer not null default 0,
  performance_score numeric not null default 0,
  created_at timestamptz not null default now(),
  unique(match_id, player_name_key)
);

create index if not exists rcc_player_stats_player_idx
  on public.rcc_player_match_stats(player_name_key);

create index if not exists rcc_player_stats_size_idx
  on public.rcc_player_match_stats(match_size);

create or replace function public.rcc_set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists rcc_matches_set_updated_at on public.rcc_matches;
create trigger rcc_matches_set_updated_at
before update on public.rcc_matches
for each row execute function public.rcc_set_updated_at();

alter table public.rcc_matches enable row level security;
alter table public.rcc_player_match_stats enable row level security;

-- Anyone with the public link can view saved matches and player stats.
drop policy if exists "Public can read RCC matches" on public.rcc_matches;
create policy "Public can read RCC matches"
on public.rcc_matches for select
using (true);

drop policy if exists "Public can read RCC player stats" on public.rcc_player_match_stats;
create policy "Public can read RCC player stats"
on public.rcc_player_match_stats for select
using (true);

-- Only signed-in scorers can create/update/delete their own saved data.
drop policy if exists "Signed in users can insert own RCC matches" on public.rcc_matches;
create policy "Signed in users can insert own RCC matches"
on public.rcc_matches for insert
to authenticated
with check (created_by = auth.uid());

drop policy if exists "Signed in users can update own RCC matches" on public.rcc_matches;
create policy "Signed in users can update own RCC matches"
on public.rcc_matches for update
to authenticated
using (created_by = auth.uid())
with check (created_by = auth.uid());

drop policy if exists "Signed in users can insert own RCC stats" on public.rcc_player_match_stats;
create policy "Signed in users can insert own RCC stats"
on public.rcc_player_match_stats for insert
to authenticated
with check (created_by = auth.uid());

drop policy if exists "Signed in users can delete own RCC stats" on public.rcc_player_match_stats;
create policy "Signed in users can delete own RCC stats"
on public.rcc_player_match_stats for delete
to authenticated
using (created_by = auth.uid());
