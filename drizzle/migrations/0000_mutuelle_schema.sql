create type public.app_role as enum ('admin','bureau','adherent');
create table public.user_roles (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade not null, role public.app_role not null, unique (user_id, role));
grant select on public.user_roles to authenticated; grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create or replace function public.has_role(_user_id uuid, _role public.app_role) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;
create or replace function public.est_bureau() returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.user_roles where user_id = auth.uid() and role in ('admin','bureau')) $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.est_bureau() from public, anon;
grant execute on function public.est_bureau() to authenticated, service_role;
create policy "Lire ses rôles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()) or (select public.est_bureau()));

create or replace function public.premier_admin() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.user_roles(user_id, role) values (new.id, 'adherent');
  if not exists (select 1 from public.user_roles where role = 'admin') then insert into public.user_roles(user_id, role) values (new.id, 'admin'); end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.premier_admin();

create or replace function public.attribuer_role(_email text, _role public.app_role) returns void language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'Réservé à l''administrateur'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(_email));
  if uid is null then raise exception 'Aucun compte avec cet e-mail'; end if;
  insert into public.user_roles(user_id, role) values (uid, _role) on conflict do nothing;
end $$;
revoke execute on function public.attribuer_role(text, public.app_role) from public, anon;
grant execute on function public.attribuer_role(text, public.app_role) to authenticated;

create sequence public.adhesion_numero_seq;
grant usage on sequence public.adhesion_numero_seq to authenticated;
create table public.adhesions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  numero text not null unique default 'MAG-' || lpad(nextval('public.adhesion_numero_seq')::text, 5, '0'),
  nom text not null, prenoms text not null, telephone text not null, whatsapp text not null default '', email text, commune text not null default '',
  formule text not null check (formule in ('individuelle','duo')),
  statut text not null default 'attente_paiement' check (statut in ('attente_paiement','active','suspendue')),
  created_at timestamptz not null default now());
create index on public.adhesions (user_id);
create table public.membres (
  id uuid primary key default gen_random_uuid(),
  adhesion_id uuid not null references public.adhesions(id) on delete cascade,
  nom text not null, prenoms text not null, date_naissance date not null, lien text not null default '',
  cle_identite text not null,
  statut text not null default 'actif' check (statut in ('actif','decede','remplace')),
  carence_debut timestamptz not null default now(), inscrit_le timestamptz not null default now(),
  carences_payees numeric not null default 0, remplace_id uuid references public.membres(id),
  created_at timestamptz not null default now());
create index on public.membres (adhesion_id);
create index on public.membres (remplace_id);
create unique index membres_identite_unique on public.membres (cle_identite) where statut <> 'remplace';
create table public.paiements (
  id uuid primary key default gen_random_uuid(),
  adhesion_id uuid not null references public.adhesions(id) on delete cascade,
  type text not null check (type in ('adhesion','carence','reconstitution','remboursement_pret')),
  montant numeric not null, transaction_id text not null unique, lie_a uuid,
  created_at timestamptz not null default now());
create index on public.paiements (adhesion_id);
create table public.dossiers (
  id uuid primary key default gen_random_uuid(),
  adhesion_id uuid not null references public.adhesions(id) on delete cascade,
  membre_id uuid not null references public.membres(id),
  date_deces date not null, declarant text not null default '', telephone_declarant text not null default '',
  pieces text[] not null default '{}', commentaire text not null default '',
  etape text not null default 'soumis' check (etape in ('soumis','verification','valide','refuse','paye')),
  historique jsonb not null default '[]',
  created_at timestamptz not null default now());
create index on public.dossiers (adhesion_id);
create index on public.dossiers (membre_id);
create table public.prets (
  id uuid primary key default gen_random_uuid(),
  adhesion_id uuid not null references public.adhesions(id) on delete cascade,
  montant numeric not null check (montant > 0), mois int not null check (mois between 1 and 24), motif text not null default '',
  statut text not null default 'demande' check (statut in ('demande','approuve','refuse','solde')),
  created_at timestamptz not null default now());
create index on public.prets (adhesion_id);
create table public.reconstitutions (
  id uuid primary key default gen_random_uuid(),
  dossier_id uuid not null references public.dossiers(id) on delete cascade,
  montant_par_adherent numeric not null check (montant_par_adherent > 0),
  created_at timestamptz not null default now());
