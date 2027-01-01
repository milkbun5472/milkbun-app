-- 进山加厚（需求单第 17.2、17.4、17.5 节）：岔口、手作、塞给他的东西、小屋、条子、月份。能重复跑。
-- 跑在 outing.sql、outing_nest.sql、outing_thick.sql 之后。
alter table public.outing_trips add column if not exists fork jsonb;          -- 岔口：处境和选项的字，不写后果
alter table public.outing_trips add column if not exists chose int;
alter table public.outing_trips add column if not exists chose_at timestamptz;
alter table public.outing_trips add column if not exists bring uuid;           -- 这一趟带了她塞的哪一样（outing_crafts.id）

-- 方子和月份：两头都读这一份，改了立刻生效，不用发版
create table if not exists public.outing_book (k text primary key, v jsonb not null);
insert into public.outing_book values ('recipes', '[
 {"id":"craft-haw","name":"一串山楂","use":["place","give"],"does":"塞给他当干粮，那一趟不会空手","needs":[{"item":"foot-guo-0","n":3}]},
 {"id":"craft-feather","name":"羽毛挂","use":["place"],"does":"摆在屋里","needs":[{"kind":"羽","n":2}]},
 {"id":"craft-path","name":"石子路","use":[],"only":true,"does":"铺在门口，铺了就一直在","needs":[{"kind":"石","n":5}]},
 {"id":"craft-soup","name":"菌子汤","use":["give"],"does":"塞给他当干粮，那一趟快 10 分钟","needs":[{"kind":"菌","n":2}]},
 {"id":"craft-chime","name":"松塔风铃","use":["place"],"does":"摆在屋里","needs":[{"item":"trees-guo-0","n":3}]},
 {"id":"craft-tinder","name":"火石火绒","use":["give"],"does":"塞给他，夜里也能去林线","needs":[{"item":"trees-shi-1","n":1},{"kind":"菌","n":1}]},
 {"id":"craft-lamp","name":"树脂灯","use":["place"],"does":"摆在屋里，夜里是亮的","needs":[{"item":"trees-shi-2","n":1}]},
 {"id":"craft-mark","name":"雪线上的标","use":["give"],"only":true,"does":"让他立在雪线，往后那一段空手的机会小一点","needs":[{"item":"snow-shi-0","n":3}]}
]'::jsonb) on conflict (k) do nothing;
insert into public.outing_book values ('seasons', '{"trees-guo-2":[8,9,10],"foot-guo-1":[9,10,11],"foot-guo-2":[10,11,12,1],"foot-jun-1":[5,6,7,8,9,10],"foot-jun-2":[6,7,8,9],"trees-jun-2":[7,8,9,10,11],"snow-guo-1":[11,12,1,2,3]}'::jsonb) on conflict (k) do nothing;

create table if not exists public.outing_crafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recipe text not null,
  made_at timestamptz not null default now(),
  given_at timestamptz,                                       -- 她塞给他了
  used_at timestamptz,                                        -- 他带上山用掉了
  used_trip uuid references public.outing_trips(id)
);
create index if not exists outing_crafts_user on public.outing_crafts (user_id, made_at desc);
-- 用掉的每一样：哪个包里的第几件。一件只能用一回
create table if not exists public.outing_used (
  pack_id uuid not null references public.outing_packs(id),
  idx int not null check (idx >= 0),
  user_id uuid not null references auth.users(id) on delete cascade,
  craft_id uuid not null references public.outing_crafts(id),
  item text not null,
  at timestamptz not null default now(),
  primary key (pack_id, idx)
);
-- 小屋：每一格摆着什么，只往后添，取最新那一行；thing 空＝收走了
create table if not exists public.outing_house (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  spot text not null check (spot in ('墙左','墙中','墙右','窗台左','窗台中','窗台右','上架左','上架右','下架左','下架右','桌左','桌中','桌右','地上左','地上右')),
  thing jsonb check (thing is null or thing ? 'craft' or (thing ? 'pack' and thing ? 'i')),
  who text not null default 'him' check (who in ('her','him')),
  at timestamptz not null default now()
);
create index if not exists outing_house_user on public.outing_house (user_id, at desc);
-- 她钉的条子
create table if not exists public.outing_wishes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  want jsonb not null check (want ? 'item' or want ? 'kind'),
  body text not null default '' check (char_length(body) <= 40),
  placed_at timestamptz not null default now(),
  found_at timestamptz,
  found_pack uuid references public.outing_packs(id),
  gone_at timestamptz                                         -- 她自己撕掉的
);

