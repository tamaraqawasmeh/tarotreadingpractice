-- Holistic Tarot trainer: accounts and journal storage.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste → Run.
-- Every table has row-level security, so each signed-in person can only
-- read and write their own rows. The app only ever uses the public anon key.

-- progress, flashcards, exam history, preferences, game scores
create table if not exists public.user_state (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  stats      jsonb not null default '{}'::jsonb,
  leitner    jsonb not null default '{}'::jsonb,
  prefs      jsonb not null default '{}'::jsonb,
  exams      jsonb not null default '[]'::jsonb,
  games      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- one daily pull per day: the card, morning reading, evening reflection, learnings
create table if not exists public.journal_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day         date not null,
  card_id     text not null,
  orientation text not null check (orientation in ('u', 'r')),
  morning     text not null default '',
  evening     text not null default '',
  learnings   text not null default '',
  revealed    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, day)
);

-- saved spread readings
create table if not exists public.readings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id  bigint not null,            -- the reading's timestamp in the app
  spread     text not null,
  question   text not null default '',
  cards      jsonb not null,             -- [[card_id, 'u'|'r'], ...] in position order
  notes      jsonb not null default '[]'::jsonb,
  story      text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, client_id)
);

alter table public.user_state      enable row level security;
alter table public.journal_entries enable row level security;
alter table public.readings        enable row level security;

drop policy if exists "own state"    on public.user_state;
drop policy if exists "own journal"  on public.journal_entries;
drop policy if exists "own readings" on public.readings;
create policy "own state"    on public.user_state      for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own journal"  on public.journal_entries for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own readings" on public.readings        for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create index if not exists journal_entries_user_day on public.journal_entries (user_id, day desc);
create index if not exists readings_user_client     on public.readings (user_id, client_id desc);
