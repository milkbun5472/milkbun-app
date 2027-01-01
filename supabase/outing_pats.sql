-- 摸头和「一起按」（需求单第 16 节）。能重复跑。
-- 每一下都记；counted＝这一天头一下，算「摸过」。多按的不算数，只用来凑「一起按」。
create table if not exists public.outing_pats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  who text not null check (who in ('her','him')),
  day date not null,
  at timestamptz not null,
  counted boolean not null,
  note text check (char_length(note) <= 40),
  mate uuid references public.outing_pats(id),                -- 凑成一起按的那一下，两行互相指着
  pair_at timestamptz
);
create index if not exists outing_pats_user on public.outing_pats (user_id, at desc);
create unique index if not exists outing_pats_day on public.outing_pats (user_id, who, day) where counted;

create or replace function public.outing_pat_step(p_user uuid, p_who text, p_note text, p_tz text) returns setof public.outing_pats language plpgsql security definer set search_path = public as $$
declare t timestamptz; d date; m outing_pats; r outing_pats;
begin
  perform pg_advisory_xact_lock(hashtext('outpat' || p_user::text));
  t := clock_timestamp(); d := (t at time zone coalesce(nullif(p_tz, ''), 'America/Winnipeg'))::date;
  select * into m from outing_pats where user_id = p_user and who <> p_who and mate is null and at >= t - interval '60 seconds' order by at desc limit 1;
  insert into outing_pats (user_id, who, day, at, counted, note)
    values (p_user, p_who, d, t, not exists (select 1 from outing_pats where user_id = p_user and who = p_who and day = d and counted), nullif(trim(p_note), '')) returning * into r;
  if m.id is not null then
    update outing_pats set mate = r.id, pair_at = t where id = m.id;
    update outing_pats set mate = m.id, pair_at = t where id = r.id returning * into r;
  end if;
  return next r;
end $$;
create or replace function public.outing_pat_her(p_tz text) returns setof public.outing_pats language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception '未登录'; end if;
  return query select * from outing_pat_step(auth.uid(), 'her', null, p_tz);
end $$;
revoke all on function public.outing_pat_step(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.outing_pat_step(uuid,text,text,text) to service_role;
revoke all on function public.outing_pat_her(text) from public, anon;
grant execute on function public.outing_pat_her(text) to authenticated;
alter table public.outing_pats enable row level security;
revoke all on public.outing_pats from anon, authenticated;
grant select on public.outing_pats to authenticated, service_role;
drop policy if exists own_read on public.outing_pats;
create policy own_read on public.outing_pats for select to authenticated using (auth.uid() = user_id);
notify pgrst, 'reload schema';
