import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

// Load .env.local without extra deps
const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
    }
  }
}

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.error("Missing DATABASE_URL in environment or .env.local");
  process.exit(1);
}

const sql = neon(url);

const statements = [
  `create table if not exists public.app_settings (
    id smallint primary key default 1 check (id = 1),
    event_title text not null default 'Inglobe New Year Party — Zoo Costume Award',
    voting_status text not null default 'preparing'
      check (voting_status in ('preparing', 'open', 'closed')),
    stage_mode text not null default 'standby'
      check (stage_mode in ('standby', 'reveal', 'summary')),
    stage_revealed_count int not null default 0
      check (stage_revealed_count >= 0 and stage_revealed_count <= 10),
    updated_at timestamptz not null default now()
  )`,
  `insert into public.app_settings (id) values (1) on conflict (id) do nothing`,
  `create table if not exists public.contestants (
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
  )`,
  `create index if not exists contestants_active_photo_idx
    on public.contestants (number)
    where is_active = true and photo_url is not null`,
  `create table if not exists public.voters (
    id bigint generated always as identity primary key,
    code text not null unique,
    label text not null,
    role text not null default 'voter' check (role in ('voter', 'executive')),
    vote_weight int not null default 1 check (vote_weight >= 1),
    created_at timestamptz not null default now()
  )`,
  `create table if not exists public.votes (
    voter_id bigint primary key references public.voters(id) on delete cascade,
    contestant_id bigint not null references public.contestants(id) on delete cascade,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  `create index if not exists votes_contestant_id_idx on public.votes (contestant_id)`,
  `create or replace function public.upsert_vote(p_voter_code text, p_contestant_id bigint)
  returns table (contestant_id bigint, contestant_number int, changed boolean)
  language plpgsql
  as $$
  declare
    v_status text;
    v_voter public.voters%rowtype;
    v_contestant public.contestants%rowtype;
    v_prev_contestant_id bigint;
  begin
    select voting_status into v_status from public.app_settings where id = 1;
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
  $$`,
  `create or replace function public.revoke_vote(p_voter_code text)
  returns boolean
  language plpgsql
  as $$
  declare
    v_status text;
    v_voter_id bigint;
  begin
    select voting_status into v_status from public.app_settings where id = 1;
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
  $$`,
];

for (const stmt of statements) {
  await sql.query(stmt);
}

const seedSql = fs.readFileSync(
  path.join(process.cwd(), "supabase", "seed_contestants.sql"),
  "utf8"
);
await sql.query(seedSql);

const countRows = await sql`select count(*)::int as total from public.contestants`;
console.log(`DB schema ready. Contestants seeded: ${countRows[0].total}`);
