-- 进山（需求单 2026-12-31 第 11 节）：出门、包、记号、信、物件留言。
-- 只追加；少数格子「只写一次」，写过就锁。时间一律数据库自己落，不信客户端。
create table if not exists public.outing_trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  zone text not null check (zone in ('foot','trees','snow')),
  weather text not null,
  night boolean not null default false,
  minutes numeric not null check (minutes > 0),
  went_at timestamptz not null default now(),
  home_at timestamptz not null default now(),
  is_empty boolean not null,
  note text check (char_length(note) <= 200),
  tied_at timestamptz
);
create index if not exists outing_trips_user on public.outing_trips (user_id, went_at desc);

create table if not exists public.outing_packs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trip_id uuid not null unique references public.outing_trips(id),
  home_at timestamptz not null,
  strip text check (char_length(strip) <= 40),
  contents jsonb not null,
  opened_at timestamptz,
  told_at timestamptz
);
create index if not exists outing_packs_user on public.outing_packs (user_id, home_at desc);

create table if not exists public.outing_marks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  zone text check (zone in ('foot','trees','snow')),          -- 空＝随便哪儿
  body text not null default '' check (char_length(body) <= 100),
  image text check (image is null or (image like 'data:image/%' and char_length(image) <= 600000)),
  placed_at timestamptz not null default now(),
  met_at timestamptz,
  met_trip uuid references public.outing_trips(id),
  check (body <> '' or image is not null)
);
create index if not exists outing_marks_user on public.outing_marks (user_id, met_at, placed_at);

create table if not exists public.outing_letters (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 6000),
  written_at timestamptz not null default now(),
  read_at timestamptz,
  reply text check (char_length(reply) <= 2000),
  replied_at timestamptz,
  told_at timestamptz
);
create index if not exists outing_letters_user on public.outing_letters (user_id, written_at desc);

create table if not exists public.outing_item_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item text not null,
  body text not null check (char_length(body) between 1 and 40),
  written_at timestamptz not null default now(),
  told_at timestamptz
);

-- 只写一次：参数里点名的格子从空写成有，写过就锁；没点名的一律不许动。
create or replace function public.outing_once() returns trigger language plpgsql as $$
declare c text; o jsonb := to_jsonb(old); n jsonb := to_jsonb(new);
begin
  foreach c in array tg_argv loop
    if o->>c is not null and n->c is distinct from o->c then raise exception '写过的格子不许再改：%', c; end if;
  end loop;
  if (n - tg_argv) is distinct from (o - tg_argv) then raise exception '这一格不许改'; end if;
  -- 时间戳只看「有没有」，几点由数据库说了算
  foreach c in array array['opened_at','told_at','met_at','read_at','replied_at','tied_at'] loop
    if n ? c and o->>c is null and n->>c is not null then
      new := jsonb_populate_record(new, jsonb_build_object(c, now()));
    end if;
  end loop;
  if tg_table_name = 'outing_packs' and o->>'opened_at' is null and n->>'opened_at' is not null and (o->>'home_at')::timestamptz > now() then
    raise exception '他还没到家，包还在路上';
  end if;
  return new;
end $$;

create or replace function public.outing_trip_new() returns trigger language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtext('outing' || new.user_id::text));
  if exists (select 1 from public.outing_trips where user_id = new.user_id and home_at > now()) then raise exception '人还在山上'; end if;
  new.went_at := now(); new.home_at := now() + new.minutes * interval '1 minute';
  return new;
end $$;

create or replace function public.outing_mark_new() returns trigger language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtext('outmark' || new.user_id::text));
  if (select count(*) from public.outing_marks where user_id = new.user_id and met_at is null) >= 3 then raise exception '路上已经有 3 个在等他了'; end if;
  new.placed_at := now(); new.met_at := null; new.met_trip := null;
  return new;
end $$;

create or replace trigger outing_trip_new before insert on public.outing_trips for each row execute function public.outing_trip_new();
create or replace trigger outing_mark_new before insert on public.outing_marks for each row execute function public.outing_mark_new();
create or replace trigger outing_once before update on public.outing_trips for each row execute function public.outing_once('note','tied_at');
create or replace trigger outing_once before update on public.outing_packs for each row execute function public.outing_once('strip','opened_at','told_at');
create or replace trigger outing_once before update on public.outing_marks for each row execute function public.outing_once('met_at','met_trip');
create or replace trigger outing_once before update on public.outing_letters for each row execute function public.outing_once('read_at','reply','replied_at','told_at');
create or replace trigger outing_once before update on public.outing_item_notes for each row execute function public.outing_once('told_at');

do $$ declare t text; begin
  foreach t in array array['outing_trips','outing_packs','outing_marks','outing_letters','outing_item_notes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant select, insert, update on public.%I to service_role', t);
    execute format('drop policy if exists own_read on public.%I', t);
    execute format('create policy own_read on public.%I for select to authenticated using (auth.uid() = user_id)', t);
  end loop;
  foreach t in array array['outing_packs','outing_letters'] loop
    execute format('drop policy if exists own_once on public.%I', t);
    execute format('create policy own_once on public.%I for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
  foreach t in array array['outing_marks','outing_item_notes'] loop
    execute format('drop policy if exists own_add on public.%I', t);
    execute format('create policy own_add on public.%I for insert to authenticated with check (auth.uid() = user_id)', t);
  end loop;
end $$;
grant update (opened_at) on public.outing_packs to authenticated;
grant update (read_at, reply, replied_at) on public.outing_letters to authenticated;
grant insert (user_id, zone, body, image) on public.outing_marks to authenticated;
grant insert (user_id, item, body) on public.outing_item_notes to authenticated;
notify pgrst, 'reload schema';