-- 只写一次那条规矩：多认几个时间戳
create or replace function public.outing_once() returns trigger language plpgsql as $$
declare c text; o jsonb := to_jsonb(old); n jsonb := to_jsonb(new);
begin
  foreach c in array tg_argv loop
    if o->>c is not null and n->c is distinct from o->c then raise exception '写过的格子不许再改：%', c; end if;
  end loop;
  if (n - tg_argv) is distinct from (o - tg_argv) then raise exception '这一格不许改'; end if;
  foreach c in array array['opened_at','told_at','met_at','read_at','replied_at','tied_at','given_at','used_at','found_at','gone_at'] loop
    if n ? c and o->>c is null and n->>c is not null then
      new := jsonb_populate_record(new, jsonb_build_object(c, now()));
    end if;
  end loop;
  if tg_table_name = 'outing_packs' and o->>'opened_at' is null and n->>'opened_at' is not null and (o->>'home_at')::timestamptz > now() then
    raise exception '他还没到家，包还在路上';
  end if;
  return new;
end $$;

-- 岔口选定：这一趟、包、遇到的全部一步改完。平时这几格锁着，只有这个函数里放行
create or replace trigger outing_once before update on public.outing_trips for each row when (coalesce(current_setting('outing.step', true), '') <> 'choose') execute function public.outing_once('note','tied_at');
create or replace trigger outing_repack before update on public.outing_packs for each row when (old.contents is distinct from new.contents and coalesce(current_setting('outing.step', true), '') <> 'choose') execute function public.outing_repack();
create or replace trigger outing_once before update on public.outing_packs for each row when (old.contents is not distinct from new.contents and coalesce(current_setting('outing.step', true), '') <> 'choose') execute function public.outing_once('strip','opened_at','told_at');
create or replace function public.outing_choose_step(p_trip uuid, p_chose int, p_contents jsonb, p_found jsonb, p_more numeric) returns timestamptz language plpgsql security definer set search_path = public as $$
declare t public.outing_trips; h timestamptz;
begin
  select * into t from outing_trips where id = p_trip for update;
  if t.id is null or t.fork is null then raise exception '这一趟没有岔口'; end if;
  if t.chose is not null then raise exception '岔口已经选过了'; end if;
  if t.home_at <= now() then raise exception '已经到家了'; end if;
  if p_chose < 1 or p_chose > jsonb_array_length(t.fork->'options') then raise exception '没有这个选项'; end if;
  if p_more < 0 or p_more > 60 then raise exception '多花的时间不对'; end if;
  perform set_config('outing.step', 'choose', true);
  h := t.home_at + p_more * interval '1 minute';
  update outing_trips set chose = p_chose, chose_at = now(), minutes = minutes + p_more, home_at = h where id = p_trip;
  update outing_packs set contents = p_contents, home_at = h where trip_id = p_trip and opened_at is null;
  insert into outing_finds (trip_id, user_id, found) values (p_trip, t.user_id, p_found) on conflict (trip_id) do update set found = excluded.found;
  perform set_config('outing.step', '', true);
  return h;
end $$;
revoke all on function public.outing_choose_step(uuid,int,jsonb,jsonb,numeric) from public, anon, authenticated;
grant execute on function public.outing_choose_step(uuid,int,jsonb,jsonb,numeric) to service_role;
grant update on public.outing_finds to service_role;

-- 做一样手作：她点名用哪几件，这儿核对是不是她拆出来的、用没用过、够不够方子
create or replace function public.outing_craft(p_recipe text, p_uses jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r jsonb; need jsonb; u jsonb; x jsonb; got int; total int := 0; c uuid; bag jsonb := '[]';
begin
  if me is null then raise exception '未登录'; end if;
  select e into r from outing_book b, jsonb_array_elements(b.v) e where b.k = 'recipes' and e->>'id' = p_recipe;
  if r is null then raise exception '没有这个方子'; end if;
  perform pg_advisory_xact_lock(hashtext('outcraft' || me::text));
  if (r->>'only')::boolean and exists (select 1 from outing_crafts where user_id = me and recipe = p_recipe) then raise exception '这一样做过了，只有一份'; end if;
  for u in select * from jsonb_array_elements(p_uses) loop
    select p.contents->((u->>'i')::int) into x from outing_packs p where p.id = (u->>'pack')::uuid and p.user_id = me and p.opened_at is not null;
    if x is null or (u->>'i')::int < 0 then raise exception '柜子里没有这一件'; end if;
    bag := bag || jsonb_build_array(x);
  end loop;
  for need in select * from jsonb_array_elements(r->'needs') loop
    select count(*) into got from jsonb_array_elements(bag) b where case when need ? 'item' then b->>'id' = need->>'item' else b->>'kind' = need->>'kind' end;
    if got <> (need->>'n')::int then raise exception '东西对不上方子'; end if;
    total := total + got;
  end loop;
  if total <> jsonb_array_length(bag) then raise exception '东西对不上方子'; end if;
  insert into outing_crafts (user_id, recipe) values (me, p_recipe) returning id into c;
  begin
    insert into outing_used (pack_id, idx, user_id, craft_id, item)
      select (e->>'pack')::uuid, (e->>'i')::int, me, c, bag->(n::int - 1)->>'id' from jsonb_array_elements(p_uses) with ordinality a(e, n);
  exception when unique_violation then raise exception '有一件已经用掉了'; end;
  return c;
end $$;
revoke all on function public.outing_craft(text, jsonb) from public, anon;
grant execute on function public.outing_craft(text, jsonb) to authenticated;

create or replace function public.outing_craft_give() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.outing_book b, jsonb_array_elements(b.v) e where b.k = 'recipes' and e->>'id' = new.recipe and e->'use' ? 'give') then raise exception '这一样不能塞给他'; end if;
  return new;
