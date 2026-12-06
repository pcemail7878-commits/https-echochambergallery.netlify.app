-- Run once in the Supabase SQL Editor to enable public picture likes/comments
-- and creator profiles. No email address or exact age is stored in profiles.

create table if not exists public.echo_picture_likes (
  picture_key text not null check (char_length(picture_key) between 1 and 240),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (picture_key, user_id)
);

alter table public.echo_picture_likes enable row level security;
grant select on public.echo_picture_likes to anon, authenticated;
grant insert, delete on public.echo_picture_likes to authenticated;
drop policy if exists "Anyone can read picture likes" on public.echo_picture_likes;
create policy "Anyone can read picture likes" on public.echo_picture_likes
  for select to anon, authenticated using (true);
drop policy if exists "Creators like pictures as themselves" on public.echo_picture_likes;
create policy "Creators like pictures as themselves" on public.echo_picture_likes
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Creators remove their own picture likes" on public.echo_picture_likes;
create policy "Creators remove their own picture likes" on public.echo_picture_likes
  for delete to authenticated using (user_id = (select auth.uid()));

create table if not exists public.echo_picture_comments (
  id uuid primary key default gen_random_uuid(),
  picture_key text not null check (char_length(picture_key) between 1 and 240),
  user_id uuid not null references auth.users(id) on delete cascade,
  creator_name text not null check (char_length(creator_name) between 1 and 40),
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists echo_picture_comments_picture_created_idx
  on public.echo_picture_comments (picture_key, created_at asc);
alter table public.echo_picture_comments enable row level security;
grant select on public.echo_picture_comments to anon, authenticated;
grant insert, delete on public.echo_picture_comments to authenticated;
drop policy if exists "Anyone can read picture comments" on public.echo_picture_comments;
create policy "Anyone can read picture comments" on public.echo_picture_comments
  for select to anon, authenticated using (true);
drop policy if exists "Signed-in creators add their own comments" on public.echo_picture_comments;
create policy "Signed-in creators add their own comments" on public.echo_picture_comments
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Creators remove their own comments" on public.echo_picture_comments;
create policy "Creators remove their own comments" on public.echo_picture_comments
  for delete to authenticated using (user_id = (select auth.uid()));

create table if not exists public.echo_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Creator' check (char_length(display_name) between 1 and 40),
  bio text not null default '' check (char_length(bio) <= 240),
  interests text not null default '' check (char_length(interests) <= 120),
  avatar_path text,
  updated_at timestamptz not null default now()
);

alter table public.echo_profiles enable row level security;
grant select on public.echo_profiles to anon, authenticated;
grant insert, update on public.echo_profiles to authenticated;
drop policy if exists "Anyone can read public creator profiles" on public.echo_profiles;
create policy "Anyone can read public creator profiles" on public.echo_profiles
  for select to anon, authenticated using (true);
drop policy if exists "Creators create their own profile" on public.echo_profiles;
create policy "Creators create their own profile" on public.echo_profiles
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Creators update their own profile" on public.echo_profiles;
create policy "Creators update their own profile" on public.echo_profiles
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('echo-avatars', 'echo-avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can view Echo Chamber profile pictures" on storage.objects;
create policy "Anyone can view Echo Chamber profile pictures" on storage.objects
  for select to anon, authenticated using (bucket_id = 'echo-avatars');
drop policy if exists "Creators upload their own profile pictures" on storage.objects;
create policy "Creators upload their own profile pictures" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'echo-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "Creators update their own profile pictures" on storage.objects;
create policy "Creators update their own profile pictures" on storage.objects
  for update to authenticated using (
    bucket_id = 'echo-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
  ) with check (
    bucket_id = 'echo-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "Creators remove their own profile pictures" on storage.objects;
create policy "Creators remove their own profile pictures" on storage.objects
  for delete to authenticated using (
    bucket_id = 'echo-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
