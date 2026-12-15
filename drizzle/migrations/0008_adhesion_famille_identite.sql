-- Adhésion familiale, identité sans date de naissance obligatoire et rattachement téléphonique.
-- Migration additive : les adhésions et documents déjà enregistrés sont conservés.
ALTER TABLE public.adhesions
  ADD COLUMN IF NOT EXISTS ayant_droit_filiation text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS effectif_total integer,
  ADD COLUMN IF NOT EXISTS montant_adhesion bigint,
  ADD COLUMN IF NOT EXISTS montant_carences bigint;

ALTER TABLE public.membres ALTER COLUMN date_naissance DROP NOT NULL;

ALTER TABLE public.adhesions DROP CONSTRAINT IF EXISTS adhesions_formule_check;
ALTER TABLE public.adhesions
  ADD CONSTRAINT adhesions_formule_check
  CHECK (formule = ANY (ARRAY['individuelle'::text,'duo'::text,'famille'::text]));

CREATE INDEX IF NOT EXISTS adhesion_documents_member_type_idx
  ON public.adhesion_documents (membre_id, document_type, created_at DESC);
CREATE INDEX IF NOT EXISTS adhesions_telephone_idx ON public.adhesions (telephone);
DROP INDEX IF EXISTS public.membres_numero_piece_lookup_idx;
CREATE UNIQUE INDEX membres_numero_piece_lookup_idx
  ON public.membres ((regexp_replace(upper(numero_piece),'[^A-Z0-9]','','g')))
  WHERE coalesce(numero_piece,'') <> '' AND regexp_replace(upper(numero_piece),'[^A-Z0-9]','','g') <> '';

CREATE OR REPLACE FUNCTION public.creer_adhesion_publique(
  _id uuid, _tuteur jsonb, _membres jsonb, _ayant_droit jsonb, _documents jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth
AS $fn$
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
  v_adhesion := CASE WHEN v_effectif=1 THEN 10000 WHEN v_effectif=2 THEN 15000 ELSE 15000 + (v_effectif-2)*5000 END;
  v_carences := v_effectif * 4000;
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
$fn$;

REVOKE ALL ON FUNCTION public.creer_adhesion_publique(uuid,jsonb,jsonb,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.creer_adhesion_publique(uuid,jsonb,jsonb,jsonb,jsonb) TO anonymous, authenticated;

CREATE OR REPLACE FUNCTION public.lier_compte_adhesion(_numero text, _telephone text)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth
AS $fn$
DECLARE v_id uuid; v_email text; v_numero text; v_validation text; v_created timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connexion requise.'; END IF;
  SELECT email INTO v_email FROM neon_auth."user" WHERE id=auth.uid();
  SELECT id,numero,validation_statut,created_at INTO v_id,v_numero,v_validation,v_created
  FROM public.adhesions
  WHERE numero=upper(trim(_numero))
    AND regexp_replace(_telephone,'\D','','g') IN (
      regexp_replace(telephone,'\D','','g'),
      regexp_replace(whatsapp,'\D','','g'),
      regexp_replace(telephone_secondaire,'\D','','g')
    )
    AND (user_id IS NULL OR user_id=auth.uid())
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
$fn$;

REVOKE ALL ON FUNCTION public.lier_compte_adhesion(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lier_compte_adhesion(text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.verifier_membre_public(_membre_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $fn$
  SELECT jsonb_build_object('id',m.id,'nom',concat_ws(' ',m.prenoms,m.nom),'numero',a.numero,
    'telephone',coalesce(nullif(a.whatsapp,''),a.telephone),'adresse',coalesce(nullif(a.adresse,''),a.commune),
    'photo_key',photo.object_key)
  FROM public.membres m JOIN public.adhesions a ON a.id=m.adhesion_id
  LEFT JOIN LATERAL (
    SELECT object_key FROM public.adhesion_documents
    WHERE adhesion_id=a.id AND (
      (membre_id=m.id AND document_type IN ('photo_tuteur','photo_membre'))
      OR (membre_id IS NULL AND document_type='photo_tuteur')
    )
    ORDER BY CASE WHEN membre_id=m.id THEN 0 ELSE 1 END, created_at DESC
    LIMIT 1
  ) photo ON true
  WHERE m.id=_membre_id AND m.statut='actif' AND a.validation_statut='valide'
  LIMIT 1
$fn$;
