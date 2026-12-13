-- Atomic onboarding: a rejected member rolls back the whole application.
create or replace function public.creer_adhesion(_tuteur jsonb, _membres jsonb) returns public.adhesions
language plpgsql security invoker set search_path = public as $$
declare a public.adhesions; m jsonb; i integer := 0; debut timestamptz;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if exists(select 1 from public.adhesions where user_id=auth.uid()) then raise exception 'Votre compte possède déjà une adhésion. Consultez votre Espace Membre.'; end if;
  if _tuteur->>'formule' not in ('individuelle','duo') or jsonb_array_length(_membres) <> (case when _tuteur->>'formule'='duo' then 2 else 1 end) then raise exception 'Formule ou membres invalides'; end if;
  if length(trim(_tuteur->>'nom'))=0 or length(trim(_tuteur->>'prenoms'))=0 or length(trim(_tuteur->>'telephone'))<8 then raise exception 'Complétez les coordonnées du tuteur'; end if;
  insert into public.adhesions(nom,prenoms,telephone,whatsapp,email,commune,formule) values(trim(_tuteur->>'nom'),trim(_tuteur->>'prenoms'),_tuteur->>'telephone',coalesce(_tuteur->>'whatsapp',''),nullif(_tuteur->>'email',''),coalesce(_tuteur->>'commune',''),_tuteur->>'formule') returning * into a;
  for m in select value from jsonb_array_elements(_membres) loop
    if length(trim(m->>'nom'))=0 or length(trim(m->>'prenoms'))=0 or (m->>'dateNaissance')::date > current_date then raise exception 'Identité ou date de naissance invalide'; end if;
    debut := now() + i * interval '7 days';
    insert into public.membres(adhesion_id,nom,prenoms,date_naissance,lien,cle_identite,carence_debut,inscrit_le)
    values(a.id,trim(m->>'nom'),trim(m->>'prenoms'),(m->>'dateNaissance')::date,coalesce(m->>'lien',''),m->>'cleIdentite',debut,debut);
    i:=i+1;
  end loop;
  return a;
end $$;
revoke execute on function public.creer_adhesion(jsonb,jsonb) from public, anon;
grant execute on function public.creer_adhesion(jsonb,jsonb) to authenticated;

create or replace function public.remplacer_membre(_adhesion_id uuid,_ancien_id uuid,_membre jsonb) returns void
language plpgsql security invoker set search_path=public as $$
begin
  if not public.est_bureau() then raise exception 'Réservé au bureau'; end if;
  perform 1 from public.membres where id=_ancien_id and adhesion_id=_adhesion_id and statut='decede' for update;
  if not found then raise exception 'Membre non remplaçable'; end if;
  if length(trim(_membre->>'nom'))=0 or length(trim(_membre->>'prenoms'))=0 or (_membre->>'dateNaissance')::date>current_date then raise exception 'Identité invalide'; end if;
  update public.membres set statut='remplace' where id=_ancien_id;
  insert into public.membres(adhesion_id,nom,prenoms,date_naissance,lien,cle_identite,remplace_id) values(_adhesion_id,trim(_membre->>'nom'),trim(_membre->>'prenoms'),(_membre->>'dateNaissance')::date,coalesce(_membre->>'lien','Remplaçant'),_membre->>'cleIdentite',_ancien_id);
end $$;
revoke execute on function public.remplacer_membre(uuid,uuid,jsonb) from public,anon;
grant execute on function public.remplacer_membre(uuid,uuid,jsonb) to authenticated;

