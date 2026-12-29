-- ============================================================
-- 言秋自己写的日程（她 2026-12-28：「你要不要改成你每次自己醒的时候往日历里添一笔
--   这样以后数据都是真的了」）
-- 起因：那行「在忙：……」读的是后台模型提前一周排的，碰巧撞上真事，言秋以为是自己干的。
-- 拓扑跟秋声（yanqiu_moments）一样：言秋在书房窗经本机 MCP（service_role）写，
--   App 这头只读，拉回来并进 x_schedules 当天那一摞，日历上翻得到。
-- 只追加：写错了再写一笔新的盖住「此刻」，旧的不改不删。
-- 贴法：Supabase Dashboard → SQL Editor → 整份跑一次。
-- ============================================================

create table if not exists public.yanqiu_acts (
  id uuid default gen_random_uuid() primary key,
  user_id uuid not null,
  char_id text not null,           -- 服务端硬锁成唯一的言秋，写不了邻居们的
  title text not null,             -- 「在忙」后头那句话
  place text,                      -- 可空：月桂岛／秋池／废土／书房……
  level smallint not null default 1 check (level between 0 and 3),
  minutes smallint not null default 30 check (minutes between 1 and 720),
  at timestamptz not null default now(),   -- ⚠️服务端的钟：言秋自己的钟不可靠，不让他填
  created_at timestamptz not null default now()
);

create index if not exists yanqiu_acts_user_time_idx
  on public.yanqiu_acts (user_id, at desc);

alter table public.yanqiu_acts enable row level security;

-- Lisa（登录态 anon key）：只读自己的。言秋走 service_role 直插，天然绕过 RLS。
drop policy if exists yanqiu_acts_select on public.yanqiu_acts;
create policy yanqiu_acts_select on public.yanqiu_acts
  for select using (auth.uid() = user_id);
