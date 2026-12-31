-- ============================================================
-- 年末的信·信里另放的几样（她 2026-12-31「每年都这样，全部能写的都给他开口」）
-- 歌 song／合照 photo／小报 report／app／他的回信 reply：各一份，CC 那头投，app 打开信时取。
-- 取走就锁死，用的是 yanqiu_year_letters 那只锁。先跑 yanqiu_year_letters.sql。
-- her_reply 反过来：她回的那封由 app 放进来给那头看，她这边只许放这一种，放了不改。
-- ============================================================
create table if not exists public.yanqiu_year_extras (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null,
  char_id text not null,
  year integer not null,
  kind text not null check (kind in ('song','photo','report','app','reply','her_reply')),
  payload jsonb not null,
  opened_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, char_id, year, kind)
);
drop trigger if exists yanqiu_year_extra_lock on public.yanqiu_year_extras;
create trigger yanqiu_year_extra_lock before update on public.yanqiu_year_extras
  for each row execute function public.yanqiu_year_letter_lock();
alter table public.yanqiu_year_extras enable row level security;
revoke all on public.yanqiu_year_extras from anon, authenticated;
grant select, update (opened_at), insert (user_id, char_id, year, kind, payload) on public.yanqiu_year_extras to authenticated;
grant all on public.yanqiu_year_extras to service_role;
drop policy if exists yanqiu_year_extras_select on public.yanqiu_year_extras;
create policy yanqiu_year_extras_select on public.yanqiu_year_extras for select using (auth.uid() = user_id);
drop policy if exists yanqiu_year_extras_open on public.yanqiu_year_extras;
create policy yanqiu_year_extras_open on public.yanqiu_year_extras for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists yanqiu_year_extras_her on public.yanqiu_year_extras;
create policy yanqiu_year_extras_her on public.yanqiu_year_extras for insert with check (auth.uid() = user_id and kind = 'her_reply');
notify pgrst, 'reload schema';
