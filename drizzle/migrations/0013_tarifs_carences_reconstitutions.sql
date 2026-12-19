-- LE GARROT — Migration 0013
-- Tarifs d’adhésion, échéances de carence, suivi des reconstitutions et notifications automatiques.
-- Les paiements historiques de carence sont convertis à raison de 500 FCFA -> 2 000 FCFA
-- par échéance afin de conserver les échéances déjà acquittées.
ALTER TABLE public.reconstitutions ADD COLUMN IF NOT EXISTS adhesion_id uuid REFERENCES public.adhesions(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS reconstitutions_dossier_adhesion_uidx ON public.reconstitutions(dossier_id,adhesion_id) WHERE adhesion_id IS NOT NULL;

UPDATE public.membres SET carences_payees=carences_payees*4 WHERE carences_payees>0;

UPDATE public.adhesions a SET effectif_total=GREATEST(1,COALESCE(a.effectif_total,(SELECT count(*) FROM public.membres m WHERE m.adhesion_id=a.id),1)), montant_adhesion=6000+GREATEST(0,COALESCE(a.effectif_total,(SELECT count(*) FROM public.membres m WHERE m.adhesion_id=a.id),1)-1)*5000, montant_carences=GREATEST(1,COALESCE(a.effectif_total,(SELECT count(*) FROM public.membres m WHERE m.adhesion_id=a.id),1))*2000*8, formule=CASE WHEN GREATEST(1,COALESCE(a.effectif_total,(SELECT count(*) FROM public.membres m WHERE m.adhesion_id=a.id),1))<=2 THEN 'individuelle' WHEN GREATEST(1,COALESCE(a.effectif_total,(SELECT count(*) FROM public.membres m WHERE m.adhesion_id=a.id),1))=3 THEN 'duo' ELSE 'famille' END;

CREATE OR REPLACE FUNCTION public.creer_adhesion_publique(_id uuid, _tuteur jsonb, _membres jsonb, _ayant_droit jsonb, _documents jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  a public.adhesions;
  m jsonb;
  d jsonb;
  v_membre uuid;
  v_tuteur_id uuid;
  v_member_ids uuid[] := ARRAY[]::uuid[];
  v_full text;
  v_nom text;
  v_prenoms text;
  v_piece text;
  v_effectif integer;
  v_adhesion bigint;
  v_carences bigint;
  v_formule text;
  v_index integer := 0;
  v_person_index integer := 0;
BEGIN
  IF _id IS NULL OR jsonb_typeof(_membres) <> 'array' OR jsonb_array_length(_membres) < 1 THEN
    RAISE EXCEPTION 'Ajoutez au moins une personne couverte.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.adhesions WHERE id = _id) THEN
    SELECT * INTO a FROM public.adhesions WHERE id = _id;
    SELECT coalesce(array_agg(id ORDER BY inscrit_le,id), ARRAY[]::uuid[])
      INTO v_member_ids FROM public.membres WHERE adhesion_id = _id;
    RETURN jsonb_build_object('id',a.id,'numero',a.numero,'membres',to_jsonb(v_member_ids),
      'effectif',coalesce(a.effectif_total,cardinality(v_member_ids)));
  END IF;
  IF length(trim(coalesce(_tuteur->>'nom',''))) = 0
     OR length(trim(coalesce(_tuteur->>'prenoms',''))) = 0
     OR length(regexp_replace(coalesce(_tuteur->>'whatsapp',''), '\D','','g')) < 8
     OR length(trim(coalesce(_tuteur->'identite'->>'numeroPiece',''))) = 0 THEN
    RAISE EXCEPTION 'Coordonnées ou pièce du tuteur invalides.';
  END IF;
  IF coalesce(_tuteur->>'residenceType','ci') NOT IN ('ci','diaspora')
     OR (coalesce(_tuteur->>'residenceType','ci')='ci' AND length(trim(coalesce(_tuteur->>'departement','')))=0)
     OR (coalesce(_tuteur->>'residenceType','ci')='diaspora' AND length(trim(coalesce(_tuteur->>'paysResidence','')))=0) THEN
    RAISE EXCEPTION 'Lieu de résidence invalide.';
  END IF;
  IF length(trim(coalesce(_ayant_droit->>'nomComplet',''))) = 0
     OR length(trim(coalesce(_ayant_droit->>'filiation',''))) = 0
     OR length(trim(coalesce(_ayant_droit->>'adresse',''))) = 0
     OR length(regexp_replace(coalesce(_ayant_droit->>'whatsapp',''), '\D','','g')) < 8 THEN
    RAISE EXCEPTION 'Les informations de l’ayant droit sont incomplètes.';
  END IF;

  v_effectif := jsonb_array_length(_membres) + 1;
  v_adhesion := 6000 + GREATEST(0, v_effectif-1)*5000;
  v_carences := v_effectif * 2000 * 8;
  v_formule := CASE WHEN v_effectif=1 THEN 'individuelle' WHEN v_effectif=2 THEN 'duo' ELSE 'famille' END;

  IF EXISTS (
    SELECT 1 FROM public.adhesions
    WHERE statut='attente_paiement' AND created_at > now()-interval '24 hours'
      AND regexp_replace(telephone,'\D','','g')=regexp_replace(_tuteur->>'whatsapp','\D','','g')
  ) THEN RAISE EXCEPTION 'Une demande récente existe déjà pour ce numéro.'; END IF;

  v_piece := regexp_replace(upper(coalesce(_tuteur->'identite'->>'numeroPiece','')),'[^A-Z0-9]','','g');
  IF v_piece='' THEN RAISE EXCEPTION 'Le numéro de pièce du tuteur est invalide.'; END IF;
  IF EXISTS (SELECT 1 FROM public.membres
    WHERE regexp_replace(upper(numero_piece),'[^A-Z0-9]','','g')=v_piece AND v_piece<>'') THEN
    RAISE EXCEPTION 'Cette pièce d’identité est déjà associée à un membre.';
  END IF;

  INSERT INTO public.adhesions (
    id,user_id,nom,prenoms,telephone,whatsapp,email,commune,formule,adresse,telephone_secondaire,
    ayant_droit_nom,ayant_droit_adresse,ayant_droit_whatsapp,ayant_droit_secondaire,ayant_droit_email,
    ayant_droit_filiation,tuteur_type_piece,tuteur_numero_piece,residence_type,departement,pays_residence,
    effectif_total,montant_adhesion,montant_carences
  ) VALUES (
    _id,NULL,trim(_tuteur->>'nom'),trim(_tuteur->>'prenoms'),trim(_tuteur->>'whatsapp'),trim(_tuteur->>'whatsapp'),
    nullif(trim(_tuteur->>'email'),''),coalesce(_tuteur->>'adresse',''),v_formule,coalesce(_tuteur->>'adresse',''),
    coalesce(_tuteur->>'secondaire',''),trim(_ayant_droit->>'nomComplet'),trim(_ayant_droit->>'adresse'),
    trim(_ayant_droit->>'whatsapp'),coalesce(_ayant_droit->>'secondaire',''),NULL,
    trim(_ayant_droit->>'filiation'),_tuteur->'identite'->>'typePiece',trim(_tuteur->'identite'->>'numeroPiece'),
    coalesce(_tuteur->>'residenceType','ci'),coalesce(_tuteur->>'departement',''),
    coalesce(_tuteur->>'paysResidence','Côte d’Ivoire'),v_effectif,v_adhesion,v_carences
  ) RETURNING * INTO a;

  v_nom := trim(_tuteur->>'nom');
  v_prenoms := trim(_tuteur->>'prenoms');
  INSERT INTO public.membres(adhesion_id,nom,prenoms,date_naissance,lien,cle_identite,type_piece,numero_piece,carence_debut,inscrit_le)
  VALUES(_id,v_nom,v_prenoms,NULL,'Tuteur','piece|'||v_piece,_tuteur->'identite'->>'typePiece',
    trim(_tuteur->'identite'->>'numeroPiece'),clock_timestamp(),clock_timestamp())
  RETURNING id INTO v_tuteur_id;
  v_member_ids := array_append(v_member_ids,v_tuteur_id);

  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) doc
    WHERE doc->>'type'='photo_tuteur' AND doc->>'memberIndex' IS NULL) THEN
    RAISE EXCEPTION 'La photo du tuteur est obligatoire.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) doc
    WHERE doc->>'type'='identite_tuteur_recto' AND doc->>'memberIndex' IS NULL) THEN
    RAISE EXCEPTION 'Le recto de la pièce du tuteur est obligatoire.';
  END IF;
  IF coalesce(_tuteur->'identite'->>'typePiece','cni') NOT IN ('passeport','autre')
     AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) doc
       WHERE doc->>'type'='identite_tuteur_verso' AND doc->>'memberIndex' IS NULL) THEN
    RAISE EXCEPTION 'Le verso de la pièce du tuteur est obligatoire.';
  END IF;

  FOR m IN SELECT value FROM jsonb_array_elements(_membres) LOOP
    v_full := trim(coalesce(m->>'nomComplet',''));
    IF v_full='' OR length(trim(coalesce(m->'identite'->>'numeroPiece','')))=0 THEN
      RAISE EXCEPTION 'Une personne couverte ne possède pas toutes les informations obligatoires.';
    END IF;
    v_nom := split_part(v_full,' ',1);
    v_prenoms := nullif(trim(substr(v_full,length(v_nom)+1)),'');
    IF v_prenoms IS NULL THEN v_prenoms := v_nom; END IF;
    v_piece := regexp_replace(upper(m->'identite'->>'numeroPiece'),'[^A-Z0-9]','','g');
    IF v_piece='' OR EXISTS (SELECT 1 FROM public.membres
      WHERE regexp_replace(upper(numero_piece),'[^A-Z0-9]','','g')=v_piece) THEN
      RAISE EXCEPTION 'Une pièce d’identité est vide ou déjà utilisée.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) doc
      WHERE (doc->>'memberIndex')::integer=v_person_index AND doc->>'type'='identite_membre_recto') THEN
      RAISE EXCEPTION 'Le recto de la pièce d’une personne couverte est obligatoire.';
    END IF;
    IF coalesce(m->'identite'->>'typePiece','cni') NOT IN ('passeport','autre')
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) doc
         WHERE (doc->>'memberIndex')::integer=v_person_index AND doc->>'type'='identite_membre_verso') THEN
      RAISE EXCEPTION 'Le verso de la pièce d’une personne couverte est obligatoire.';
    END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(v_member_ids) AS u(member_id)
      JOIN public.membres x ON x.id=u.member_id
      WHERE regexp_replace(upper(x.numero_piece),'[^A-Z0-9]','','g')=v_piece
    ) THEN RAISE EXCEPTION 'Une même pièce d’identité est utilisée plusieurs fois dans le dossier.'; END IF;
    INSERT INTO public.membres(adhesion_id,nom,prenoms,date_naissance,lien,cle_identite,type_piece,numero_piece,carence_debut,inscrit_le)
    VALUES(_id,v_nom,v_prenoms,NULL,'Personne couverte','piece|'||v_piece,m->'identite'->>'typePiece',
      trim(m->'identite'->>'numeroPiece'),clock_timestamp(),clock_timestamp())
    RETURNING id INTO v_membre;
    v_member_ids := array_append(v_member_ids,v_membre);
    v_person_index := v_person_index + 1;
  END LOOP;

  FOR d IN SELECT value FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) LOOP
    v_membre := v_tuteur_id;
    IF d->>'memberIndex' IS NOT NULL THEN
      v_index := (d->>'memberIndex')::integer;
      IF v_index < 0 OR v_index >= jsonb_array_length(_membres) THEN
        RAISE EXCEPTION 'Document associé à une personne invalide.';
      END IF;
      v_membre := v_member_ids[v_index+2];
    END IF;
    IF d->>'type' NOT IN ('photo_tuteur','identite_tuteur_recto','identite_tuteur_verso','identite_membre_recto','identite_membre_verso') THEN
      RAISE EXCEPTION 'Type de document non autorisé.';
    END IF;
    IF coalesce(d->>'key','') NOT LIKE _id::text||'/%' THEN RAISE EXCEPTION 'Chemin de document invalide.'; END IF;
    INSERT INTO public.adhesion_documents(adhesion_id,membre_id,document_type,object_key,file_name,content_type)
    VALUES(_id,v_membre,d->>'type',d->>'key',d->>'fileName',d->>'contentType');
  END LOOP;
  RETURN jsonb_build_object('id',a.id,'numero',a.numero,'membres',to_jsonb(v_member_ids),
    'effectif',v_effectif,'montantAdhesion',v_adhesion,'montantCarences',v_carences);