create index on public.reconstitutions (dossier_id);
create table public.relances (
  id uuid primary key default gen_random_uuid(),
  adhesion_id uuid not null references public.adhesions(id) on delete cascade,
  canal text not null, motif text not null, created_at timestamptz not null default now());
create index on public.relances (adhesion_id);

grant select, insert, update on public.adhesions, public.membres, public.dossiers, public.prets to authenticated;
grant select on public.paiements, public.reconstitutions to authenticated;
grant insert on public.reconstitutions to authenticated;
grant select, insert on public.relances to authenticated;
grant all on public.adhesions, public.membres, public.paiements, public.dossiers, public.prets, public.reconstitutions, public.relances to service_role;
alter table public.adhesions enable row level security; alter table public.membres enable row level security;
alter table public.paiements enable row level security; alter table public.dossiers enable row level security;
alter table public.prets enable row level security; alter table public.reconstitutions enable row level security;
alter table public.relances enable row level security;

create policy "voir adhesions" on public.adhesions for select to authenticated using (user_id = (select auth.uid()) or (select public.est_bureau()));
create policy "creer adhesion" on public.adhesions for insert to authenticated with check (user_id = (select auth.uid()) and statut = 'attente_paiement');
create policy "maj adhesion bureau" on public.adhesions for update to authenticated using ((select public.est_bureau())) with check ((select public.est_bureau()));

create policy "voir membres" on public.membres for select to authenticated using (adhesion_id in (select id from public.adhesions where user_id = (select auth.uid())) or (select public.est_bureau()));
create policy "ajouter membre" on public.membres for insert to authenticated with check ((adhesion_id in (select id from public.adhesions where user_id = (select auth.uid())) and carences_payees = 0 and statut = 'actif') or (select public.est_bureau()));
create policy "maj membre bureau" on public.membres for update to authenticated using ((select public.est_bureau())) with check ((select public.est_bureau()));

create policy "voir paiements" on public.paiements for select to authenticated using (adhesion_id in (select id from public.adhesions where user_id = (select auth.uid())) or (select public.est_bureau()));

create policy "voir dossiers" on public.dossiers for select to authenticated using (adhesion_id in (select id from public.adhesions where user_id = (select auth.uid())) or (select public.est_bureau()));
create policy "deposer dossier" on public.dossiers for insert to authenticated with check ((adhesion_id in (select id from public.adhesions where user_id = (select auth.uid())) and etape = 'soumis') or (select public.est_bureau()));
create policy "maj dossier bureau" on public.dossiers for update to authenticated using ((select public.est_bureau())) with check ((select public.est_bureau()));

create policy "voir prets" on public.prets for select to authenticated using (adhesion_id in (select id from public.adhesions where user_id = (select auth.uid())) or (select public.est_bureau()));
create policy "demander pret" on public.prets for insert to authenticated with check ((adhesion_id in (select id from public.adhesions where user_id = (select auth.uid())) and statut = 'demande') or (select public.est_bureau()));
create policy "maj pret bureau" on public.prets for update to authenticated using ((select public.est_bureau())) with check ((select public.est_bureau()));

create policy "voir reconstitutions" on public.reconstitutions for select to authenticated using (true);
create policy "lancer reconstitution" on public.reconstitutions for insert to authenticated with check ((select public.est_bureau()));

create policy "voir relances" on public.relances for select to authenticated using ((select public.est_bureau()));
create policy "noter relance" on public.relances for insert to authenticated with check ((select public.est_bureau()));

insert into storage.objects (bucket_id, name) select 'x','x' where false;
create policy "pieces lecture" on storage.objects for select to authenticated using (bucket_id = 'pieces-deces' and (((storage.foldername(name))[1])::uuid in (select id from public.adhesions where user_id = (select auth.uid())) or (select public.est_bureau())));
create policy "pieces envoi" on storage.objects for insert to authenticated with check (bucket_id = 'pieces-deces' and (((storage.foldername(name))[1])::uuid in (select id from public.adhesions where user_id = (select auth.uid())) or (select public.est_bureau())));