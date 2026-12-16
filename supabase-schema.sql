-- Alfredo Games Supabase schema
-- Run this in Supabase SQL Editor. Then follow README.md to promote the first owner.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null default 'Player' check (char_length(username) between 2 and 24),
  role text not null default 'member' check (role in ('member','tester','contributor','moderator','admin','owner')),
  tag text,
  created_at timestamptz not null default now()
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  category text not null default 'Other',
  description text not null default '',
  url text not null,
  emoji text not null default '🎮',
  is_active boolean not null default true,
  featured boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.game_votes (
  game_id uuid references public.games(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  value smallint not null check (value in (-1,1)),
  created_at timestamptz not null default now(),
  primary key (game_id,user_id)
);

create table if not exists public.game_comments (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.is_staff(minimum_role text default 'moderator')
returns boolean language sql stable security definer set search_path=public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and case minimum_role
        when 'admin' then p.role in ('owner','admin')
        when 'moderator' then p.role in ('owner','admin','moderator')
        else p.role = 'owner'
      end
  );
$$;

create or replace function public.owner_set_member_role(target_user_id uuid, new_role text, new_tag text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and role='owner') then
    raise exception 'Only the owner can change roles.';
  end if;
  if new_role not in ('member','tester','contributor','moderator','admin') then
    raise exception 'Invalid role.';
  end if;
  update public.profiles set role=new_role, tag=nullif(left(new_tag,24),'') where id=target_user_id;
  if not found then raise exception 'User profile not found.'; end if;
end;
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,username) values
  (new.id, coalesce(nullif(split_part(new.email,'@',1),''),'Player'));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.game_votes enable row level security;
alter table public.game_comments enable row level security;
alter table public.chat_messages enable row level security;

-- Profiles are readable for displaying names/tags; users can only edit their username.
drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select using (true);
drop policy if exists "profile owner updates username" on public.profiles;
create policy "profile owner updates username" on public.profiles for update using (auth.uid()=id) with check (auth.uid()=id);

drop policy if exists "active games readable" on public.games;
create policy "active games readable" on public.games for select using (is_active=true or public.is_staff('admin'));
drop policy if exists "admins manage games" on public.games;
create policy "admins manage games" on public.games for all using (public.is_staff('admin')) with check (public.is_staff('admin'));

drop policy if exists "votes readable" on public.game_votes;
create policy "votes readable" on public.game_votes for select using (true);
drop policy if exists "users manage own votes" on public.game_votes;
create policy "users manage own votes" on public.game_votes for insert with check (auth.uid()=user_id);
create policy "users update own votes" on public.game_votes for update using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy "users delete own votes" on public.game_votes for delete using (auth.uid()=user_id);

drop policy if exists "visible comments readable" on public.game_comments;
create policy "visible comments readable" on public.game_comments for select using (is_hidden=false or public.is_staff('moderator'));
drop policy if exists "signed-in users comment" on public.game_comments;
create policy "signed-in users comment" on public.game_comments for insert with check (auth.uid()=user_id);
drop policy if exists "moderators hide comments" on public.game_comments;
create policy "moderators hide comments" on public.game_comments for update using (public.is_staff('moderator')) with check (public.is_staff('moderator'));

drop policy if exists "visible chat readable" on public.chat_messages;
create policy "visible chat readable" on public.chat_messages for select using (is_hidden=false or public.is_staff('moderator'));
drop policy if exists "signed-in users chat" on public.chat_messages;
create policy "signed-in users chat" on public.chat_messages for insert with check (auth.uid()=user_id);
drop policy if exists "moderators hide chat" on public.chat_messages;
create policy "moderators hide chat" on public.chat_messages for update using (public.is_staff('moderator')) with check (public.is_staff('moderator'));

-- Public read access to active games and public community content.
grant usage on schema public to anon, authenticated;
grant select on public.games, public.profiles, public.game_votes, public.game_comments, public.chat_messages to anon, authenticated;
grant insert, update, delete on public.game_votes to authenticated;
grant insert on public.game_comments, public.chat_messages to authenticated;
grant update on public.game_comments, public.chat_messages to authenticated;
grant insert, update, delete on public.games to authenticated;
revoke update on public.profiles from authenticated;
grant update (username) on public.profiles to authenticated;
grant execute on function public.is_staff(text) to anon, authenticated;
grant execute on function public.owner_set_member_role(uuid,text,text) to authenticated;

-- NOTE: Configure Supabase Auth -> URL Configuration:
-- Site URL: https://alfredo-games.github.io
-- Redirect URL: https://alfredo-games.github.io/games/
