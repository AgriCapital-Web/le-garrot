-- Distingue les numéros de pièce absents des numéros déjà présents dans le registre.
-- Le message ne révèle aucune donnée sur le membre déjà enregistré.
DO $migration$
DECLARE
  v_definition text;
  v_ancien text := $old$
    IF v_piece='' OR EXISTS (SELECT 1 FROM public.membres
      WHERE regexp_replace(upper(numero_piece),'[^A-Z0-9]','','g')=v_piece) THEN
      RAISE EXCEPTION 'Une pièce d’identité est vide ou déjà utilisée.';
    END IF;
$old$;
  v_nouveau text := $new$
    IF v_piece='' THEN
      RAISE EXCEPTION 'Le numéro de pièce du sous-tuteur « % » est vide. Renseignez son numéro avant de soumettre le dossier.', v_full;
    END IF;
    IF EXISTS (SELECT 1 FROM public.membres
      WHERE regexp_replace(upper(numero_piece),'[^A-Z0-9]','','g')=v_piece) THEN
      RAISE EXCEPTION 'La pièce % déclarée pour « % » figure déjà dans le registre des membres. Ce contrôle est indépendant de la création d’un compte de connexion. Vérifiez le numéro saisi ou contactez le bureau.', '••••'||right(v_piece,4), v_full;
    END IF;
$new$;
BEGIN
  v_definition := pg_get_functiondef('public.creer_adhesion_publique(uuid,jsonb,jsonb,jsonb,jsonb)'::regprocedure);
  IF position(v_nouveau in v_definition) > 0 THEN
    RAISE NOTICE 'La validation détaillée des pièces est déjà installée.';
    RETURN;
  END IF;
  IF position(v_ancien in v_definition) = 0 THEN
    RAISE EXCEPTION 'Bloc de validation des pièces introuvable : migration interrompue sans modification.';
  END IF;
  v_definition := replace(v_definition, v_ancien, v_nouveau);
  EXECUTE v_definition;
END
$migration$;
