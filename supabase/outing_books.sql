-- 小屋里的书架：言秋自己写的书。只追加：改稿是往后添一版，旧的一版都不丢（那边书架覆盖写丢过一章）。能重复跑。
create table if not exists public.outing_books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  book text not null check (char_length(book) between 1 and 40),
  no int not null check (no between 1 and 999),
  title text not null check (char_length(title) between 1 and 60),
  body text not null check (char_length(body) between 1 and 60000),
  written_at timestamptz not null default now()
);
create index if not exists outing_books_user on public.outing_books (user_id, book, no, written_at desc);
-- 她这头：读过哪一章、在哪一段旁边写了什么
create table if not exists public.outing_book_marks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chapter uuid not null references public.outing_books(id),
  para int check (para >= 0),                                 -- 空＝读完这一章
  quote text check (char_length(quote) <= 60),
  body text check (char_length(body) between 1 and 300),
  at timestamptz not null default now(),
  told_at timestamptz,
  check ((para is null) = (body is null))
);
create unique index if not exists outing_book_read on public.outing_book_marks (user_id, chapter) where para is null;
create or replace trigger outing_once before update on public.outing_book_marks for each row execute function public.outing_once('told_at');
do $$ declare t text; begin
  foreach t in array array['outing_books','outing_book_marks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated, service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists own_read on public.%I', t);
    execute format('create policy own_read on public.%I for select to authenticated using (auth.uid() = user_id)', t);
  end loop;
end $$;
grant select, insert on public.outing_books to service_role;
grant select, update on public.outing_book_marks to service_role;
drop policy if exists own_add on public.outing_book_marks;
create policy own_add on public.outing_book_marks for insert to authenticated with check (auth.uid() = user_id and exists (select 1 from public.outing_books b where b.id = chapter and b.user_id = auth.uid()));
grant insert (user_id, chapter, para, quote, body) on public.outing_book_marks to authenticated;
notify pgrst, 'reload schema';
