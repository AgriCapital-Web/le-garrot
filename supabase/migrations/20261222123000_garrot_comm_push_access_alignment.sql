-- Aligne les notifications de Garrot_Comm sur la même règle d'accès
-- que les politiques RLS du groupe : membres du Bureau et super administrateur.
create or replace function public.lister_abonnements_push(_meeting_id uuid default null)
returns table(id uuid,endpoint text,p256dh text,auth_key text)
language plpgsql
security definer
set search_path=public,pg_temp
as $$
begin
  if not public.garrot_comm_can_access() then
    raise exception 'Accès Garrot_Comm non autorisé.';
  end if;

  return query
  select distinct ps.id,ps.endpoint,ps.p256dh,ps.auth
  from public.push_subscriptions ps
  join public.user_roles ur on ur.user_id=ps.user_id
  where ps.statut='actif'
    and ur.role::text in ('bureau','super_admin')
    and ps.user_id<>auth.uid()
    and (
      _meeting_id is null
      or not exists(
        select 1
        from public.garrot_comm_participants gp
        where gp.meeting_id=_meeting_id
          and gp.user_id=ps.user_id
          and gp.left_at is null
      )
    );
end
$$;

revoke all on function public.lister_abonnements_push(uuid) from public,anon;
grant execute on function public.lister_abonnements_push(uuid) to authenticated;

create or replace function public.marquer_abonnement_push_expire(_subscription_id uuid)
returns boolean
language plpgsql
security definer
set search_path=public,pg_temp
as $$
begin
  if not public.garrot_comm_can_access() then
    raise exception 'Accès Garrot_Comm non autorisé.';
  end if;

  update public.push_subscriptions
  set statut='expire',updated_at=now()
  where id=_subscription_id;

  return found;
end
$$;

revoke all on function public.marquer_abonnement_push_expire(uuid) from public,anon;
grant execute on function public.marquer_abonnement_push_expire(uuid) to authenticated;
