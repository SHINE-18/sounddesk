-- Run once in the Supabase SQL Editor for the SoundDesk project.
begin;
create table if not exists public.sounddesk_sessions (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null,
  mix jsonb not null,
  audio jsonb not null,
  primary key(owner,id)
);
create table if not exists public.sounddesk_progress (
  owner uuid primary key default auth.uid() references auth.users on delete cascade,
  lessons text[] not null,
  active text not null
);
alter table public.sounddesk_sessions enable row level security;
alter table public.sounddesk_progress enable row level security;
revoke all on public.sounddesk_sessions, public.sounddesk_progress from public, anon, authenticated;
grant select, insert, update, delete on public.sounddesk_sessions, public.sounddesk_progress to authenticated;
drop policy if exists own_mix on public.sounddesk_sessions;
create policy own_mix on public.sounddesk_sessions for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
drop policy if exists own_lessons on public.sounddesk_progress;
create policy own_lessons on public.sounddesk_progress for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

insert into storage.buckets(id,name,public,file_size_limit)
values ('sounddesk-audio','sounddesk-audio',false,31457280),
       ('sounddesk-library','sounddesk-library',false,31457280)
on conflict(id) do update set public=false,file_size_limit=31457280;

drop policy if exists sounddesk_private on storage.objects;
create policy sounddesk_private on storage.objects for all to authenticated
  using (bucket_id='sounddesk-audio' and (storage.foldername(name))[1]=(select auth.uid())::text)
  with check (bucket_id='sounddesk-audio' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists sounddesk_listen on storage.objects;
create policy sounddesk_listen on storage.objects for select to authenticated
  using (bucket_id='sounddesk-library');
drop policy if exists sounddesk_admin on storage.objects;
create policy sounddesk_admin on storage.objects for all to authenticated
  using (bucket_id='sounddesk-library' and (select auth.jwt())->'app_metadata'->>'sounddesk_admin'='true')
  with check (bucket_id='sounddesk-library' and (select auth.jwt())->'app_metadata'->>'sounddesk_admin'='true');
commit;

-- Optional. After signing up, replace the address below with the verified
-- owner's email. Run only the following statement after removing the dashes.
-- update auth.users set raw_app_meta_data=coalesce(raw_app_meta_data,'{}'::jsonb)
--   || '{"sounddesk_admin":true}'::jsonb
-- where email='your-address@example.com' and email_confirmed_at is not null;
-- Sign out and back in to refresh admin permissions.