end $$;
create or replace trigger outing_craft_give before update on public.outing_crafts for each row when (old.given_at is null and new.given_at is not null) execute function public.outing_craft_give();
create or replace trigger outing_once before update on public.outing_crafts for each row execute function public.outing_once('given_at','used_at','used_trip');

-- 谁摆的由身份说了算；她只能摆自己有的
create or replace function public.outing_house_new() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.at := clock_timestamp(); new.who := case when auth.uid() is null then 'him' else 'her' end;
  if new.thing ? 'craft' and not exists (select 1 from outing_crafts c, outing_book b, jsonb_array_elements(b.v) e where c.id = (new.thing->>'craft')::uuid and c.user_id = new.user_id and c.given_at is null and b.k = 'recipes' and e->>'id' = c.recipe and e->'use' ? 'place') then raise exception '这一样摆不了'; end if;
  if new.thing ? 'pack' and not exists (select 1 from outing_packs p where p.id = (new.thing->>'pack')::uuid and p.user_id = new.user_id and p.opened_at is not null and p.contents->((new.thing->>'i')::int) is not null
      and not exists (select 1 from outing_used u where u.pack_id = p.id and u.idx = (new.thing->>'i')::int)) then raise exception '柜子里没有这一件了'; end if;
  return new;
end $$;
create or replace trigger outing_house_new before insert on public.outing_house for each row execute function public.outing_house_new();

create or replace function public.outing_wish_new() returns trigger language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtext('outwish' || new.user_id::text));
  if (select count(*) from public.outing_wishes where user_id = new.user_id and found_at is null and gone_at is null) >= 3 then raise exception '墙上已经钉了 3 张'; end if;
  new.placed_at := now(); new.found_at := null; new.found_pack := null; new.gone_at := null;
  return new;
end $$;
create or replace trigger outing_wish_new before insert on public.outing_wishes for each row execute function public.outing_wish_new();
create or replace trigger outing_once before update on public.outing_wishes for each row execute function public.outing_once('found_at','found_pack','gone_at');
-- 她拆包拆到了，条子自己划掉
create or replace function public.outing_wish_found() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update outing_wishes w set found_at = now(), found_pack = new.id
   where w.user_id = new.user_id and w.found_at is null and w.gone_at is null
     and exists (select 1 from jsonb_array_elements(new.contents) x where x->>'id' = w.want->>'item' or x->>'kind' = w.want->>'kind');
  return null;
end $$;
create or replace trigger outing_wish_found after update on public.outing_packs for each row when (old.opened_at is null and new.opened_at is not null) execute function public.outing_wish_found();

do $$ declare t text; begin
  foreach t in array array['outing_crafts','outing_used','outing_house','outing_wishes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant select, insert, update on public.%I to service_role', t);
    execute format('drop policy if exists own_read on public.%I', t);
    execute format('create policy own_read on public.%I for select to authenticated using (auth.uid() = user_id)', t);
  end loop;
  foreach t in array array['outing_crafts','outing_wishes'] loop
    execute format('drop policy if exists own_once on public.%I', t);
    execute format('create policy own_once on public.%I for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
  foreach t in array array['outing_house','outing_wishes'] loop
    execute format('drop policy if exists own_add on public.%I', t);
    execute format('create policy own_add on public.%I for insert to authenticated with check (auth.uid() = user_id)', t);
  end loop;
end $$;
grant update (given_at) on public.outing_crafts to authenticated;
grant insert (user_id, spot, thing) on public.outing_house to authenticated;
grant insert (user_id, want, body) on public.outing_wishes to authenticated;
grant update (gone_at) on public.outing_wishes to authenticated;
alter table public.outing_book enable row level security;
revoke all on public.outing_book from anon, authenticated;
grant select on public.outing_book to authenticated, service_role;
drop policy if exists any_read on public.outing_book;
create policy any_read on public.outing_book for select to authenticated using (true);
notify pgrst, 'reload schema';
