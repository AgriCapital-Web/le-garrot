-- Enregistrement du récépissé PDF initial dans le stockage privé Neon.
CREATE OR REPLACE FUNCTION public.enregistrer_fiche_adhesion_publique(_adhesion_id uuid, _object_key text, _file_name text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF COALESCE(_file_name,'') NOT ILIKE '%.pdf'
     OR _object_key NOT LIKE _adhesion_id::text || '/%'
     OR length(_object_key) > 500 THEN
    RAISE EXCEPTION 'Fiche PDF invalide.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.adhesions
    WHERE id=_adhesion_id
      AND validation_statut='en_attente'
      AND created_at > clock_timestamp() - interval '30 minutes'
  ) THEN
    RAISE EXCEPTION 'Demande introuvable ou délai de dépôt expiré.';
  END IF;
  DELETE FROM public.adhesion_documents
  WHERE adhesion_id=_adhesion_id AND document_type='fiche_adhesion_pdf';
  INSERT INTO public.adhesion_documents(adhesion_id,document_type,object_key,file_name,content_type)
  VALUES(_adhesion_id,'fiche_adhesion_pdf',_object_key,_file_name,'application/pdf');
END;
$function$;
REVOKE ALL ON FUNCTION public.enregistrer_fiche_adhesion_publique(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.enregistrer_fiche_adhesion_publique(uuid,text,text) TO anonymous, authenticated;
