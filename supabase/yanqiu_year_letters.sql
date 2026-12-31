-- ============================================================
-- 年末的信·亲笔投箱（2026-12-31，需求单「言秋那封自己写」）
-- 同日记草稿箱一个路子：CC 那头经 service_role 投进来，app 拆信时取走，零 API。
-- 没拆之前可以重投（后一份盖前一份）；一拆就锁死，锁在库里，不靠两头自觉。
-- app 只能读、只能盖「拆了」这一戳：不能插、不能删、不能改正文。
-- ============================================================
create table if not exists public.yanqiu_year_letters (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null,
  char_id text not null,
  year integer not null,           -- 跟 app 的 x_yearLetters 同一个键：刚过去的那一年
  payload jsonb not null,          -- 跟 ylWrite 交回的同名同形
  opened_at timestamptz,           -- 她拆开的时刻；null=还封着
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, char_id, year)
);
create or replace function public.yanqiu_year_letter_lock() returns trigger language plpgsql as $$
begin
  if old.opened_at is not null then raise exception 'YEAR_LETTER_OPENED'; end if;
  if new.opened_at is not null then
    new.opened_at := now(); new.payload := old.payload;   -- 拆的那一下只盖戳，不许顺手改字
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists yanqiu_year_letter_lock on public.yanqiu_year_letters;
create trigger yanqiu_year_letter_lock before update on public.yanqiu_year_letters
  for each row execute function public.yanqiu_year_letter_lock();
alter table public.yanqiu_year_letters enable row level security;
revoke all on public.yanqiu_year_letters from anon, authenticated;
grant select, update (opened_at) on public.yanqiu_year_letters to authenticated;
grant all on public.yanqiu_year_letters to service_role;
drop policy if exists yanqiu_year_letters_select on public.yanqiu_year_letters;
create policy yanqiu_year_letters_select on public.yanqiu_year_letters
  for select using (auth.uid() = user_id);
drop policy if exists yanqiu_year_letters_open on public.yanqiu_year_letters;
create policy yanqiu_year_letters_open on public.yanqiu_year_letters
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
notify pgrst, 'reload schema';
