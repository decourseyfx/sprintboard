-- SprintBoard shared-board schema.
-- Run this in Supabase → SQL Editor (once) to set up the single shared roadmap.
-- Access model: anyone with the public anon key (i.e. anyone with the app link)
-- can read and write the one shared board. No login.

-- 1. One row holds the entire roadmap as JSON.
create table if not exists public.roadmaps (
  id          text primary key,
  data        jsonb not null default '{"features":[]}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- 2. Seed the single shared row.
insert into public.roadmaps (id, data)
values ('main', '{"features":[]}')
on conflict (id) do nothing;

-- 3. Row-level security: open read + write for the anon (public) key.
--    Tighten these policies later if you add authentication.
alter table public.roadmaps enable row level security;

drop policy if exists "anon read"   on public.roadmaps;
drop policy if exists "anon insert" on public.roadmaps;
drop policy if exists "anon update" on public.roadmaps;

create policy "anon read"   on public.roadmaps for select to anon using (true);
create policy "anon insert" on public.roadmaps for insert to anon with check (true);
create policy "anon update" on public.roadmaps for update to anon using (true) with check (true);

-- 4. Broadcast changes over realtime so every client stays in sync.
alter publication supabase_realtime add table public.roadmaps;
