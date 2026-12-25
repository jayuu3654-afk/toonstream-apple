-- ToonStream+ PostgreSQL Schema (Lovable Cloud / Supabase)
-- Includes Auth Profiles, Watchlist, Continue Watching, Ratings, Comments, Reports, Requests & Avatar Storage.

create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_url text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles readable by authenticated users"
  on public.profiles for select using (true);

create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Watchlist
create table if not exists public.watchlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slug text not null,
  kind text not null check (kind in ('series', 'movie')),
  title text not null,
  poster text not null default '',
  year text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, slug, kind)
);

alter table public.watchlist enable row level security;

create policy "Watchlist owner select"
  on public.watchlist for select using (auth.uid() = user_id);
create policy "Watchlist owner insert"
  on public.watchlist for insert with check (auth.uid() = user_id);
create policy "Watchlist owner delete"
  on public.watchlist for delete using (auth.uid() = user_id);

-- 3. Continue Watching
create table if not exists public.continue_watching (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slug text not null,
  kind text not null check (kind in ('series', 'movie')),
  title text not null,
  poster text not null default '',
  season integer not null default 1,
  episode integer not null default 1,
  updated_at timestamptz not null default now(),
  unique (user_id, slug, kind)
);

alter table public.continue_watching enable row level security;

create policy "Continue owner all"
  on public.continue_watching for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. User Ratings
create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slug text not null,
  kind text not null check (kind in ('series', 'movie')),
  score integer not null check (score between 1 and 5),
  updated_at timestamptz not null default now(),
  unique (user_id, slug, kind)
);

alter table public.ratings enable row level security;

create policy "Ratings readable by everyone"
  on public.ratings for select using (true);
create policy "Ratings owner write"
  on public.ratings for insert with check (auth.uid() = user_id);
create policy "Ratings owner update"
  on public.ratings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 5. Comments
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  slug text not null,
  kind text not null check (kind in ('series', 'movie')),
  author_name text not null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

alter table public.comments enable row level security;

create policy "Comments readable by everyone"
  on public.comments for select using (true);
create policy "Comments authenticated insert"
  on public.comments for insert with check (auth.uid() = user_id);
create policy "Comments owner delete"
  on public.comments for delete using (auth.uid() = user_id);

-- 6. Broken Link Reports
create table if not exists public.dead_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  slug text not null,
  kind text not null check (kind in ('series', 'movie')),
  title text not null,
  server_label text not null default '',
  reason text not null,
  status text not null default 'open' check (status in ('open', 'fixed', 'ignored')),
  created_at timestamptz not null default now()
);

alter table public.dead_reports enable row level security;

create policy "Authenticated users submit reports"
  on public.dead_reports for insert with check (auth.uid() = user_id);
create policy "Users view own reports"
  on public.dead_reports for select using (auth.uid() = user_id);

-- 7. Content Requests
create table if not exists public.content_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  title text not null check (char_length(title) between 2 and 200),
  kind text not null check (kind in ('series', 'movie')),
  language text not null default '',
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'added', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.content_requests enable row level security;

create policy "Authenticated users submit requests"
  on public.content_requests for insert with check (auth.uid() = user_id);
create policy "Users view own requests"
  on public.content_requests for select using (auth.uid() = user_id);

-- 8. Storage bucket for avatars
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "Avatar images are publicly accessible"
  on storage.objects for select using (bucket_id = 'avatars');

create policy "Users can upload own avatar"
  on storage.objects for insert
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users can update own avatar"
  on storage.objects for update
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
