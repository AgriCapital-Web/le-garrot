-- Supabase runtime migration for LE GARROT.
-- The core relational schema was created by the adapted historical migrations.
-- This file records the Supabase-specific auth, storage, payment and scheduled-task deltas.

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values
 ('actualites','actualites',true,104857600,array['image/jpeg','image/png','image/webp','image/avif','image/gif','video/mp4','video/webm']),
 ('documents-prives','documents-prives',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Actualites publiques en lecture" on storage.objects;
create policy "Actualites publiques en lecture" on storage.objects for select to anon,authenticated using(bucket_id='actualites');
drop policy if exists "Bureau publie les medias actualites" on storage.objects;
create policy "Bureau publie les medias actualites" on storage.objects for insert to authenticated with check(bucket_id='actualites' and public.has_permission(auth.uid(),'communication.manage'));
drop policy if exists "Bureau modifie les medias actualites" on storage.objects;
create policy "Bureau modifie les medias actualites" on storage.objects for update to authenticated using(bucket_id='actualites' and public.has_permission(auth.uid(),'communication.manage')) with check(bucket_id='actualites' and public.has_permission(auth.uid(),'communication.manage'));
drop policy if exists "Bureau supprime les medias actualites" on storage.objects;
create policy "Bureau supprime les medias actualites" on storage.objects for delete to authenticated using(bucket_id='actualites' and public.has_permission(auth.uid(),'communication.manage'));
drop policy if exists "Acces prive aux pieces autorisees" on storage.objects;
create policy "Acces prive aux pieces autorisees" on storage.objects for select to authenticated using(bucket_id='documents-prives' and (public.est_bureau() or exists(select 1 from public.adhesions a where a.id::text=split_part(name,'/',1) and a.user_id=auth.uid() and a.archive_at is null)));
drop policy if exists "Depot prive des pieces autorisees" on storage.objects;
create policy "Depot prive des pieces autorisees" on storage.objects for insert to authenticated with check(bucket_id='documents-prives' and (public.est_bureau() or exists(select 1 from public.adhesions a where a.id::text=split_part(name,'/',1) and a.user_id=auth.uid() and a.archive_at is null)));
drop policy if exists "Bureau gere les pieces privees" on storage.objects;
create policy "Bureau gere les pieces privees" on storage.objects for update to authenticated using(bucket_id='documents-prives' and public.est_bureau()) with check(bucket_id='documents-prives' and public.est_bureau());
drop policy if exists "Bureau supprime les pieces privees" on storage.objects;
create policy "Bureau supprime les pieces privees" on storage.objects for delete to authenticated using(bucket_id='documents-prives' and public.est_bureau());

create or replace function public.resoudre_email_bureau(_username text)
returns text language sql stable security definer
set search_path=public,auth,pg_temp as $$
 select u.email
 from public.user_profiles p join auth.users u on u.id=p.user_id
 where lower(p.username)=lower(trim(coalesce(_username,'')))
 and exists(select 1 from public.user_roles ur where ur.user_id=p.user_id and ur.role::text in ('super_admin','admin','bureau'))
 limit 1
$$;
revoke all on function public.resoudre_email_bureau(text) from public;
grant execute on function public.resoudre_email_bureau(text) to anon,authenticated;

create or replace function public.verifier_acces_membre(_numero text,_telephone text)
returns text language plpgsql stable security definer
set search_path=public,auth,pg_temp as $$
declare v_numero text:=upper(trim(coalesce(_numero,'')));v_phone text:=regexp_replace(coalesce(_telephone,''),'[^0-9]','','g');v_email text;
begin
 if length(v_phone)=10 and left(v_phone,1)='0' then v_phone:='225'||v_phone;end if;
 if v_numero !~ '^[A-Z0-9][A-Z0-9_-]{2,31}$' or length(v_phone)<8 or length(v_phone)>15 then return null;end if;
 select u.email into v_email
 from public.adhesions a left join auth.users u on u.id=a.user_id
 where upper(a.numero)=v_numero and a.archive_at is null and a.statut<>'archivee'
 and (
  regexp_replace(coalesce(a.telephone,''),'[^0-9]','','g')=v_phone
  or regexp_replace(coalesce(a.whatsapp,''),'[^0-9]','','g')=v_phone
  or regexp_replace(coalesce(a.telephone_secondaire,''),'[^0-9]','','g')=v_phone
  or (length(regexp_replace(coalesce(a.telephone,''),'[^0-9]','','g'))=10 and left(regexp_replace(coalesce(a.telephone,''),'[^0-9]','','g'),1)='0' and '225'||regexp_replace(coalesce(a.telephone,''),'[^0-9]','','g')=v_phone)
  or (length(regexp_replace(coalesce(a.whatsapp,''),'[^0-9]','','g'))=10 and left(regexp_replace(coalesce(a.whatsapp,''),'[^0-9]','','g'),1)='0' and '225'||regexp_replace(coalesce(a.whatsapp,''),'[^0-9]','','g')=v_phone)
  or (length(regexp_replace(coalesce(a.telephone_secondaire,''),'[^0-9]','','g'))=10 and left(regexp_replace(coalesce(a.telephone_secondaire,''),'[^0-9]','','g'),1)='0' and '225'||regexp_replace(coalesce(a.telephone_secondaire,''),'[^0-9]','','g')=v_phone)
 )
 and (a.user_id is null or not exists(select 1 from public.user_roles ur where ur.user_id=a.user_id and ur.role::text in ('admin','bureau','super_admin')))
 limit 1;
 if v_email is not null then return v_email;end if;
 if exists(select 1 from public.adhesions a where upper(a.numero)=v_numero and a.archive_at is null and a.statut<>'archivee' and a.user_id is null and (
  regexp_replace(coalesce(a.telephone,''),'[^0-9]','','g')=v_phone
  or regexp_replace(coalesce(a.whatsapp,''),'[^0-9]','','g')=v_phone
  or regexp_replace(coalesce(a.telephone_secondaire,''),'[^0-9]','','g')=v_phone
  or (length(regexp_replace(coalesce(a.telephone,''),'[^0-9]','','g'))=10 and left(regexp_replace(coalesce(a.telephone,''),'[^0-9]','','g'),1)='0' and '225'||regexp_replace(coalesce(a.telephone,''),'[^0-9]','','g')=v_phone)
  or (length(regexp_replace(coalesce(a.whatsapp,''),'[^0-9]','','g'))=10 and left(regexp_replace(coalesce(a.whatsapp,''),'[^0-9]','','g'),1)='0' and '225'||regexp_replace(coalesce(a.whatsapp,''),'[^0-9]','','g')=v_phone)
  or (length(regexp_replace(coalesce(a.telephone_secondaire,''),'[^0-9]','','g'))=10 and left(regexp_replace(coalesce(a.telephone_secondaire,''),'[^0-9]','','g'),1)='0' and '225'||regexp_replace(coalesce(a.telephone_secondaire,''),'[^0-9]','','g')=v_phone)
 )) then return 'm-'||substr(md5('garrot-member-email:'||v_numero),1,28)||'@members.legarrot.ci';end if;
 return null;
end
$$;
revoke all on function public.verifier_acces_membre(text,text) from public;
grant execute on function public.verifier_acces_membre(text,text) to anon,authenticated;

create or replace function public.consommer_limites_auth(_ip_hash text,_account_ip_hash text,_account_hash text)
returns boolean language plpgsql volatile security definer
set search_path=public,pg_temp as $$
declare a integer;b integer;c integer;
begin
 insert into public.api_rate_limits as l(key_hash,window_started_at,attempt_count,updated_at) values(_ip_hash,now(),1,now())
 on conflict(key_hash) do update set attempt_count=case when l.window_started_at<now()-interval '15 minutes' then 1 else l.attempt_count+1 end,window_started_at=case when l.window_started_at<now()-interval '15 minutes' then now() else l.window_started_at end,updated_at=now() returning attempt_count into a;
 insert into public.api_rate_limits as l(key_hash,window_started_at,attempt_count,updated_at) values(_account_ip_hash,now(),1,now())
 on conflict(key_hash) do update set attempt_count=case when l.window_started_at<now()-interval '15 minutes' then 1 else l.attempt_count+1 end,window_started_at=case when l.window_started_at<now()-interval '15 minutes' then now() else l.window_started_at end,updated_at=now() returning attempt_count into b;
 insert into public.api_rate_limits as l(key_hash,window_started_at,attempt_count,updated_at) values(_account_hash,now(),1,now())
 on conflict(key_hash) do update set attempt_count=case when l.window_started_at<now()-interval '15 minutes' then 1 else l.attempt_count+1 end,window_started_at=case when l.window_started_at<now()-interval '15 minutes' then now() else l.window_started_at end,updated_at=now() returning attempt_count into c;
 return a<=25 and b<=8 and c<=12;
end $$;
revoke all on function public.consommer_limites_auth(text,text,text) from public;
grant execute on function public.consommer_limites_auth(text,text,text) to anon,authenticated;

create or replace function public.bootstrap_super_admin()
returns jsonb language plpgsql security definer
set search_path=public,auth,pg_temp as $$
declare v_email text;v_user_id uuid:=auth.uid();
begin
 if v_user_id is null then raise exception 'Connexion requise.';end if;
 select lower(email) into v_email from auth.users where id=v_user_id;
 if v_email is distinct from 'innocentkoffi1@gmail.com' then raise exception 'Adresse de compte non autorisée.';end if;
 if exists(select 1 from public.user_roles where role::text='super_admin') then raise exception 'Le super administrateur est déjà initialisé.';end if;
 if exists(select 1 from public.user_profiles where lower(username)='garrotadmin') then raise exception 'Le nom d’utilisateur est déjà utilisé.';end if;
 insert into public.user_profiles(user_id,username,is_active,temporary_password_expires_at) values(v_user_id,'garrotadmin',false,now()+interval '365 days');
 insert into public.user_roles(user_id,role,force_password_change) values(v_user_id,'super_admin'::public.app_role,true);
 return jsonb_build_object('ok',true,'username','garrotadmin','force_password_change',true);
end $$;
revoke all on function public.bootstrap_super_admin() from public,anon;
grant execute on function public.bootstrap_super_admin() to authenticated;

drop policy if exists "Depot public temporaire adhesion" on storage.objects;
create policy "Depot public temporaire adhesion" on storage.objects for insert to anon with check (
 bucket_id='documents-prives' and name~*'^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,90}$'
 and coalesce((metadata->>'size')::bigint,0)<=10485760
 and lower(coalesce(metadata->>'mimetype','')) in ('application/pdf','image/jpeg','image/png','image/webp')
);
drop policy if exists "Photos deces publiques sept jours" on storage.objects;
create policy "Photos deces publiques sept jours" on storage.objects for select to authenticated using (
 bucket_id='documents-prives' and coalesce(auth.jwt()->>'is_anonymous','false')='true'
 and exists(select 1 from public.dossiers d where d.photo_key=name and d.etape in ('valide','paye') and d.created_at>=now()-interval '7 days')
);
drop policy if exists "Photos tuteur publiques" on storage.objects;
create policy "Photos tuteur publiques" on storage.objects for select to authenticated using (
 bucket_id='documents-prives' and coalesce(auth.jwt()->>'is_anonymous','false')='true'
 and exists(select 1 from public.adhesion_documents ad join public.membres m on m.id=ad.membre_id join public.adhesions a on a.id=ad.adhesion_id where ad.object_key=name and ad.document_type='photo_tuteur' and m.statut='actif' and a.archive_at is null)
);

create or replace function public.desinscrire_newsletter(_token text)
returns boolean language plpgsql security definer
set search_path=public,extensions,pg_temp as $$
declare v_count integer;
begin
 if _token is null or _token !~ '^[a-f0-9]{64}$' then return false;end if;
 update public.newsletter_abonnes set statut='desinscrit',unsubscribe_token_hash=null,updated_at=now()
 where unsubscribe_token_hash=encode(digest(_token,'sha256'),'hex');
 get diagnostics v_count=row_count;return v_count>0;
end $$;
revoke all on function public.desinscrire_newsletter(text) from public;
grant execute on function public.desinscrire_newsletter(text) to anon,authenticated;

create or replace function public.lister_abonnements_push(_meeting_id uuid default null)
returns table(id uuid,endpoint text,p256dh text,auth_key text)
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.has_permission(auth.uid(),'garrot_comm.access') then raise exception 'Accès Garrot_Comm non autorisé.';end if;
 return query select distinct ps.id,ps.endpoint,ps.p256dh,ps.auth from public.push_subscriptions ps
 join public.user_roles ur on ur.user_id=ps.user_id join public.app_roles ar on ar.role_key=ur.role::text and ar.active=true
 join public.app_role_permissions arp on arp.role_id=ar.id and arp.permission_key='garrot_comm.access'
 where ps.statut='actif' and ps.user_id<>auth.uid()
 and (_meeting_id is null or not exists(select 1 from public.garrot_comm_participants gp where gp.meeting_id=_meeting_id and gp.user_id=ps.user_id and gp.left_at is null));
end $$;
revoke all on function public.lister_abonnements_push(uuid) from public,anon;
grant execute on function public.lister_abonnements_push(uuid) to authenticated;

create or replace function public.marquer_abonnement_push_expire(_subscription_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null or not public.has_permission(auth.uid(),'garrot_comm.access') then raise exception 'Accès Garrot_Comm non autorisé.';end if;
 update public.push_subscriptions set statut='expire',updated_at=now() where id=_subscription_id;return found;
end $$;
revoke all on function public.marquer_abonnement_push_expire(uuid) from public,anon;
grant execute on function public.marquer_abonnement_push_expire(uuid) to authenticated;

create or replace function public.preparer_relances_quotidiennes_cron()
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare v_count integer;
begin
 insert into public.relances(adhesion_id,canal,motif,cle_automatique,statut)
 select a.id,case when regexp_replace(coalesce(a.whatsapp,a.telephone,''),'[^0-9]','','g') like '225%' then 'sms' else 'whatsapp' end,
 'Bonjour '||a.prenoms||', LE GARROT vous rappelle un retard de '||to_char(public.montant_retard_adhesion(a.id),'FM999G999G999')||' FCFA (dossier '||a.numero||'). Merci de régulariser.',
 'quotidienne:'||current_date::text||':'||a.id::text,'a_envoyer'
 from public.adhesions a where a.statut='active' and a.validation_statut='valide' and public.montant_retard_adhesion(a.id)>0
 on conflict(cle_automatique) where cle_automatique is not null do nothing;
 get diagnostics v_count=row_count;
 insert into public.notifications(user_id,adhesion_id,type,titre,message,delivery_channel,metadata)
 select a.user_id,a.id,'relance','Rappel de cotisation',
 'Bonjour '||a.prenoms||', LE GARROT vous rappelle un retard de '||to_char(public.montant_retard_adhesion(a.id),'FM999G999G999')||' FCFA (dossier '||a.numero||'). Merci de régulariser.',
 case when regexp_replace(coalesce(a.whatsapp,a.telephone,''),'[^0-9]','','g') like '225%' then 'sms' else 'whatsapp' end,
 jsonb_build_object('cle_automatique','quotidienne:'||current_date::text||':'||a.id::text)
 from public.adhesions a where a.statut='active' and a.validation_statut='valide' and public.montant_retard_adhesion(a.id)>0
 on conflict do nothing;
 return v_count;
end $$;
revoke all on function public.preparer_relances_quotidiennes_cron() from public,anon,authenticated;
grant execute on function public.preparer_relances_quotidiennes_cron() to postgres;

create or replace function public.enregistrer_paiement(
 _user_id uuid,_adhesion_id uuid,_type text,_montant numeric,_transaction_id text,_lie_a uuid default null
) returns void language plpgsql security definer set search_path=public,auth,pg_temp as $$
declare a public.adhesions;attendu numeric;deja numeric;p public.prets;r public.reconstitutions;effectif integer;
begin
 if auth.uid() is distinct from _user_id and not public.est_bureau() then raise exception 'Accès refusé pour cet adhérent.';end if;
 if _montant is null or _montant<=0 or coalesce(trim(_transaction_id),'')='' then raise exception 'Référence ou montant de paiement invalide.';end if;
 select * into a from public.adhesions where id=_adhesion_id and user_id=_user_id for update;
 if not found then raise exception 'Adhésion introuvable';end if;
 if exists(select 1 from public.paiements where transaction_id=_transaction_id) then
  if exists(select 1 from public.paiements where transaction_id=_transaction_id and adhesion_id=a.id and type=_type and lie_a is not distinct from _lie_a and montant=_montant) then return;end if;
  raise exception 'Cette transaction a déjà été utilisée.';
 end if;
 if _type='adhesion' then
  if a.statut<>'attente_paiement' then raise exception 'Adhésion déjà payée';end if;
  select count(*) into effectif from public.membres where adhesion_id=a.id and statut in ('actif','decede','remplace','retire');
  attendu:=coalesce(a.montant_adhesion,6000+greatest(0,coalesce(a.effectif_total,effectif,1)-1)*5000);
 elsif a.statut<>'active' then raise exception 'Adhésion non active';
 elsif _type='carence' then
  select coalesce(sum(greatest(0,least(8,greatest(0,floor(extract(epoch from (now()-coalesce(m.carence_debut,m.inscrit_le)))/2592000)::int))-least(8,greatest(0,floor(coalesce(m.carences_payees,0)/2000)::int)))*2000),0) into attendu
  from public.membres m where m.adhesion_id=a.id and m.statut='actif';
  if attendu<=0 then raise exception 'Aucune carence échue à payer';end if;
 elsif _type='reconstitution' then
  select * into r from public.reconstitutions where id=_lie_a and adhesion_id=a.id;
  if not found or r.created_at<=a.created_at or exists(select 1 from public.dossiers where id=r.dossier_id and adhesion_id=a.id) then raise exception 'Reconstitution non due';end if;
  if exists(select 1 from public.paiements where adhesion_id=a.id and type='reconstitution' and lie_a=_lie_a) then raise exception 'Reconstitution déjà réglée';end if;
  attendu:=r.montant_par_adherent;
 elsif _type='remboursement_pret' then
  select * into p from public.prets where id=_lie_a and adhesion_id=a.id and statut='approuve' for update;
  if not found then raise exception 'Prêt non remboursable';end if;
  select coalesce(sum(montant),0) into deja from public.paiements where lie_a=p.id and type='remboursement_pret';
  attendu:=least(ceil(p.montant/p.mois),p.montant-deja);
 else raise exception 'Type de paiement invalide';end if;
 if _montant<>attendu or attendu<=0 then raise exception 'Le montant ne correspond pas à la somme due';end if;
 insert into public.paiements(adhesion_id,type,montant,transaction_id,lie_a) values(a.id,_type,_montant,_transaction_id,_lie_a);
 if _type='adhesion' then
  update public.adhesions set statut='active' where id=a.id;
  update public.membres set carence_debut=now()+case when inscrit_le>a.created_at+interval '1 day' then interval '7 days' else interval '0 days' end,
   inscrit_le=now()+case when inscrit_le>a.created_at+interval '1 day' then interval '7 days' else interval '0 days' end where adhesion_id=a.id;
 elsif _type='carence' then
  update public.membres m set carences_payees=least(16000,coalesce(m.carences_payees,0)+greatest(0,least(8,greatest(0,floor(extract(epoch from (now()-coalesce(m.carence_debut,m.inscrit_le)))/2592000)::int))-least(8,greatest(0,floor(coalesce(m.carences_payees,0)/2000)::int)))*2000)
  where m.adhesion_id=a.id and m.statut='actif';
 elsif _type='remboursement_pret' and deja+_montant>=p.montant then update public.prets set statut='solde' where id=p.id;
 end if;
end $$;
revoke all on function public.enregistrer_paiement(uuid,uuid,text,numeric,text,uuid) from public,anon;
grant execute on function public.enregistrer_paiement(uuid,uuid,text,numeric,text,uuid) to authenticated;
create unique index if not exists paiements_transaction_id_unique on public.paiements(transaction_id) where transaction_id is not null;

-- The daily task runs inside Supabase; it is not exposed as a public RPC.
create extension if not exists pg_cron with schema pg_catalog;
do $$
begin
 if exists(select 1 from cron.job where jobname='garrot-daily-reminders') then
  perform cron.unschedule((select jobid from cron.job where jobname='garrot-daily-reminders' limit 1));
 end if;
end $$;
select cron.schedule('garrot-daily-reminders','0 0 * * *','select public.preparer_relances_quotidiennes_cron();');
