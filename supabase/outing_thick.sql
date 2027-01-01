-- 进山加厚（需求单第 17.1、17.3 节）：看见的、一路遇到的全部、到家前换包。能重复跑。
alter table public.outing_trips add column if not exists seen jsonb;

-- 遇到的全部，只有服务端读得到：里头有没拆、也没带回来的东西的名字，她那头不给看
create table if not exists public.outing_finds (
  trip_id uuid primary key references public.outing_trips(id),
  user_id uuid not null references auth.users(id) on delete cascade,
  found jsonb not null,
  at timestamptz not null default now()
);
alter table public.outing_finds enable row level security;
revoke all on public.outing_finds from anon, authenticated;
grant select, insert on public.outing_finds to service_role;

-- 换包：只许换 contents 一格，而且要在到家、扎包、拆包之前
create or replace function public.outing_repack() returns trigger language plpgsql as $$
begin
  if (to_jsonb(new) - 'contents') is distinct from (to_jsonb(old) - 'contents') then raise exception '这一格不许改'; end if;
  if old.opened_at is not null or old.home_at <= now() then raise exception '已经到家了，包不能再换'; end if;
  if exists (select 1 from public.outing_trips where id = old.trip_id and tied_at is not null) then raise exception '扎过的包不能再换'; end if;
  return new;
end $$;
create or replace trigger outing_repack before update on public.outing_packs for each row when (old.contents is distinct from new.contents) execute function public.outing_repack();
create or replace trigger outing_once before update on public.outing_packs for each row when (old.contents is not distinct from new.contents) execute function public.outing_once('strip','opened_at','told_at');
notify pgrst, 'reload schema';
