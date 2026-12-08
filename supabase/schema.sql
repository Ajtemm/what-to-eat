-- Šta da jedem? – remote store. Run in Supabase SQL editor.

create table if not exists public.recipes (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz default now()
);

create table if not exists public.ingredients (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz default now()
);

create table if not exists public.substitutions (
  ingredient_id text primary key,
  data jsonb not null, -- array of Substitute
  updated_at timestamptz not null default now(),
  created_at timestamptz default now()
);

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists recipes_set_updated_at on public.recipes;
create trigger recipes_set_updated_at before update on public.recipes
  for each row execute function public.set_updated_at();
drop trigger if exists ingredients_set_updated_at on public.ingredients;
create trigger ingredients_set_updated_at before update on public.ingredients
  for each row execute function public.set_updated_at();
drop trigger if exists substitutions_set_updated_at on public.substitutions;
create trigger substitutions_set_updated_at before update on public.substitutions
  for each row execute function public.set_updated_at();

create index if not exists recipes_updated_at_idx on public.recipes (updated_at);
create index if not exists ingredients_updated_at_idx on public.ingredients (updated_at);
create index if not exists substitutions_updated_at_idx on public.substitutions (updated_at);

-- Read-only for the app; writes only with the service key (bypasses RLS).
alter table public.recipes enable row level security;
alter table public.ingredients enable row level security;
alter table public.substitutions enable row level security;

drop policy if exists "public read" on public.recipes;
create policy "public read" on public.recipes for select to anon, authenticated using (true);
drop policy if exists "public read" on public.ingredients;
create policy "public read" on public.ingredients for select to anon, authenticated using (true);
drop policy if exists "public read" on public.substitutions;
create policy "public read" on public.substitutions for select to anon, authenticated using (true);

-- Explicit grants (newer projects don't always expose new tables to the Data API automatically).
grant usage on schema public to anon, authenticated, service_role;
grant select on public.recipes, public.ingredients, public.substitutions to anon, authenticated;
grant all on public.recipes, public.ingredients, public.substitutions to service_role;
