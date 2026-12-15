-- LE GARROT — actualités éditoriales
-- Public read access is limited to published articles; all editorial writes require a Bureau role.
create table if not exists public.actualites (
  id uuid primary key default gen_random_uuid(),
  titre text not null check (length(btrim(titre)) between 5 and 180),
  slug text not null unique,
  chapeau text not null default '',
  categorie text not null default 'Vie de la mutuelle',
  contenu jsonb not null default '[]'::jsonb,
  image_couverture text,
  image_alt text not null default '',
  auteur text not null default 'LE GARROT',
  statut text not null default 'brouillon' check (statut in ('brouillon','publie','archive')),
  a_la_une boolean not null default false,
  meta_titre text,
  meta_description text,
  temps_lecture integer not null default 1 check (temps_lecture between 1 and 60),
  publie_le timestamptz,
  cree_par uuid,
  modifie_par uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint actualites_contenu_array check (jsonb_typeof(contenu) = 'array')
);
create index if not exists actualites_publication_idx on public.actualites (statut, publie_le desc) where statut = 'publie';
create index if not exists actualites_une_idx on public.actualites (a_la_une, publie_le desc) where statut = 'publie';
create index if not exists actualites_categorie_idx on public.actualites (categorie, publie_le desc);
alter table public.actualites enable row level security;
drop policy if exists actualites_public_read on public.actualites;
create policy actualites_public_read on public.actualites for select to anonymous, authenticated using (statut = 'publie' and publie_le is not null and publie_le <= now());
drop policy if exists actualites_bureau_read on public.actualites;
create policy actualites_bureau_read on public.actualites for select to authenticated using (public.est_bureau());
drop policy if exists actualites_bureau_insert on public.actualites;
create policy actualites_bureau_insert on public.actualites for insert to authenticated with check (public.est_bureau() and cree_par = auth.uid());
drop policy if exists actualites_bureau_update on public.actualites;
create policy actualites_bureau_update on public.actualites for update to authenticated using (public.est_bureau()) with check (public.est_bureau());
drop policy if exists actualites_bureau_delete on public.actualites;
create policy actualites_bureau_delete on public.actualites for delete to authenticated using (public.est_bureau());
grant select on public.actualites to anonymous, authenticated;
grant insert, update, delete on public.actualites to authenticated;
create or replace function public.actualites_set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists actualites_updated_at on public.actualites;
create trigger actualites_updated_at before update on public.actualites for each row execute function public.actualites_set_updated_at();
