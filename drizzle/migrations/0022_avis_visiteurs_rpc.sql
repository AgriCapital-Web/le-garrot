-- LE GARROT 2.0 — point d’entrée sécurisé du questionnaire public
CREATE OR REPLACE FUNCTION public.enregistrer_avis_visiteur(_type text, _reponses jsonb, _page text DEFAULT '/')
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  nouvel_id uuid;
BEGIN
  IF _type NOT IN ('membre','non_membre','ancien_membre','ne_sait_pas') THEN
    RAISE EXCEPTION 'Type de visiteur invalide.';
  END IF;
  IF pg_catalog.jsonb_typeof(_reponses) <> 'object'
     OR pg_catalog.octet_length(_reponses::text) > 12000 THEN
    RAISE EXCEPTION 'Réponses invalides ou trop volumineuses.';
  END IF;
  INSERT INTO public.avis_visiteurs(type_visiteur, reponses, page_source)
  VALUES (_type, _reponses, pg_catalog.left(coalesce(_page, '/'), 250))
  RETURNING id INTO nouvel_id;
  RETURN nouvel_id;
END;
$function$;
REVOKE INSERT ON public.avis_visiteurs FROM anonymous, authenticated;
REVOKE ALL ON FUNCTION public.enregistrer_avis_visiteur(text,jsonb,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enregistrer_avis_visiteur(text,jsonb,text) TO anonymous, authenticated;
