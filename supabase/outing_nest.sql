-- 进山·窝和蛋（需求单 2026-12-31 第 15 节）。先跑 outing.sql，再跑这一份；可以重复跑。
-- 只追加；时间一律数据库自己落。蛋里是什么只在 outing_eggs.contents 里，言秋那头的工具一律不取这一列。
create table if not exists public.outing_eggs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trip_id uuid not null unique references public.outing_trips(id),
  zone text not null check (zone in ('foot','trees','snow')),
  contents jsonb not null,                                     -- {id,name,grade}
  minutes numeric not null check (minutes > 0),                -- 孵多久
  home_at timestamptz not null,
  hatching_at timestamptz,
  hatch_at timestamptz,
  hatched_at timestamptz
);
create index if not exists outing_eggs_user on public.outing_eggs (user_id, home_at desc);

create table if not exists public.outing_pets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  origin text not null check (origin in ('moved','egg')),
  egg_id uuid unique references public.outing_eggs(id),
  first_name text check (char_length(first_name) between 1 and 12),   -- 搬来的带着名字进门；蛋里孵的空着等她起
  species text not null check (char_length(species) between 1 and 40),
  species_id text,
  grade smallint,
  came text check (char_length(came) <= 80),                   -- 搬来的：哪天来的（原话，没记就写没记）
  named text check (char_length(named) <= 80),                 -- 搬来的：名字谁起的、哪天定的（原话）
  arrived_at timestamptz not null default now(),
  told_at timestamptz,
  check ((origin = 'egg') = (egg_id is not null)),
  check (origin = 'egg' or first_name is not null)
);
create index if not exists outing_pets_user on public.outing_pets (user_id, arrived_at);
create unique index if not exists outing_pets_moved_once on public.outing_pets (user_id, first_name) where origin = 'moved';

-- 起名、改名、换样子：一次一行，最新那一行算数，旧的都留着
create table if not exists public.outing_pet_changes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pet_id uuid not null references public.outing_pets(id),
  name text check (char_length(name) between 1 and 12),
  image text check (image like 'data:image/%' and char_length(image) <= 300000),
  written_at timestamptz not null default now(),
  told_at timestamptz,
  check ((name is null) <> (image is null))
);
create index if not exists outing_pet_changes_user on public.outing_pet_changes (user_id, written_at desc);

-- 谁哪天摸了哪只；pet_id 空的那一行是他当天的窝志
create table if not exists public.outing_tends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  who text not null default 'her' check (who in ('him','her')),
  pet_id uuid references public.outing_pets(id),
  note text check (char_length(note) between 1 and 80),
  tz text not null default 'America/Toronto',
  day date not null default current_date,
  at timestamptz not null default now(),
  check ((pet_id is null) = (note is not null))
);
-- 一天一只一回；窝志（pet_id 空）也是一天一条，所以空值要当成同一个
create unique index if not exists outing_tends_once on public.outing_tends (user_id, who, day, pet_id) nulls not distinct;

alter table public.outing_trips add column if not exists companion uuid references public.outing_pets(id);

-- 「哪一天」按摸的那个人手边的钟算，时刻还是数据库的
create or replace function public.outing_tend_new() returns trigger language plpgsql as $$
begin
  new.at := now(); new.day := (now() at time zone new.tz)::date;
  return new;
end $$;
create or replace function public.outing_pet_new() returns trigger language plpgsql as $$
begin
  if new.origin = 'moved' then new.arrived_at := now(); end if;
  new.told_at := null;
  return new;
end $$;
create or replace function public.outing_change_new() returns trigger language plpgsql as $$
begin new.written_at := now(); new.told_at := null; return new; end $$;

