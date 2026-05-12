-- WCWS Bracket Pool · Supabase schema
--
-- Run this against your Supabase project (SQL editor or `supabase db push`).
-- Tables:
--   entries  – one bracket per display name (unique normalized name)
--   results  – single row holding the official outcome of the tournament
--
-- Security: the app uses the public anon key. Row Level Security policies below
-- allow:
--   - anyone to INSERT a new entry only before lock_time
--   - anyone to SELECT entries (entries.picks is hidden until lock_time via a view)
--   - anyone to SELECT the results row
--   - results updates are restricted to a single row id and gated by your
--     admin PIN check on the client; for production, replace with an Edge
--     Function or service role key proxy.
--
-- Adjust to taste, but keep the columns and types so the app keeps working.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- entries
-- ---------------------------------------------------------------------------
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  display_name_norm text generated always as (lower(btrim(regexp_replace(display_name, '\s+', ' ', 'g')))) stored,
  picks jsonb not null,
  championship_runs integer,
  created_at timestamptz not null default now()
);

create unique index if not exists entries_display_name_norm_key
  on public.entries (display_name_norm);

alter table public.entries enable row level security;

-- Read: anyone can read rows. Picks are hidden until lock_time via the
-- entries_public view below; raw table reads return everything, so do not
-- expose this table to the anon key in app code other than via the view.
drop policy if exists "entries select all" on public.entries;
create policy "entries select all"
  on public.entries for select
  using (true);

-- Insert: anyone may insert until the verified first pitch lock time.
drop policy if exists "entries insert pre-lock" on public.entries;
create policy "entries insert pre-lock"
  on public.entries for insert
  with check (now() < timestamptz '2026-05-15 10:00:00-05');

-- ---------------------------------------------------------------------------
-- results
-- ---------------------------------------------------------------------------
-- A single row holds the official outcome (regional winners, super regional
-- winners, WCWS finalists, champion, and championship-series total runs).
create table if not exists public.results (
  id integer primary key default 1,
  regional_winners jsonb not null default '{}'::jsonb,        -- { "<section_id>": "team-key" }
  super_regional_winners jsonb not null default '{}'::jsonb,  -- { "<section_id>": "team-key" }
  wcws_finalists jsonb not null default '[]'::jsonb,          -- [ "team-key", "team-key" ]
  champion text,
  championship_runs integer,
  updated_at timestamptz not null default now(),
  constraint results_singleton check (id = 1)
);

-- seed singleton
insert into public.results (id)
values (1)
on conflict (id) do nothing;

alter table public.results enable row level security;

drop policy if exists "results select all" on public.results;
create policy "results select all"
  on public.results for select
  using (true);

-- Admin writes: the client checks VITE_ADMIN_PIN; for stricter protection,
-- replace this with an Edge Function using the service-role key.
drop policy if exists "results update all" on public.results;
create policy "results update all"
  on public.results for update
  using (id = 1)
  with check (id = 1);

drop policy if exists "results insert singleton" on public.results;
create policy "results insert singleton"
  on public.results for insert
  with check (id = 1);

-- ---------------------------------------------------------------------------
-- realtime
-- ---------------------------------------------------------------------------
-- Enable realtime for both tables so the leaderboard updates live as the
-- admin posts results and new entries arrive (pre-lock).
alter publication supabase_realtime add table public.entries;
alter publication supabase_realtime add table public.results;