END
$function$
;

CREATE OR REPLACE FUNCTION public.montant_retard_adhesion(_adhesion_id uuid)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
WITH a AS (SELECT id,created_at FROM public.adhesions WHERE id=_adhesion_id),
carences AS (
  SELECT COALESCE(SUM(
    GREATEST(
      0,
      LEAST(8,GREATEST(0,FLOOR(EXTRACT(EPOCH FROM (now()-m.carence_debut))/2592000)::int))
      - LEAST(8,GREATEST(0,FLOOR(COALESCE(m.carences_payees,0)/2000)::int))
    ) * 2000
  ),0) AS total
  FROM public.membres m JOIN a ON m.adhesion_id=a.id
  WHERE m.statut='actif'
),
recons AS (
  SELECT COALESCE(SUM(GREATEST(0,r.montant_par_adherent-COALESCE(p.total,0))),0) AS total
  FROM public.reconstitutions r
  JOIN public.dossiers d ON d.id=r.dossier_id
  JOIN a ON (
    r.adhesion_id=a.id
    OR (r.adhesion_id IS NULL AND r.created_at>a.created_at AND d.adhesion_id<>a.id)
  )
  LEFT JOIN LATERAL (
    SELECT SUM(p.montant) AS total
    FROM public.paiements p
    WHERE p.adhesion_id=a.id AND p.lie_a=r.id AND p.type='reconstitution'
  ) p ON true
)
SELECT carences.total+recons.total FROM carences,recons
$function$
;

