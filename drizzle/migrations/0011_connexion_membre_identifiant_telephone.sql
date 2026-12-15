-- Connexion membre sans mot de passe : identifiant existant + l'un des deux téléphones.
CREATE INDEX IF NOT EXISTS adhesions_numero_login_idx ON public.adhesions (upper(numero)) WHERE archive_at IS NULL;
CREATE INDEX IF NOT EXISTS adhesions_telephone_normalise_idx ON public.adhesions (regexp_replace(coalesce(telephone,''),'[^0-9]','','g')) WHERE archive_at IS NULL;
CREATE INDEX IF NOT EXISTS adhesions_whatsapp_normalise_idx ON public.adhesions (regexp_replace(coalesce(whatsapp,''),'[^0-9]','','g')) WHERE archive_at IS NULL;
CREATE INDEX IF NOT EXISTS adhesions_telephone_secondaire_normalise_idx ON public.adhesions (regexp_replace(coalesce(telephone_secondaire,''),'[^0-9]','','g')) WHERE archive_at IS NULL;
CREATE OR REPLACE FUNCTION public.lier_compte_adhesion(_numero text, _telephone text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
DECLARE v_id uuid; v_email text; v_numero text; v_validation text; v_created timestamptz; v_phone text; v_key text; v_attempts integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise.'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND role IN ('admin','bureau','super_admin')) THEN
    RAISE EXCEPTION 'Un compte du bureau ne peut pas ouvrir un espace membre.';
  END IF;
  v_phone := regexp_replace(coalesce(_telephone,''),'[^0-9]','','g');
  IF length(v_phone)=10 AND left(v_phone,1)='0' THEN v_phone := '225'||v_phone; END IF;
  IF length(v_phone) < 8 OR length(v_phone) > 15 THEN RAISE EXCEPTION 'Identifiant membre ou numéro de téléphone incorrect.'; END IF;
  v_key := md5('garrot-member-login:'||upper(trim(_numero))||':'||v_phone);
  INSERT INTO public.api_rate_limits AS limits (key_hash,window_started_at,attempt_count,updated_at)
  VALUES (v_key,now(),1,now())
  ON CONFLICT (key_hash) DO UPDATE SET
    attempt_count=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN 1 ELSE limits.attempt_count+1 END,
    window_started_at=CASE WHEN limits.window_started_at < now()-interval '15 minutes' THEN now() ELSE limits.window_started_at END,
    updated_at=now()
  RETURNING attempt_count INTO v_attempts;
  IF v_attempts > 8 THEN RAISE EXCEPTION 'Trop de tentatives. Réessayez dans quelques minutes.'; END IF;
  SELECT email INTO v_email FROM neon_auth."user" WHERE id=auth.uid();
  SELECT id,numero,validation_statut,created_at INTO v_id,v_numero,v_validation,v_created
  FROM public.adhesions
  WHERE numero=upper(trim(_numero))
    AND v_phone IN (
      regexp_replace(coalesce(telephone,''),'[^0-9]','','g'),
      regexp_replace(coalesce(whatsapp,''),'[^0-9]','','g'),
      regexp_replace(coalesce(telephone_secondaire,''),'[^0-9]','','g')
    )
    AND archive_at IS NULL AND statut <> 'archivee'
  LIMIT 1;
  IF v_id IS NULL THEN RAISE EXCEPTION 'Référence ou téléphone incorrect, ou dossier déjà associé à un autre compte.'; END IF;
  UPDATE public.adhesions SET user_id=auth.uid(),email=COALESCE(email,v_email) WHERE id=v_id;
  UPDATE public.notifications SET user_id=auth.uid() WHERE adhesion_id=v_id AND user_id IS NULL;
  INSERT INTO public.user_roles(user_id,role,force_password_change)
  VALUES(auth.uid(),'adherent',false) ON CONFLICT(user_id,role) DO NOTHING;
  IF v_validation='valide' AND NOT EXISTS (
    SELECT 1 FROM public.notifications WHERE user_id=auth.uid() AND adhesion_id=v_id AND type='adhesion_validee'
  ) THEN
    INSERT INTO public.notifications(user_id,adhesion_id,type,titre,message,delivery_channel)
    VALUES(auth.uid(),v_id,'adhesion_validee','Adhésion validée',
      'Votre demande d’adhésion '||v_numero||' a été validée par le bureau de la Mutuelle LE GARROT.',
      CASE WHEN regexp_replace(COALESCE((SELECT whatsapp FROM public.adhesions WHERE id=v_id),
        (SELECT telephone FROM public.adhesions WHERE id=v_id),''),'\D','','g') LIKE '225%' THEN 'sms' ELSE 'whatsapp' END);
  END IF;
  INSERT INTO public.notifications(user_id,adhesion_id,type,titre,message,metadata,delivery_channel)
  SELECT auth.uid(),v_id,'reconstitution','Appel de reconstitution',
    'Une reconstitution de '||to_char(r.montant_par_adherent,'FM999G999G999')||' FCFA est à régler depuis votre espace adhérent.',
    jsonb_build_object('reconstitution_id',r.id,'montant',r.montant_par_adherent),
    CASE WHEN regexp_replace(COALESCE((SELECT whatsapp FROM public.adhesions WHERE id=v_id),
      (SELECT telephone FROM public.adhesions WHERE id=v_id),''),'\D','','g') LIKE '225%' THEN 'sms' ELSE 'whatsapp' END
  FROM public.reconstitutions r JOIN public.dossiers d ON d.id=r.dossier_id
  WHERE r.created_at>v_created AND d.adhesion_id<>v_id
    AND NOT EXISTS(SELECT 1 FROM public.paiements p WHERE p.adhesion_id=v_id AND p.lie_a=r.id)
    AND NOT EXISTS(SELECT 1 FROM public.notifications n WHERE n.user_id=auth.uid() AND n.metadata->>'reconstitution_id'=r.id::text);
  RETURN v_numero;
END
$function$;
REVOKE ALL ON FUNCTION public.lier_compte_adhesion(text,text) FROM PUBLIC, anonymous;
GRANT EXECUTE ON FUNCTION public.lier_compte_adhesion(text,text) TO authenticated;
