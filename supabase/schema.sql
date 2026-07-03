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
--    Guarded so re-running this whole file is safe (Postgres has no
--    "add table if not exists" for publications).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'roadmaps'
  ) then
    alter publication supabase_realtime add table public.roadmaps;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Edit-mode password gate.
--
-- Switching from read-only View mode into Edit mode prompts for a password.
-- This is a friction gate to stop casual/accidental edits — NOT hard security
-- (a static SPA with a public anon key can't enforce write-locking; that needs
-- Supabase Auth + tightened RLS). Given that, the one job here is: never ship
-- the password to the client. So the hash lives in a table anon CANNOT read,
-- and verification happens server-side in a SECURITY DEFINER function that only
-- ever returns a boolean. The plaintext/hash never leaves Postgres.

-- Supabase installs pgcrypto into the `extensions` schema (not `public`), so
-- crypt()/gen_salt() are referenced via that schema below.
create extension if not exists pgcrypto with schema extensions;

-- Small key/value settings table. RLS is ON with NO policies, so the anon role
-- can neither read nor write it directly — only the definer function below can.
create table if not exists public.app_settings (
  key   text primary key,
  value text not null
);
alter table public.app_settings enable row level security;

-- Choose / change the edit password by running THIS statement (swap the string).
-- crypt(..., gen_salt('bf')) stores a bcrypt hash, never the plaintext.
insert into public.app_settings (key, value)
values ('edit_password_hash', extensions.crypt('MrSprint7950!', extensions.gen_salt('bf')))
on conflict (key) do update set value = excluded.value;

-- Returns true iff `candidate` matches the stored bcrypt hash. SECURITY DEFINER
-- lets it read app_settings past RLS; the caller only ever sees the boolean.
create or replace function public.verify_edit_password(candidate text)
returns boolean
language sql
security definer
-- Include `extensions` so crypt() resolves; explicit path also hardens the
-- SECURITY DEFINER function against search_path injection.
set search_path = public, extensions
as $$
  select exists (
    select 1 from public.app_settings
    where key = 'edit_password_hash'
      and value = crypt(candidate, value)
  );
$$;

-- The app calls this via supabase.rpc('verify_edit_password', ...) as anon.
grant execute on function public.verify_edit_password(text) to anon;