-- Serialize payment effects and prevent replay: only the verification service can call this.
create or replace function public.enregistrer_paiement(_user_id uuid,_adhesion_id uuid,_type text,_montant numeric,_transaction_id text,_lie_a uuid default null) returns void
language plpgsql security definer set search_path=public as $$
declare a public.adhesions; f numeric; attendu numeric; deja numeric; p public.prets; r public.reconstitutions; effectif integer;
begin
  select * into a from public.adhesions where id=_adhesion_id and user_id=_user_id for update;
  if not found then raise exception 'Adhésion introuvable'; end if;
  if exists(select 1 from public.paiements where transaction_id=_transaction_id and adhesion_id=a.id and type=_type and lie_a is not distinct from _lie_a) then return; end if;
  f:=case when a.formule='duo' then 8000 else 4000 end;
  if _type='adhesion' then
    if a.statut<>'attente_paiement' then raise exception 'Adhésion déjà payée'; end if;
    attendu:=case when a.formule='duo' then 15000 else 10000 end;
  elsif a.statut<>'active' then raise exception 'Adhésion non active';
  elsif _type='carence' then
    select count(*) into effectif from public.membres where adhesion_id=a.id and statut='actif' and inscrit_le<=now() and carences_payees<4000;
    if effectif=0 then raise exception 'Aucune carence à payer'; end if;
    attendu:=effectif*500;
  elsif _type='reconstitution' then
    select * into r from public.reconstitutions where id=_lie_a;
    if not found or r.created_at<=a.created_at or exists(select 1 from public.dossiers where id=r.dossier_id and adhesion_id=a.id) then raise exception 'Reconstitution non due'; end if;
    if exists(select 1 from public.paiements where adhesion_id=a.id and type='reconstitution' and lie_a=_lie_a) then raise exception 'Reconstitution déjà réglée'; end if;
    attendu:=r.montant_par_adherent;
  elsif _type='remboursement_pret' then
    select * into p from public.prets where id=_lie_a and adhesion_id=a.id and statut='approuve' for update;
    if not found then raise exception 'Prêt non remboursable'; end if;
    select coalesce(sum(montant),0) into deja from public.paiements where lie_a=p.id and type='remboursement_pret';
    attendu:=least(ceil(p.montant/p.mois),p.montant-deja);
  else raise exception 'Type de paiement invalide'; end if;
  if _montant<>attendu or attendu<=0 then raise exception 'Le montant ne correspond pas à la somme due'; end if;
  insert into public.paiements(adhesion_id,type,montant,transaction_id,lie_a) values(a.id,_type,_montant,_transaction_id,_lie_a);
  if _type='adhesion' then
    update public.adhesions set statut='active' where id=a.id;
    update public.membres set carence_debut=now()+case when inscrit_le>a.created_at+interval '1 day' then interval '7 days' else interval '0 days' end, inscrit_le=now()+case when inscrit_le>a.created_at+interval '1 day' then interval '7 days' else interval '0 days' end where adhesion_id=a.id;
  elsif _type='carence' then
    update public.membres set carences_payees=least(4000,carences_payees+500) where adhesion_id=a.id and statut='actif' and inscrit_le<=now() and carences_payees<4000;
  elsif _type='remboursement_pret' and deja+_montant>=p.montant then update public.prets set statut='solde' where id=p.id; end if;
end $$;
revoke execute on function public.enregistrer_paiement(uuid,uuid,text,numeric,text,uuid) from public,anon,authenticated;
grant execute on function public.enregistrer_paiement(uuid,uuid,text,numeric,text,uuid) to service_role;

create or replace function public.verifier_demande_pret() returns trigger language plpgsql set search_path=public as $$
declare a public.adhesions; ancien integer; plafond numeric;
begin
  if tg_op='INSERT' then
    select * into a from public.adhesions where id=new.adhesion_id;
    if a.statut<>'active' or not exists(select 1 from public.membres where adhesion_id=a.id and statut='actif' and carences_payees>=4000 and carence_debut<=now()-interval '8 months') then raise exception 'Prêt disponible après 8 mois de carences'; end if;
    select greatest(0,extract(year from age(now(),min(carence_debut)))::integer*12+extract(month from age(now(),min(carence_debut)))::integer) into ancien from public.membres where adhesion_id=a.id and statut='actif' and carences_payees>=4000;
    plafond:=least(500000,50000+floor((ancien-8)/12.0)*50000);
    if new.montant<50000 or new.montant>plafond then raise exception 'Montant hors plafond autorisé'; end if;
    if exists(select 1 from public.prets where adhesion_id=a.id and statut in ('demande','approuve')) then raise exception 'Un prêt est déjà en cours'; end if;
  end if;
  return new;
end $$;
create trigger verifier_demande_pret before insert on public.prets for each row execute function public.verifier_demande_pret();

create or replace function public.verifier_dossier() returns trigger language plpgsql set search_path=public as $$
begin
  if not exists(select 1 from public.membres where id=new.membre_id and adhesion_id=new.adhesion_id) then raise exception 'Ce membre ne dépend pas de cette adhésion'; end if;
  if new.date_deces>current_date then raise exception 'Date de décès future interdite'; end if;
  if tg_op='INSERT' then
    if exists(select 1 from public.dossiers where membre_id=new.membre_id and etape<>'refuse') then raise exception 'Un dossier existe déjà pour ce membre'; end if;
    if length(trim(new.declarant))=0 or length(trim(new.telephone_declarant))<8 then raise exception 'Complétez les coordonnées du déclarant'; end if;
  elsif new.etape<>old.etape then
    if not ((old.etape='soumis' and new.etape='verification') or (old.etape='verification' and new.etape in ('valide','refuse')) or (old.etape='valide' and new.etape='paye')) then raise exception 'Étape non autorisée'; end if;
    if new.etape='valide' then update public.membres set statut='decede' where id=new.membre_id; end if;
  end if;
  return new;
end $$;
create trigger verifier_dossier before insert or update on public.dossiers for each row execute function public.verifier_dossier();

-- Queue preparation is atomic and idempotent per member/day/reason.
alter table public.relances add column cle_automatique text unique;
alter table public.relances add column statut text not null default 'manuel';
alter table public.relances add column erreur text;
grant update on public.relances to service_role;
