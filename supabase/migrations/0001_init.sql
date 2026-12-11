-- New Year Zoo Costume Voting Schema
-- Run in Supabase SQL Editor (public schema)

create table if not exists public.app_settings (
  id smallint primary key default 1 check (id = 1),
  event_title text not null default 'New Year Zoo Costume Award',
  voting_status text not null default 'preparing'
    check (voting_status in ('preparing', 'open', 'closed')),
  stage_mode text not null default 'standby'
    check (stage_mode in ('standby', 'reveal', 'summary')),
  stage_revealed_count int not null default 0
    check (stage_revealed_count >= 0 and stage_revealed_count <= 10),
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.contestants (
  id bigint generated always as identity primary key,
  number int not null unique check (number >= 1),
  employee_code text,
  nickname text,
  prefix text,
  full_name text not null,
  costume_name text,
  photo_url text,
  photo_path text,
  tie_break_priority int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists contestants_active_photo_idx
  on public.contestants (number)
  where is_active = true and photo_url is not null;

create table if not exists public.voters (
  id bigint generated always as identity primary key,
  code text not null unique,
  label text not null,
  role text not null default 'voter' check (role in ('voter', 'executive')),
  vote_weight int not null default 1 check (vote_weight >= 1),
  created_at timestamptz not null default now()
);

create table if not exists public.votes (
  voter_id bigint primary key references public.voters(id) on delete cascade,
  contestant_id bigint not null references public.contestants(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists votes_contestant_id_idx on public.votes (contestant_id);

-- Strict RLS: deny all direct anon/authenticated access; app accesses DB exclusively via server service_role
alter table public.app_settings enable row level security;
alter table public.contestants enable row level security;
alter table public.voters enable row level security;
alter table public.votes enable row level security;

-- Atomic vote / change vote while voting is open
create or replace function public.upsert_vote(p_voter_code text, p_contestant_id bigint)
returns table (contestant_id bigint, contestant_number int, changed boolean)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_status text;
  v_voter public.voters%rowtype;
  v_contestant public.contestants%rowtype;
  v_prev_contestant_id bigint;
begin
  select voting_status into v_status
    from public.app_settings
    where id = 1;

  if v_status <> 'open' then
    raise exception 'VOTING_CLOSED';
  end if;

  select * into v_voter
    from public.voters
    where code = upper(trim(p_voter_code))
    for update;

  if not found then
    raise exception 'INVALID_CODE';
  end if;

  select * into v_contestant
    from public.contestants
    where id = p_contestant_id
      and is_active = true
      and photo_url is not null;

  if not found then
    raise exception 'CONTESTANT_NOT_AVAILABLE';
  end if;

  select v.contestant_id into v_prev_contestant_id
    from public.votes v
    where v.voter_id = v_voter.id;

  insert into public.votes (voter_id, contestant_id)
  values (v_voter.id, v_contestant.id)
  on conflict (voter_id) do update
    set contestant_id = excluded.contestant_id,
        updated_at = now();

  return query
    select v_contestant.id,
           v_contestant.number,
           (v_prev_contestant_id is not null and v_prev_contestant_id <> v_contestant.id);
end;
$$;

-- Atomic revoke vote while voting is open
create or replace function public.revoke_vote(p_voter_code text)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_status text;
  v_voter_id bigint;
begin
  select voting_status into v_status
    from public.app_settings
    where id = 1;

  if v_status <> 'open' then
    raise exception 'VOTING_CLOSED';
  end if;

  select id into v_voter_id
    from public.voters
    where code = upper(trim(p_voter_code))
    for update;

  if not found then
    raise exception 'INVALID_CODE';
  end if;

  delete from public.votes where voter_id = v_voter_id;
  return found;
end;
$$;

revoke all on function public.upsert_vote(text, bigint) from public, anon, authenticated;
revoke all on function public.revoke_vote(text) from public, anon, authenticated;
grant execute on function public.upsert_vote(text, bigint) to service_role;
grant execute on function public.revoke_vote(text) to service_role;

-- Public-read storage bucket for contestant photos (uploads via server service_role only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('zoo-photos', 'zoo-photos', true, 2097152, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do nothing;
