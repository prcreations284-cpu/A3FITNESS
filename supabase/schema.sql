-- A3FITNESS Persistent Supabase Schema
-- Run this once in: Supabase Dashboard -> SQL Editor -> New Query -> Run

create table if not exists public.a3fitness_state (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security with NO public policies.
-- Only the A3FITNESS Express backend (using SUPABASE_SERVICE_ROLE_KEY)
-- can read or write this table. Browser clients cannot access member PII or auth hashes.
alter table public.a3fitness_state enable row level security;

-- Create a public read-only bucket for uploaded gym, blog, trainer, and member images.
-- Uploads are performed exclusively by the A3FITNESS backend using SUPABASE_SERVICE_ROLE_KEY.
insert into storage.buckets (id, name, public)
values ('a3fitness-media', 'a3fitness-media', true)
on conflict (id) do update set public = true;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'A3FITNESS public media read'
  ) then
    create policy "A3FITNESS public media read"
      on storage.objects
      for select
      to public
      using (bucket_id = 'a3fitness-media');
  end if;
end $$;

-- Immediately refresh Supabase's REST API schema cache so the app connects right away.
notify pgrst, 'reload schema';
