-- ============================================================================
-- SVGlab — Supabase Database Schema & Row Level Security (RLS)
-- Ejecuta este script una sola vez en: Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Tabla de proyectos (multi-slide) por usuario
create table if not exists public.svglab_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  slides jsonb not null,
  slide_count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_svglab_projects_user_updated on public.svglab_projects (user_id, updated_at desc);

-- 2. Tabla de biblioteca personal (formas, categorías y paletas custom)
create table if not exists public.svglab_library (
  user_id uuid primary key references auth.users(id) on delete cascade,
  custom_shapes jsonb not null default '[]'::jsonb,
  custom_categories jsonb not null default '[]'::jsonb,
  custom_palettes jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Activar Row Level Security (RLS) estricto: cada usuario SOLO ve sus propios datos
alter table public.svglab_projects enable row level security;
alter table public.svglab_library enable row level security;

-- Permisos de tabla para usuarios autenticados (RLS restringe cada fila por auth.uid())
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.svglab_projects to authenticated;
grant select, insert, update, delete on table public.svglab_library to authenticated;

-- Políticas para svglab_projects
drop policy if exists "svglab_projects_select_own" on public.svglab_projects;
create policy "svglab_projects_select_own"
  on public.svglab_projects for select
  using (auth.uid() = user_id);

drop policy if exists "svglab_projects_insert_own" on public.svglab_projects;
create policy "svglab_projects_insert_own"
  on public.svglab_projects for insert
  with check (auth.uid() = user_id);

drop policy if exists "svglab_projects_update_own" on public.svglab_projects;
create policy "svglab_projects_update_own"
  on public.svglab_projects for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "svglab_projects_delete_own" on public.svglab_projects;
create policy "svglab_projects_delete_own"
  on public.svglab_projects for delete
  using (auth.uid() = user_id);

-- Políticas para svglab_library
drop policy if exists "svglab_library_select_own" on public.svglab_library;
create policy "svglab_library_select_own"
  on public.svglab_library for select
  using (auth.uid() = user_id);

drop policy if exists "svglab_library_insert_own" on public.svglab_library;
create policy "svglab_library_insert_own"
  on public.svglab_library for insert
  with check (auth.uid() = user_id);

drop policy if exists "svglab_library_update_own" on public.svglab_library;
create policy "svglab_library_update_own"
  on public.svglab_library for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "svglab_library_delete_own" on public.svglab_library;
create policy "svglab_library_delete_own"
  on public.svglab_library for delete
  using (auth.uid() = user_id);