-- 蛋：只能从「放着」走到「孵着」走到「破壳」，一步一步，不能回头
create or replace function public.outing_egg_step() returns trigger language plpgsql as $$
begin
  if (to_jsonb(new) - array['hatching_at','hatch_at','hatched_at']) is distinct from (to_jsonb(old) - array['hatching_at','hatch_at','hatched_at']) then raise exception '这一格不许改'; end if;
  if old.hatching_at is null and new.hatching_at is not null then
    if old.home_at > now() then raise exception '他还没到家，蛋还在路上'; end if;
    new.hatching_at := now(); new.hatch_at := now() + old.minutes * interval '1 minute'; new.hatched_at := null;
  elsif old.hatching_at is not null and old.hatched_at is null and new.hatched_at is not null then
    if old.hatch_at > now() then raise exception '还没到破壳的时候'; end if;
    new.hatching_at := old.hatching_at; new.hatch_at := old.hatch_at; new.hatched_at := now();
  else raise exception '写过的格子不许再改'; end if;
  return new;
end $$;

-- 她点开那颗到点的蛋：盖上破壳的戳、小东西住进窝里，两件事一起成或者一起不成。点两回拿到的是同一只
create or replace function public.outing_hatch(p_egg uuid) returns setof public.outing_pets
language plpgsql security definer set search_path = public as $$
declare e public.outing_eggs;
begin
  select * into e from public.outing_eggs where id = p_egg and user_id = auth.uid() for update;
  if not found then raise exception '没找到这颗蛋'; end if;
  if e.hatching_at is null then raise exception '这颗蛋还没开始孵'; end if;
  if e.hatched_at is null then
    update public.outing_eggs set hatched_at = now() where id = e.id;
    insert into public.outing_pets (user_id, origin, egg_id, species, species_id, grade)
      values (e.user_id, 'egg', e.id, e.contents->>'name', e.contents->>'id', (e.contents->>'grade')::smallint);
  end if;
  return query select * from public.outing_pets where egg_id = e.id;
end $$;
revoke all on function public.outing_hatch(uuid) from public, anon;
grant execute on function public.outing_hatch(uuid) to authenticated;

create or replace trigger outing_tend_new before insert on public.outing_tends for each row execute function public.outing_tend_new();
create or replace trigger outing_pet_new before insert on public.outing_pets for each row execute function public.outing_pet_new();
create or replace trigger outing_change_new before insert on public.outing_pet_changes for each row execute function public.outing_change_new();
create or replace trigger outing_egg_step before update on public.outing_eggs for each row execute function public.outing_egg_step();
create or replace trigger outing_once before update on public.outing_pets for each row execute function public.outing_once('told_at');
create or replace trigger outing_once before update on public.outing_pet_changes for each row execute function public.outing_once('told_at');

do $$ declare t text; begin
  foreach t in array array['outing_eggs','outing_pets','outing_pet_changes','outing_tends'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant select, insert, update on public.%I to service_role', t);
    execute format('drop policy if exists own_read on public.%I', t);
    execute format('create policy own_read on public.%I for select to authenticated using (auth.uid() = user_id)', t);
  end loop;
end $$;
drop policy if exists own_once on public.outing_eggs;
create policy own_once on public.outing_eggs for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists own_add on public.outing_pets;
create policy own_add on public.outing_pets for insert to authenticated with check (auth.uid() = user_id and origin = 'moved');
drop policy if exists own_add on public.outing_pet_changes;
create policy own_add on public.outing_pet_changes for insert to authenticated
  with check (auth.uid() = user_id and exists (select 1 from public.outing_pets p where p.id = pet_id and p.user_id = auth.uid()));
drop policy if exists own_add on public.outing_tends;
create policy own_add on public.outing_tends for insert to authenticated
  with check (auth.uid() = user_id and who = 'her' and exists (select 1 from public.outing_pets p where p.id = pet_id and p.user_id = auth.uid()));
grant update (hatching_at) on public.outing_eggs to authenticated;
grant insert (user_id, origin, first_name, species, came, named) on public.outing_pets to authenticated;
grant insert (user_id, pet_id, name, image) on public.outing_pet_changes to authenticated;
grant insert (user_id, pet_id, tz) on public.outing_tends to authenticated;
notify pgrst, 'reload schema';
