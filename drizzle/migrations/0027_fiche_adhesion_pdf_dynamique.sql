-- Fiche PDF LE GARROT : références, images privées en base et validation sans stockage du PDF.

CREATE SEQUENCE IF NOT EXISTS public.adhesion_reference_seq AS bigint START WITH 1 INCREMENT BY 1 NO CYCLE;

CREATE OR REPLACE FUNCTION public.next_adhesion_reference() RETURNS text LANGUAGE sql VOLATILE AS $$ SELECT 'GAR-' || CASE WHEN length(n::text) >= 5 THEN n::text ELSE lpad(n::text, 5, '0') END FROM (SELECT nextval('public.adhesion_reference_seq'::regclass) AS n) s $$;

ALTER TABLE public.adhesions ADD COLUMN IF NOT EXISTS reference text;

ALTER TABLE public.adhesions ADD COLUMN IF NOT EXISTS photo_b64 text, ADD COLUMN IF NOT EXISTS signature_b64 text, ADD COLUMN IF NOT EXISTS signed_at timestamptz, ADD COLUMN IF NOT EXISTS validated_at timestamptz;

ALTER TABLE public.adhesions ALTER COLUMN reference SET DEFAULT public.next_adhesion_reference();

UPDATE public.adhesions SET reference=public.next_adhesion_reference() WHERE reference IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS adhesions_reference_uidx ON public.adhesions(reference);

UPDATE public.adhesions SET validated_at=COALESCE(valide_le,created_at) WHERE validation_statut='valide' AND validated_at IS NULL;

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
  IF coalesce(_tuteur->>'photoB64','') NOT LIKE 'data:image/jpeg;base64,%' OR length(coalesce(_tuteur->>'photoB64','')) > 1200000 THEN RAISE EXCEPTION 'Photo JPEG invalide ou trop volumineuse.'; END IF;
  IF coalesce(_tuteur->>'signatureB64','') NOT LIKE 'data:image/png;base64,%' OR length(coalesce(_tuteur->>'signatureB64','')) > 500000 THEN RAISE EXCEPTION 'Signature PNG invalide ou trop volumineuse.'; END IF;
  IF _id IS NULL OR jsonb_typeof(_membres) <> 'array' OR jsonb_array_length(_membres) < 1 THEN
    RAISE EXCEPTION 'Ajoutez au moins une personne couverte.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.adhesions WHERE id = _id) THEN
    SELECT * INTO a FROM public.adhesions WHERE id = _id;
    UPDATE public.adhesions SET photo_b64=COALESCE(photo_b64,_tuteur->>'photoB64'), signature_b64=COALESCE(signature_b64,_tuteur->>'signatureB64'), signed_at=COALESCE(signed_at,clock_timestamp()) WHERE id=_id AND validation_statut='en_attente' AND statut='attente_paiement';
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
    effectif_total,montant_adhesion,montant_carences,photo_b64,signature_b64,signed_at
  ) VALUES (
    _id,NULL,trim(_tuteur->>'nom'),trim(_tuteur->>'prenoms'),trim(_tuteur->>'whatsapp'),trim(_tuteur->>'whatsapp'),
    nullif(trim(_tuteur->>'email'),''),coalesce(_tuteur->>'adresse',''),v_formule,coalesce(_tuteur->>'adresse',''),
    coalesce(_tuteur->>'secondaire',''),trim(_ayant_droit->>'nomComplet'),trim(_ayant_droit->>'adresse'),
    trim(_ayant_droit->>'whatsapp'),coalesce(_ayant_droit->>'secondaire',''),NULL,
    trim(_ayant_droit->>'filiation'),_tuteur->'identite'->>'typePiece',trim(_tuteur->'identite'->>'numeroPiece'),
    coalesce(_tuteur->>'residenceType','ci'),coalesce(_tuteur->>'departement',''),
    coalesce(_tuteur->>'paysResidence','Côte d’Ivoire'),v_effectif,v_adhesion,v_carences,
    _tuteur->>'photoB64',_tuteur->>'signatureB64',clock_timestamp()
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

  IF NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) doc
    WHERE doc->>'type'='signature_demandeur' AND doc->>'memberIndex' IS NULL
  ) THEN
    RAISE EXCEPTION 'La signature manuscrite du demandeur est obligatoire.';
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
    IF d->>'type' NOT IN ('photo_tuteur','identite_tuteur_recto','identite_tuteur_verso','identite_membre_recto','identite_membre_verso','signature_demandeur') THEN
      RAISE EXCEPTION 'Type de document non autorisé.';
    END IF;
    IF NOT (coalesce(d->>'key','') LIKE _id::text||'/%' OR coalesce(d->>'key','') LIKE 'private:https://%.private.blob.vercel-storage.com/le-garrot/adhesions/'||_id::text||'/%') THEN RAISE EXCEPTION 'Chemin de document invalide.'; END IF;
    INSERT INTO public.adhesion_documents(adhesion_id,membre_id,document_type,object_key,file_name,content_type)
    VALUES(_id,v_membre,d->>'type',d->>'key',d->>'fileName',d->>'contentType');
  END LOOP;
  RETURN jsonb_build_object('id',a.id,'numero',a.numero,'membres',to_jsonb(v_member_ids),
    'effectif',v_effectif,'montantAdhesion',v_adhesion,'montantCarences',v_carences);
END
$function$
;

CREATE OR REPLACE FUNCTION public.valider_adhesion(_adhesion_id uuid, _decision text, _note text DEFAULT ''::text, _object_key text DEFAULT NULL::text, _file_name text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
BEGIN
  IF NOT public.has_permission(auth.uid(), 'adhesions.validate') THEN RAISE EXCEPTION 'Accès réservé au bureau.'; END IF;
  IF _decision NOT IN ('valide','refuse') THEN RAISE EXCEPTION 'Décision invalide.'; END IF;
  UPDATE public.adhesions
  SET validation_statut=_decision, validation_note=COALESCE(_note,''),
      valide_le=CASE WHEN _decision='valide' THEN clock_timestamp() ELSE NULL END,
      validated_at=CASE WHEN _decision='valide' THEN clock_timestamp() ELSE NULL END,
      valide_par=auth.uid()
  WHERE id=_adhesion_id AND validation_statut='en_attente';
  IF NOT FOUND THEN RAISE EXCEPTION 'Adhésion introuvable ou déjà traitée.'; END IF;
END;
$function$;