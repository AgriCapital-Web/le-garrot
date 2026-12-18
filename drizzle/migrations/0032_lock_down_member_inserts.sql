-- 0032 : fermeture des insertions directes sur les adhésions et les membres.
-- Les créations passent par les RPC validées, exécutées avec les droits du propriétaire.
ALTER FUNCTION public.creer_adhesion(jsonb,jsonb) SECURITY DEFINER;
--> statement-breakpoint
ALTER FUNCTION public.creer_adhesion(jsonb,jsonb)
  SET search_path = pg_catalog, public, auth, pg_temp;
--> statement-breakpoint
ALTER FUNCTION public.remplacer_membre(uuid,uuid,jsonb) SECURITY DEFINER;
--> statement-breakpoint
ALTER FUNCTION public.remplacer_membre(uuid,uuid,jsonb)
  SET search_path = pg_catalog, public, auth, pg_temp;
--> statement-breakpoint

REVOKE ALL ON FUNCTION public.creer_adhesion(jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.creer_adhesion(jsonb,jsonb) TO authenticated;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.remplacer_membre(uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.remplacer_membre(uuid,uuid,jsonb) TO authenticated;
--> statement-breakpoint

DROP POLICY IF EXISTS "creer adhesion" ON public.adhesions;
DROP POLICY IF EXISTS "ajouter membre" ON public.membres;
REVOKE INSERT ON public.adhesions, public.membres FROM authenticated;
