begin;

create table if not exists public.skillstep_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text,
 language text not null default 'ar' check (language in ('ar','en')),
 created_at timestamptz not null default now()
);

create table if not exists public.skillstep_user_state (
 user_id uuid primary key references auth.users(id) on delete cascade,
 learning_data jsonb not null default '{}'::jsonb check (jsonb_typeof(learning_data) = 'object'),
 updated_at timestamptz not null default now()
);

create table if not exists public.skillstep_shared_paths (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null,
 description text,
 path_data jsonb not null default '{}'::jsonb,
 is_public boolean not null default false,
 created_at timestamptz not null default now()
);

alter table public.skillstep_profiles enable row level security;
alter table public.skillstep_user_state enable row level security;
alter table public.skillstep_shared_paths enable row level security;

drop policy if exists "Own profile" on public.skillstep_profiles;
create policy "Own profile" on public.skillstep_profiles for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Own learning data" on public.skillstep_user_state;
create policy "Own learning data" on public.skillstep_user_state for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Own paths" on public.skillstep_shared_paths;
create policy "Own paths" on public.skillstep_shared_paths for all to authenticated
 using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

drop policy if exists "Read published paths" on public.skillstep_shared_paths;
create policy "Read published paths" on public.skillstep_shared_paths for select to authenticated
 using (is_public = true);

revoke all on public.skillstep_profiles,public.skillstep_user_state,public.skillstep_shared_paths from anon;
grant select,insert,update,delete on public.skillstep_profiles,public.skillstep_user_state,public.skillstep_shared_paths to authenticated;
commit;
