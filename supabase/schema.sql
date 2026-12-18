-- Poprawki i koszty — schemat bazy (Supabase / Postgres)
-- Uruchom raz w Supabase: SQL Editor → New query → wklej całość → Run.
-- Potem uruchom seed.sql (dane przeniesione z poprzedniego narzędzia).

-- 1. Tabele dokumentowe: id + dane w JSON (ten sam kształt co w poprzednim narzędziu)
create table if not exists public.tasks    (id text primary key, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
create table if not exists public.comments (id text primary key, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
create table if not exists public.costs    (id text primary key, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
create table if not exists public.config   (id text primary key, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
create table if not exists public.meta     (id text primary key, data jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());

-- 2. Projekty (toole): nazwa jest publiczna; karta (adres, repozytorium, baza, hosting) tylko dla edytorów
create table if not exists public.projects (
  id int primary key,
  position int not null default 0,
  name text not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.project_details (
  id int primary key references public.projects(id) on delete cascade,
  url text, repo text, db text, hosting text, notes text,
  updated_at timestamptz not null default now()
);

-- 3. Kto może edytować (logowanie linkiem z maila)
create table if not exists public.editors (email text primary key, name text not null);

-- 4. Automatyczne updated_at
create or replace function public.touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
do $$ declare t text; begin
  foreach t in array array['tasks','comments','costs','config','meta','projects','project_details'] loop
    execute format('drop trigger if exists touch_%1$s on public.%1$s', t);
    execute format('create trigger touch_%1$s before update on public.%1$s for each row execute function public.touch()', t);
  end loop;
end $$;

-- 5. Czy zalogowana osoba jest edytorem
create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.editors e where lower(e.email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
grant execute on function public.is_editor() to anon, authenticated;

-- 6. Uprawnienia (Row Level Security)
alter table public.tasks    enable row level security;
alter table public.comments enable row level security;
alter table public.costs    enable row level security;
alter table public.config   enable row level security;
alter table public.meta     enable row level security;
alter table public.projects enable row level security;
alter table public.project_details enable row level security;
alter table public.editors  enable row level security;

-- zadania i komentarze: każdy czyta, edytorzy zmieniają
drop policy if exists tasks_read on public.tasks;        create policy tasks_read on public.tasks for select using (true);
drop policy if exists tasks_write on public.tasks;       create policy tasks_write on public.tasks for all to authenticated using (public.is_editor()) with check (public.is_editor());
drop policy if exists comments_read on public.comments;  create policy comments_read on public.comments for select using (true);
drop policy if exists comments_write on public.comments; create policy comments_write on public.comments for all to authenticated using (public.is_editor()) with check (public.is_editor());

-- projekty: każdy czyta nazwy, edytorzy zmieniają; karty projektów tylko edytorzy
drop policy if exists projects_read on public.projects;  create policy projects_read on public.projects for select using (true);
drop policy if exists projects_write on public.projects; create policy projects_write on public.projects for all to authenticated using (public.is_editor()) with check (public.is_editor());
drop policy if exists details_all on public.project_details; create policy details_all on public.project_details for all to authenticated using (public.is_editor()) with check (public.is_editor());

-- koszty, ustawienia, meta: tylko edytorzy
drop policy if exists costs_all on public.costs;   create policy costs_all on public.costs for all to authenticated using (public.is_editor()) with check (public.is_editor());
drop policy if exists config_all on public.config; create policy config_all on public.config for all to authenticated using (public.is_editor()) with check (public.is_editor());
drop policy if exists meta_all on public.meta;     create policy meta_all on public.meta for all to authenticated using (public.is_editor()) with check (public.is_editor());

-- lista edytorów: widzą ją tylko edytorzy (do podpisów komentarzy)
drop policy if exists editors_read on public.editors; create policy editors_read on public.editors for select to authenticated using (public.is_editor());

-- 7. Zmiany na żywo (Realtime)
do $$ begin
  begin alter publication supabase_realtime add table public.tasks;    exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.comments; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.costs;    exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.config;   exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.projects; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.project_details; exception when duplicate_object then null; end;
end $$;
