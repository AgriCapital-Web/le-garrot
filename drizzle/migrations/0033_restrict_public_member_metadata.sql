-- 0033 : réduction des fonctions publiques exposant des informations sensibles.
-- has_role ne permet plus de sonder les rôles d'un autre compte.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'auth', 'pg_temp'
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND _user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = _role
    );
$function$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated;
--> statement-breakpoint

-- Ancienne fonction remplacée par l'annonce limitée aux sept derniers jours.
-- Elle ne doit plus exposer l'historique complet des décès.
REVOKE ALL ON FUNCTION public.lister_deces_valides_publics() FROM PUBLIC, anonymous, authenticated;