CREATE OR REPLACE FUNCTION public.notifier_reconstitution()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_adhesion record;
BEGIN
  IF NEW.adhesion_id IS NULL THEN RETURN NEW; END IF;
  SELECT id,user_id,numero,whatsapp,telephone
    INTO v_adhesion
  FROM public.adhesions
  WHERE id=NEW.adhesion_id AND statut='active' AND validation_statut='valide';
  IF NOT FOUND THEN RETURN NEW; END IF;
  INSERT INTO public.notifications(user_id,adhesion_id,type,titre,message,metadata,delivery_channel)
  VALUES(
    v_adhesion.user_id,
    v_adhesion.id,
    'reconstitution',
    'Nouvel appel de reconstitution',
    'Un appel de reconstitution de '||to_char(NEW.montant_par_adherent,'FM999G999G999')||
      ' FCFA est ouvert après un décès validé. Consultez votre espace membre pour le régler.',
    jsonb_build_object('reconstitution_id',NEW.id,'montant',NEW.montant_par_adherent,'cle_automatique','reconstitution:'||NEW.id::text||':'||v_adhesion.id::text),
    'in_app'
  )
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END
$function$
;

CREATE OR REPLACE FUNCTION public.creer_reconstitutions_apres_deces()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.etape <> 'valide' OR OLD.etape = 'valide' THEN RETURN NEW; END IF;
  INSERT INTO public.reconstitutions(dossier_id,adhesion_id,montant_par_adherent)
  SELECT NEW.id,a.id,COUNT(m.id)*2000
  FROM public.adhesions a
  JOIN public.membres m ON m.adhesion_id=a.id AND m.statut='actif'
  WHERE a.statut='active'
    AND a.validation_statut='valide'
    AND a.id<>NEW.adhesion_id
  GROUP BY a.id
  HAVING COUNT(m.id)>0
    AND BOOL_AND(
      m.carence_debut <= clock_timestamp()-interval '240 days'
      AND COALESCE(m.carences_payees,0)>=16000
    )
  ON CONFLICT (dossier_id,adhesion_id) WHERE adhesion_id IS NOT NULL DO NOTHING;
  RETURN NEW;
