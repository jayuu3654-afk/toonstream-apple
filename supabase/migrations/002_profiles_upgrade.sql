-- Optional Migration 002: Sub-profiles (Personal / Kids + PIN hash) & Server Rules Overrides

create table if not exists public.viewer_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  is_kids boolean not null default false,
  pin_code text not null default '',
  created_at timestamptz not null default now()
);

alter table public.viewer_profiles enable row level security;

create policy "Viewer profiles owner all"
  on public.viewer_profiles for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.server_overrides (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  old_url text not null default '',
  new_url text not null default '',
  sort_order integer not null default 10,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.server_overrides enable row level security;

create policy "Server overrides readable by all"
  on public.server_overrides for select using (true);
