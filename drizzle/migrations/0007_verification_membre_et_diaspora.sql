ALTER TABLE public.adhesions ADD COLUMN IF NOT EXISTS residence_type text NOT NULL DEFAULT 'ci', ADD COLUMN IF NOT EXISTS departement text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS pays_residence text NOT NULL DEFAULT 'Côte d’Ivoire';

CREATE OR REPLACE FUNCTION public.creer_adhesion_publique(_id uuid, _tuteur jsonb, _membres jsonb, _ayant_droit jsonb, _documents jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE a public.adhesions; m jsonb; d jsonb; v_membre uuid; v_member_ids uuid[] := ARRAY[]::uuid[]; v_full text; v_nom text; v_prenoms text; v_date date; v_cle text;
BEGIN
IF (_tuteur->>'formule') NOT IN ('individuelle','duo') THEN RAISE EXCEPTION 'Formule invalide'; END IF;
IF (_tuteur->>'formule')='duo' AND jsonb_array_length(_membres)<>2 THEN RAISE EXCEPTION 'Nombre de membres invalide'; END IF;
IF (_tuteur->>'formule')='individuelle' AND jsonb_array_length(_membres)<>1 THEN RAISE EXCEPTION 'Nombre de membres invalide'; END IF;
IF length(trim(coalesce(_tuteur->>'nom','')))=0 OR length(trim(coalesce(_tuteur->>'prenoms','')))=0 OR length(trim(coalesce(_tuteur->>'whatsapp','')))<8 THEN RAISE EXCEPTION 'Coordonnées du tuteur invalides'; END IF;
IF coalesce(_tuteur->>'residenceType','ci') NOT IN ('ci','diaspora') THEN RAISE EXCEPTION 'Lieu de résidence invalide'; END IF;
IF coalesce(_tuteur->>'residenceType','ci')='ci' AND length(trim(coalesce(_tuteur->>'departement','')))=0 THEN RAISE EXCEPTION 'Département obligatoire'; END IF;
IF coalesce(_tuteur->>'residenceType','ci')='diaspora' AND length(trim(coalesce(_tuteur->>'paysResidence','')))=0 THEN RAISE EXCEPTION 'Pays de résidence obligatoire'; END IF;
IF EXISTS(SELECT 1 FROM public.adhesions WHERE telephone=_tuteur->>'whatsapp' AND created_at>now()-interval '24 hours' AND statut='attente_paiement') THEN RAISE EXCEPTION 'Une demande récente existe déjà pour ce numéro'; END IF;
INSERT INTO public.adhesions(id,user_id,nom,prenoms,telephone,whatsapp,email,commune,formule,adresse,telephone_secondaire,ayant_droit_nom,ayant_droit_adresse,ayant_droit_whatsapp,ayant_droit_secondaire,ayant_droit_email,tuteur_type_piece,tuteur_numero_piece,residence_type,departement,pays_residence)
VALUES(_id,NULL,trim(_tuteur->>'nom'),trim(_tuteur->>'prenoms'),_tuteur->>'whatsapp',_tuteur->>'whatsapp',nullif(_tuteur->>'email',''),coalesce(_tuteur->>'adresse',''),_tuteur->>'formule',coalesce(_tuteur->>'adresse',''),coalesce(_tuteur->>'secondaire',''),_ayant_droit->>'nomComplet',_ayant_droit->>'adresse',_ayant_droit->>'whatsapp',coalesce(_ayant_droit->>'secondaire',''),nullif(_ayant_droit->>'email',''),_tuteur->'identite'->>'typePiece',_tuteur->'identite'->>'numeroPiece',coalesce(_tuteur->>'residenceType','ci'),coalesce(_tuteur->>'departement',''),coalesce(_tuteur->>'paysResidence','Côte d’Ivoire')) RETURNING * INTO a;
FOR m IN SELECT value FROM jsonb_array_elements(_membres) LOOP
v_full:=trim(m->>'nomComplet'); v_nom:=split_part(v_full,' ',1); v_prenoms:=nullif(trim(substr(v_full,length(v_nom)+1)),''); IF v_prenoms IS NULL THEN v_prenoms:=v_nom; END IF;
v_date:=(m->>'dateNaissance')::date; IF v_date>current_date THEN RAISE EXCEPTION 'Date de naissance invalide'; END IF;
v_cle:=lower(trim(v_nom||'|'||v_prenoms||'|'||v_date::text));
INSERT INTO public.membres(adhesion_id,nom,prenoms,date_naissance,lien,cle_identite,type_piece,numero_piece,carence_debut,inscrit_le) VALUES(_id,v_nom,v_prenoms,v_date,'Membre',v_cle,m->'identite'->>'typePiece',m->'identite'->>'numeroPiece',clock_timestamp(),clock_timestamp()) RETURNING id INTO v_membre;
v_member_ids:=array_append(v_member_ids,v_membre);
END LOOP;
FOR d IN SELECT value FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) LOOP
v_membre:=NULL; IF d->>'memberIndex' IS NOT NULL THEN SELECT id INTO v_membre FROM public.membres WHERE adhesion_id=_id ORDER BY inscrit_le,id OFFSET (d->>'memberIndex')::integer LIMIT 1; END IF;
INSERT INTO public.adhesion_documents(adhesion_id,membre_id,document_type,object_key,file_name,content_type) VALUES(_id,v_membre,d->>'type',d->>'key',d->>'fileName',d->>'contentType');
END LOOP;
RETURN jsonb_build_object('id',a.id,'numero',a.numero,'membres',to_jsonb(v_member_ids));
END
$function$
;
REVOKE ALL ON FUNCTION public.creer_adhesion_publique(uuid,jsonb,jsonb,jsonb,jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.creer_adhesion_publique(uuid,jsonb,jsonb,jsonb,jsonb) TO anonymous, authenticated;

CREATE OR REPLACE FUNCTION public.verifier_membre_public(_membre_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT jsonb_build_object('id',m.id,'nom',concat_ws(' ',m.prenoms,m.nom),'numero',a.numero,'telephone',coalesce(nullif(a.whatsapp,''),a.telephone),'adresse',coalesce(nullif(a.adresse,''),a.commune),'photo_key',photo.object_key)
FROM public.membres m JOIN public.adhesions a ON a.id=m.adhesion_id
LEFT JOIN LATERAL (SELECT object_key FROM public.adhesion_documents WHERE adhesion_id=a.id AND document_type='photo_tuteur' ORDER BY created_at DESC LIMIT 1) photo ON true
WHERE m.id=_membre_id AND m.statut='actif' AND a.validation_statut='valide' LIMIT 1
$function$
;
REVOKE ALL ON FUNCTION public.verifier_membre_public(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.verifier_membre_public(uuid) TO anonymous, authenticated;

CREATE OR REPLACE FUNCTION public.verifier_membre_public(_membre_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT jsonb_build_object('id',m.id,'nom',concat_ws(' ',m.prenoms,m.nom),'numero',a.numero,'telephone',coalesce(nullif(a.whatsapp,''),a.telephone),'adresse',coalesce(nullif(a.adresse,''),a.commune),'photo_key',photo.object_key)
  FROM public.membres m JOIN public.adhesions a ON a.id=m.adhesion_id
  LEFT JOIN LATERAL (
    SELECT object_key FROM public.adhesion_documents
    WHERE adhesion_id=a.id AND (
      (membre_id=m.id AND document_type='photo_membre')
      OR (membre_id IS NULL AND document_type='photo_tuteur')
    )
    ORDER BY CASE WHEN membre_id=m.id AND document_type='photo_membre' THEN 0 ELSE 1 END, created_at DESC
    LIMIT 1
  ) photo ON true
  WHERE m.id=_membre_id AND m.statut='actif' AND a.validation_statut='valide'
  LIMIT 1
$fn$;
REVOKE ALL ON FUNCTION public.verifier_membre_public(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.verifier_membre_public(uuid) TO anonymous, authenticated;

-- Garantit l'association des pièces à l'identifiant exact de chaque personne couverte.
CREATE OR REPLACE FUNCTION public.creer_adhesion_publique(_id uuid, _tuteur jsonb, _membres jsonb, _ayant_droit jsonb, _documents jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE a public.adhesions; m jsonb; d jsonb; v_membre uuid; v_member_ids uuid[] := ARRAY[]::uuid[]; v_full text; v_nom text; v_prenoms text; v_date date; v_cle text;
BEGIN
IF (_tuteur->>'formule') NOT IN ('individuelle','duo') THEN RAISE EXCEPTION 'Formule invalide'; END IF;
IF (_tuteur->>'formule')='duo' AND jsonb_array_length(_membres)<>2 THEN RAISE EXCEPTION 'Nombre de membres invalide'; END IF;
IF (_tuteur->>'formule')='individuelle' AND jsonb_array_length(_membres)<>1 THEN RAISE EXCEPTION 'Nombre de membres invalide'; END IF;
IF length(trim(coalesce(_tuteur->>'nom','')))=0 OR length(trim(coalesce(_tuteur->>'prenoms','')))=0 OR length(trim(coalesce(_tuteur->>'whatsapp','')))<8 THEN RAISE EXCEPTION 'Coordonnées du tuteur invalides'; END IF;
IF coalesce(_tuteur->>'residenceType','ci') NOT IN ('ci','diaspora') THEN RAISE EXCEPTION 'Lieu de résidence invalide'; END IF;
IF coalesce(_tuteur->>'residenceType','ci')='ci' AND length(trim(coalesce(_tuteur->>'departement','')))=0 THEN RAISE EXCEPTION 'Département obligatoire'; END IF;
IF coalesce(_tuteur->>'residenceType','ci')='diaspora' AND length(trim(coalesce(_tuteur->>'paysResidence','')))=0 THEN RAISE EXCEPTION 'Pays de résidence obligatoire'; END IF;
IF EXISTS(SELECT 1 FROM public.adhesions WHERE telephone=_tuteur->>'whatsapp' AND created_at>now()-interval '24 hours' AND statut='attente_paiement') THEN RAISE EXCEPTION 'Une demande récente existe déjà pour ce numéro'; END IF;
INSERT INTO public.adhesions(id,user_id,nom,prenoms,telephone,whatsapp,email,commune,formule,adresse,telephone_secondaire,ayant_droit_nom,ayant_droit_adresse,ayant_droit_whatsapp,ayant_droit_secondaire,ayant_droit_email,tuteur_type_piece,tuteur_numero_piece,residence_type,departement,pays_residence)
VALUES(_id,NULL,trim(_tuteur->>'nom'),trim(_tuteur->>'prenoms'),_tuteur->>'whatsapp',_tuteur->>'whatsapp',nullif(_tuteur->>'email',''),coalesce(_tuteur->>'adresse',''),_tuteur->>'formule',coalesce(_tuteur->>'adresse',''),coalesce(_tuteur->>'secondaire',''),_ayant_droit->>'nomComplet',_ayant_droit->>'adresse',_ayant_droit->>'whatsapp',coalesce(_ayant_droit->>'secondaire',''),nullif(_ayant_droit->>'email',''),_tuteur->'identite'->>'typePiece',_tuteur->'identite'->>'numeroPiece',coalesce(_tuteur->>'residenceType','ci'),coalesce(_tuteur->>'departement',''),coalesce(_tuteur->>'paysResidence','Côte d’Ivoire')) RETURNING * INTO a;
FOR m IN SELECT value FROM jsonb_array_elements(_membres) LOOP
v_full:=trim(m->>'nomComplet'); v_nom:=split_part(v_full,' ',1); v_prenoms:=nullif(trim(substr(v_full,length(v_nom)+1)),''); IF v_prenoms IS NULL THEN v_prenoms:=v_nom; END IF;
v_date:=(m->>'dateNaissance')::date; IF v_date>current_date THEN RAISE EXCEPTION 'Date de naissance invalide'; END IF;
v_cle:=lower(trim(v_nom||'|'||v_prenoms||'|'||v_date::text));
INSERT INTO public.membres(adhesion_id,nom,prenoms,date_naissance,lien,cle_identite,type_piece,numero_piece,carence_debut,inscrit_le) VALUES(_id,v_nom,v_prenoms,v_date,'Membre',v_cle,m->'identite'->>'typePiece',m->'identite'->>'numeroPiece',clock_timestamp(),clock_timestamp()) RETURNING id INTO v_membre;
v_member_ids:=array_append(v_member_ids,v_membre);
END LOOP;
FOR d IN SELECT value FROM jsonb_array_elements(coalesce(_documents,'[]'::jsonb)) LOOP
v_membre:=NULL; IF d->>'memberIndex' IS NOT NULL THEN v_membre := v_member_ids[(d->>'memberIndex')::integer + 1]; END IF;
INSERT INTO public.adhesion_documents(adhesion_id,membre_id,document_type,object_key,file_name,content_type) VALUES(_id,v_membre,d->>'type',d->>'key',d->>'fileName',d->>'contentType');
END LOOP;
RETURN jsonb_build_object('id',a.id,'numero',a.numero,'membres',to_jsonb(v_member_ids));
END
$function$
;

ALTER TABLE public.adhesion_documents DROP CONSTRAINT IF EXISTS adhesion_documents_type_check;
ALTER TABLE public.adhesion_documents ADD CONSTRAINT adhesion_documents_type_check CHECK (document_type = ANY (ARRAY['photo_tuteur'::text,'photo_membre'::text,'identite_tuteur_recto'::text,'identite_tuteur_verso'::text,'identite_membre_recto'::text,'identite_membre_verso'::text,'fiche_adhesion_pdf'::text]));