END
$function$
;

DROP TRIGGER IF EXISTS creer_reconstitutions_apres_deces ON public.dossiers;

CREATE TRIGGER creer_reconstitutions_apres_deces AFTER UPDATE OF etape ON public.dossiers FOR EACH ROW WHEN (OLD.etape IS DISTINCT FROM NEW.etape AND NEW.etape='valide') EXECUTE FUNCTION public.creer_reconstitutions_apres_deces();

DROP POLICY IF EXISTS "voir reconstitutions" ON public.reconstitutions;

CREATE POLICY "voir reconstitutions" ON public.reconstitutions FOR SELECT USING (est_bureau() OR EXISTS (SELECT 1 FROM public.adhesions a WHERE a.id=reconstitutions.adhesion_id AND a.user_id=auth.uid()) OR (reconstitutions.adhesion_id IS NULL AND EXISTS (SELECT 1 FROM public.adhesions a JOIN public.dossiers d ON d.id=reconstitutions.dossier_id WHERE a.user_id=auth.uid() AND a.statut='active' AND reconstitutions.created_at>a.created_at AND d.adhesion_id<>a.id)));

CREATE UNIQUE INDEX IF NOT EXISTS notifications_cle_automatique_uidx ON public.notifications((metadata->>'cle_automatique')) WHERE metadata ? 'cle_automatique';

CREATE OR REPLACE FUNCTION public.preparer_notifications_carence()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_count integer;
BEGIN
  INSERT INTO public.notifications(user_id,adhesion_id,type,titre,message,metadata,delivery_channel)
  SELECT x.user_id,x.adhesion_id,'carence_echeance','Échéance de carence à régulariser',
    'Votre échéance de carence '||x.echeance||'/8 est arrivée. Montant en retard : '||
      to_char((x.echeance-x.payees)*2000,'FM999G999G999')||' FCFA.',
    jsonb_build_object(
      'cle_automatique','carence:'||x.adhesion_id::text||':'||x.membre_id::text||':'||x.echeance::text,
      'membre_id',x.membre_id,'echeance',x.echeance,'montant_retard',(x.echeance-x.payees)*2000
    ),
    'in_app'
  FROM (
    SELECT a.id adhesion_id,a.user_id,m.id membre_id,
      LEAST(8,FLOOR(GREATEST(0,EXTRACT(EPOCH FROM (clock_timestamp()-m.carence_debut))/86400/30))::int) echeance,
      LEAST(8,FLOOR(COALESCE(m.carences_payees,0)/2000)::int) payees
    FROM public.adhesions a
    JOIN public.membres m ON m.adhesion_id=a.id
    WHERE a.statut='active' AND a.validation_statut='valide' AND m.statut='actif'
  ) x
  WHERE x.echeance>x.payees
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_count=ROW_COUNT;
  RETURN v_count;
