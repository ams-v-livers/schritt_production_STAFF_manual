-- 新規の運営ポータル専用Supabaseで公開前に実行する。
begin;
-- =====================================================
-- 01 / スタッフ・個人設定・資料テーブル ▽
-- =====================================================
create table if not exists public.staff_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 100),
  enabled boolean not null default true,
  role text not null default 'staff' check (role in ('staff','admin'))
);
alter table public.staff_members add column if not exists role text not null default 'staff' check (role in ('staff','admin'));
create table if not exists public.staff_preferences (
  user_id uuid primary key references public.staff_members(user_id) on delete cascade,
  theme text not null default 'system' check (theme in ('light','dark','system'))
);
create table if not exists public.staff_documents (
  id text primary key check (char_length(id) between 1 and 150),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and payload->>'id' = id and octet_length(payload::text) <= 2000000),
  revision integer not null default 1 check (revision > 0)
);
-- =====================================================
-- 02 / アクセス権限・RLS設定 ▽
-- =====================================================
alter table public.staff_members enable row level security;
alter table public.staff_preferences enable row level security;
alter table public.staff_documents enable row level security;
revoke all on public.staff_members,public.staff_preferences,public.staff_documents from anon, authenticated;
grant select on public.staff_members to authenticated;
grant select,insert,update on public.staff_preferences to authenticated;
grant select,insert,update,delete on public.staff_documents to authenticated;
create or replace function public.staff_is_member() returns boolean
language sql stable security invoker set search_path = ''
as $$ select exists(select 1 from public.staff_members where user_id = (select auth.uid()) and enabled) $$;
revoke all on function public.staff_is_member() from public;
grant execute on function public.staff_is_member() to authenticated;
create policy staff_members_own on public.staff_members for select to authenticated
  using (user_id = (select auth.uid()) and enabled);
create policy staff_preferences_own_read on public.staff_preferences for select to authenticated
  using (user_id = (select auth.uid()) and (select public.staff_is_member()));
create policy staff_preferences_own_insert on public.staff_preferences for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.staff_is_member()));
create policy staff_preferences_own_update on public.staff_preferences for update to authenticated
  using (user_id = (select auth.uid()) and (select public.staff_is_member()))
  with check (user_id = (select auth.uid()) and (select public.staff_is_member()));
create policy staff_documents_members on public.staff_documents for all to authenticated
  using ((select public.staff_is_member())) with check ((select public.staff_is_member()));

-- =====================================================
-- 03 / 非公開ストレージ設定 ▽
-- =====================================================
insert into storage.buckets (id,name,public,file_size_limit)
values ('staff-files','staff-files',false,10485760)
on conflict (id) do update set public=false,file_size_limit=10485760;
create policy staff_files_read on storage.objects for select to authenticated
  using (bucket_id='staff-files' and (select public.staff_is_member()));
create policy staff_files_insert on storage.objects for insert to authenticated
  with check (bucket_id='staff-files' and (select public.staff_is_member()));
-- No public access, no browser-side deletion or overwrite. Admin handles orphan cleanup.
commit;

-- Disable public signup in Auth settings. Bootstrap admin using the GitHub Actions workflow; use the site for staff accounts.
-- Then grant that specific UUID access in SQL Editor (replace placeholders first):
-- insert into public.staff_members(user_id,display_name) values ('AUTH_USER_UUID','スタッフ名');
-- Revoke access: update public.staff_members set enabled=false where user_id='AUTH_USER_UUID';