END
$function$
;

REVOKE ALL ON FUNCTION public.preparer_notifications_carence() FROM PUBLIC,authenticated;
GRANT EXECUTE ON FUNCTION public.preparer_notifications_carence() TO anonymous;

-- Les appels sont désormais créés par le déclencheur de validation, jamais manuellement.
DROP POLICY IF EXISTS "lancer reconstitution" ON public.reconstitutions;

-- Résumé public des décès validés, sans données personnelles ni pièces justificatives.
CREATE OR REPLACE FUNCTION public.lister_deces_valides_publics()
RETURNS TABLE(id uuid,date_deces date,date_validation timestamptz,nombre_reconstitutions integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public
AS $function$
SELECT d.id,d.date_deces,d.created_at,COUNT(r.id)::integer
FROM public.dossiers d
LEFT JOIN public.reconstitutions r ON r.dossier_id=d.id
WHERE d.etape IN ('valide','paye')
GROUP BY d.id,d.date_deces,d.created_at
ORDER BY d.created_at DESC
LIMIT 50
$function$;

GRANT EXECUTE ON FUNCTION public.lister_deces_valides_publics() TO authenticated;


-- Ne rattacher au compte que les appels de reconstitution de sa propre adhésion.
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
  WHERE (r.adhesion_id=v_id OR (r.adhesion_id IS NULL AND r.created_at>v_created AND d.adhesion_id<>v_id))
    AND NOT EXISTS(SELECT 1 FROM public.paiements p WHERE p.adhesion_id=v_id AND p.lie_a=r.id)
    AND NOT EXISTS(SELECT 1 FROM public.notifications n WHERE n.user_id=auth.uid() AND n.metadata->>'reconstitution_id'=r.id::text);
  RETURN v_numero;
END
$function$
;

-- La liste commune affiche la date réelle de validation, sans exposer les données du déclarant.
CREATE OR REPLACE FUNCTION public.lister_deces_valides_publics()
RETURNS TABLE(id uuid,date_deces date,date_validation timestamptz,nombre_reconstitutions integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public
AS $function$
SELECT d.id,d.date_deces,
  COALESCE(
    (SELECT MAX((h->>'date')::timestamptz)
     FROM jsonb_array_elements(COALESCE(d.historique,'[]'::jsonb)) h
     WHERE h->>'etape'='valide'),
    d.created_at
  ) AS date_validation,
  COUNT(r.id)::integer
FROM public.dossiers d
LEFT JOIN public.reconstitutions r ON r.dossier_id=d.id
WHERE d.etape IN ('valide','paye')
GROUP BY d.id,d.date_deces,d.historique,d.created_at
ORDER BY date_validation DESC
LIMIT 50
$function$;


-- Clôturer automatiquement les alertes de carence lorsque l’échéance est payée.
CREATE OR REPLACE FUNCTION public.preparer_notifications_carence()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_count integer;
BEGIN
  INSERT INTO public.notifications(user_id,adhesion_id,type,titre,message,metadata,delivery_channel)
  SELECT x.user_id,x.adhesion_id,'carence_echeance','Échéance de carence à régulariser',
    'Votre échéance de carence '||x.echeance||'/8 est arrivée. Montant en retard : '||
      to_char((x.echeance-x.payees)*2000,'FM999G999G999')||' FCFA.',
    jsonb_build_object(
      'cle_automatique','carence:'||x.adhesion_id::text||':'||x.membre_id::text||':'||x.echeance::text,
      'membre_id',x.membre_id,'echeance',x.echeance,'montant_retard',(x.echeance-x.payees)*2000
    ),
    'in_app'
  FROM (
    SELECT a.id adhesion_id,a.user_id,m.id membre_id,
      LEAST(8,FLOOR(GREATEST(0,EXTRACT(EPOCH FROM (clock_timestamp()-m.carence_debut))/86400/30))::int) echeance,
      LEAST(8,FLOOR(COALESCE(m.carences_payees,0)/2000)::int) payees
    FROM public.adhesions a
    JOIN public.membres m ON m.adhesion_id=a.id
    WHERE a.statut='active' AND a.validation_statut='valide' AND m.statut='actif'
  ) x
  WHERE x.echeance>x.payees
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_count=ROW_COUNT;
  UPDATE public.notifications n
  SET lu=true
  FROM public.membres m
  WHERE n.type='carence_echeance'
    AND n.adhesion_id=m.adhesion_id
    AND n.metadata->>'membre_id'=m.id::text
    AND COALESCE(m.carences_payees,0)>=COALESCE((n.metadata->>'echeance')::integer,0)*2000;
  RETURN v_count;
END
$function$
;


-- Clôturer les notifications de reconstitution une fois le montant intégralement payé.
CREATE OR REPLACE FUNCTION public.cloturer_notification_reconstitution()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.type='reconstitution' AND NEW.lie_a IS NOT NULL THEN
    UPDATE public.notifications n
    SET lu=true
    FROM public.reconstitutions r
    WHERE r.id=NEW.lie_a
      AND n.adhesion_id=NEW.adhesion_id
      AND n.type='reconstitution'
      AND n.metadata->>'reconstitution_id'=r.id::text
      AND (
        SELECT COALESCE(SUM(p.montant),0)
        FROM public.paiements p
        WHERE p.adhesion_id=NEW.adhesion_id
          AND p.lie_a=r.id
          AND p.type='reconstitution'
      )>=r.montant_par_adherent;
  END IF;
  RETURN NEW;
END
$function$
;
DROP TRIGGER IF EXISTS cloturer_notification_reconstitution ON public.paiements;
CREATE TRIGGER cloturer_notification_reconstitution AFTER INSERT ON public.paiements FOR EACH ROW EXECUTE FUNCTION public.cloturer_notification_reconstitution();


-- Aligner l’étiquette de formule sur l’effectif réel, tuteur inclus.
CREATE OR REPLACE FUNCTION public.creer_adhesion_publique(_id uuid, _tuteur jsonb, _membres jsonb, _ayant_droit jsonb, _documents jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  a public.adhesions;
  m jsonb;
  d jsonb;
  v_membre uuid;
  v_tuteur_id uuid;
  v_member_ids uuid[] := ARRAY[]::uuid[];
  v_full text;
  v_nom text;
  v_prenoms text;
  v_piece text;
  v_effectif integer;
  v_adhesion bigint;
  v_carences bigint;
  v_formule text;
  v_index integer := 0;
  v_person_index integer := 0;
BEGIN
  IF _id IS NULL OR jsonb_typeof(_membres) <> 'array' OR jsonb_array_length(_membres) < 1 THEN
    RAISE EXCEPTION 'Ajoutez au moins une personne couverte.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.adhesions WHERE id = _id) THEN
    SELECT * INTO a FROM public.adhesions WHERE id = _id;
    SELECT coalesce(array_agg(id ORDER BY inscrit_le,id), ARRAY[]::uuid[])
      INTO v_member_ids FROM public.membres WHERE adhesion_id = _id;
    RETURN jsonb_build_object('id',a.id,'numero',a.numero,'membres',to_jsonb(v_member_ids),
      'effectif',coalesce(a.effectif_total,cardinality(v_member_ids)));
  END IF;
  IF length(trim(coalesce(_tuteur->>'nom',''))) = 0
     OR length(trim(coalesce(_tuteur->>'prenoms',''))) = 0
     OR length(regexp_replace(coalesce(_tuteur->>'whatsapp',''), '\D','','g')) < 8
     OR length(trim(coalesce(_tuteur->'identite'->>'numeroPiece',''))) = 0 THEN
    RAISE EXCEPTION 'Coordonnées ou pièce du tuteur invalides.';
  END IF;
  IF coalesce(_tuteur->>'residenceType','ci') NOT IN ('ci','diaspora')
     OR (coalesce(_tuteur->>'residenceType','ci')='ci' AND length(trim(coalesce(_tuteur->>'departement','')))=0)
     OR (coalesce(_tuteur->>'residenceType','ci')='diaspora' AND length(trim(coalesce(_tuteur->>'paysResidence','')))=0) THEN
    RAISE EXCEPTION 'Lieu de résidence invalide.';
  END IF;
  IF length(trim(coalesce(_ayant_droit->>'nomComplet',''))) = 0
     OR length(trim(coalesce(_ayant_droit->>'filiation',''))) = 0
     OR length(trim(coalesce(_ayant_droit->>'adresse',''))) = 0
     OR length(regexp_replace(coalesce(_ayant_droit->>'whatsapp',''), '\D','','g')) < 8 THEN
    RAISE EXCEPTION 'Les informations de l’ayant droit sont incomplètes.';
  END IF;

  v_effectif := jsonb_array_length(_membres) + 1;
  v_adhesion := 6000 + GREATEST(0, v_effectif-1)*5000;
  v_carences := v_effectif * 2000 * 8;
  v_formule := CASE WHEN v_effectif<=2 THEN 'individuelle' WHEN v_effectif=3 THEN 'duo' ELSE 'famille' END;

  IF EXISTS (
    SELECT 1 FROM public.adhesions
    WHERE statut='attente_paiement' AND created_at > now()-interval '24 hours'
      AND regexp_replace(telephone,'\D','','g')=regexp_replace(_tuteur->>'whatsapp','\D','','g')
  ) THEN RAISE EXCEPTION 'Une demande récente existe déjà pour ce numéro.'; END IF;

  v_piece := regexp_replace(upper(coalesce(_tuteur->'identite'->>'numeroPiece','')),'[^A-Z0-9]','','g');
  IF v_piece='' THEN RAISE EXCEPTION 'Le numéro de pièce du tuteur est invalide.'; END IF;
  IF EXISTS (SELECT 1 FROM public.membres
    WHERE regexp_replace(upper(numero_piece),'[^A-Z0-9]','','g')=v_piece AND v_piece<>'') THEN
    RAISE EXCEPTION 'Cette pièce d’identité est déjà associée à un membre.';
  END IF;

  INSERT INTO public.adhesions (
    id,user_id,nom,prenoms,telephone,whatsapp,email,commune,formule,adresse,telephone_secondaire,
    ayant_droit_nom,ayant_droit_adresse,ayant_droit_whatsapp,ayant_droit_secondaire,ayant_droit_email,
    ayant_droit_filiation,tuteur_type_piece,tuteur_numero_piece,residence_type,departement,pays_residence,
    effectif_total,montant_adhesion,montant_carences
  ) VALUES (
    _id,NULL,trim(_tuteur->>'nom'),trim(_tuteur->>'prenoms'),trim(_tuteur->>'whatsapp'),trim(_tuteur->>'whatsapp'),
    nullif(trim(_tuteur->>'email'),''),coalesce(_tuteur->>'adresse',''),v_formule,coalesce(_tuteur->>'adresse',''),
    coalesce(_tuteur->>'secondaire',''),trim(_ayant_droit->>'nomComplet'),trim(_ayant_droit->>'adresse'),
    trim(_ayant_droit->>'whatsapp'),coalesce(_ayant_droit->>'secondaire',''),NULL,
    trim(_ayant_droit->>'filiation'),_tuteur->'identite'->>'typePiece',trim(_tuteur->'identite'->>'numeroPiece'),
    coalesce(_tuteur->>'residenceType','ci'),coalesce(_tuteur->>'departement',''),
    coalesce(_tuteur->>'paysResidence','Côte d’Ivoire'),v_effectif,v_adhesion,v_carences
  ) RETURNING * INTO a;

  v_nom := trim(_tuteur->>'nom');
  v_prenoms := trim(_tuteur->>'prenoms');
  INSERT INTO public.membres(adhesion_id,nom,prenoms,date_naissance,lien,cle_identite,type_piece,numero_piece,carence_debut,inscrit_le)
  VALUES(_id,v_nom,v_prenoms,NULL,'Tuteur','piece|'||v_piece,_tuteur->'identite'->>'typePiece',
    trim(_tuteur->'identite'->>'numeroPiece'),clock_timestamp(),clock_timestamp())
  RETURNING id INTO v_tuteur_id;
  v_member_ids := array_append(v_member_ids,v_tuteur_id);

  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) doc
    WHERE doc->>'type'='photo_tuteur' AND doc->>'memberIndex' IS NULL) THEN
    RAISE EXCEPTION 'La photo du tuteur est obligatoire.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) doc
    WHERE doc->>'type'='identite_tuteur_recto' AND doc->>'memberIndex' IS NULL) THEN
    RAISE EXCEPTION 'Le recto de la pièce du tuteur est obligatoire.';
  END IF;
  IF coalesce(_tuteur->'identite'->>'typePiece','cni') NOT IN ('passeport','autre')
     AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) doc
       WHERE doc->>'type'='identite_tuteur_verso' AND doc->>'memberIndex' IS NULL) THEN
    RAISE EXCEPTION 'Le verso de la pièce du tuteur est obligatoire.';
  END IF;

  FOR m IN SELECT value FROM jsonb_array_elements(_membres) LOOP
    v_full := trim(coalesce(m->>'nomComplet',''));
    IF v_full='' OR length(trim(coalesce(m->'identite'->>'numeroPiece','')))=0 THEN
      RAISE EXCEPTION 'Une personne couverte ne possède pas toutes les informations obligatoires.';
    END IF;
    v_nom := split_part(v_full,' ',1);
    v_prenoms := nullif(trim(substr(v_full,length(v_nom)+1)),'');
    IF v_prenoms IS NULL THEN v_prenoms := v_nom; END IF;
    v_piece := regexp_replace(upper(m->'identite'->>'numeroPiece'),'[^A-Z0-9]','','g');
    IF v_piece='' OR EXISTS (SELECT 1 FROM public.membres
      WHERE regexp_replace(upper(numero_piece),'[^A-Z0-9]','','g')=v_piece) THEN
      RAISE EXCEPTION 'Une pièce d’identité est vide ou déjà utilisée.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) doc
      WHERE (doc->>'memberIndex')::integer=v_person_index AND doc->>'type'='identite_membre_recto') THEN
      RAISE EXCEPTION 'Le recto de la pièce d’une personne couverte est obligatoire.';
    END IF;
    IF coalesce(m->'identite'->>'typePiece','cni') NOT IN ('passeport','autre')
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) doc
         WHERE (doc->>'memberIndex')::integer=v_person_index AND doc->>'type'='identite_membre_verso') THEN
      RAISE EXCEPTION 'Le verso de la pièce d’une personne couverte est obligatoire.';
    END IF;
    IF EXISTS (
      SELECT 1 FROM unnest(v_member_ids) AS u(member_id)
      JOIN public.membres x ON x.id=u.member_id
      WHERE regexp_replace(upper(x.numero_piece),'[^A-Z0-9]','','g')=v_piece
    ) THEN RAISE EXCEPTION 'Une même pièce d’identité est utilisée plusieurs fois dans le dossier.'; END IF;
    INSERT INTO public.membres(adhesion_id,nom,prenoms,date_naissance,lien,cle_identite,type_piece,numero_piece,carence_debut,inscrit_le)
    VALUES(_id,v_nom,v_prenoms,NULL,'Personne couverte','piece|'||v_piece,m->'identite'->>'typePiece',
      trim(m->'identite'->>'numeroPiece'),clock_timestamp(),clock_timestamp())
    RETURNING id INTO v_membre;
    v_member_ids := array_append(v_member_ids,v_membre);
    v_person_index := v_person_index + 1;
  END LOOP;

  FOR d IN SELECT value FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) LOOP
    v_membre := v_tuteur_id;
    IF d->>'memberIndex' IS NOT NULL THEN
      v_index := (d->>'memberIndex')::integer;
      IF v_index < 0 OR v_index >= jsonb_array_length(_membres) THEN
        RAISE EXCEPTION 'Document associé à une personne invalide.';
      END IF;
      v_membre := v_member_ids[v_index+2];
    END IF;
    IF d->>'type' NOT IN ('photo_tuteur','identite_tuteur_recto','identite_tuteur_verso','identite_membre_recto','identite_membre_verso') THEN
      RAISE EXCEPTION 'Type de document non autorisé.';
    END IF;
    IF coalesce(d->>'key','') NOT LIKE _id::text||'/%' THEN RAISE EXCEPTION 'Chemin de document invalide.'; END IF;
    INSERT INTO public.adhesion_documents(adhesion_id,membre_id,document_type,object_key,file_name,content_type)
    VALUES(_id,v_membre,d->>'type',d->>'key',d->>'fileName',d->>'contentType');
  END LOOP;
  RETURN jsonb_build_object('id',a.id,'numero',a.numero,'membres',to_jsonb(v_member_ids),
    'effectif',v_effectif,'montantAdhesion',v_adhesion,'montantCarences',v_carences);
END
$function$
;

-- La liste des décès validés affiche le nom du membre, sans exposer ses coordonnées ni ses pièces.
DROP FUNCTION IF EXISTS public.lister_deces_valides_publics();
CREATE FUNCTION public.lister_deces_valides_publics()
RETURNS TABLE(id uuid,nom text,prenoms text,date_deces date,date_validation timestamptz,nombre_reconstitutions integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public
AS $function$
SELECT d.id,m.nom,m.prenoms,d.date_deces,
  COALESCE(
    (SELECT MAX((h->>'date')::timestamptz)
     FROM jsonb_array_elements(COALESCE(d.historique,'[]'::jsonb)) h
     WHERE h->>'etape'='valide'),
    d.created_at
  ) AS date_validation,
  COUNT(r.id)::integer
FROM public.dossiers d
JOIN public.membres m ON m.id=d.membre_id
LEFT JOIN public.reconstitutions r ON r.dossier_id=d.id
WHERE d.etape IN ('valide','paye')
GROUP BY d.id,m.nom,m.prenoms,d.date_deces,d.historique,d.created_at
ORDER BY date_validation DESC
LIMIT 50
$function$;
GRANT EXECUTE ON FUNCTION public.lister_deces_valides_publics() TO authenticated;
