-- 0034 : les adhésions et les membres ne sont plus modifiables directement via la Data API.
-- Les écritures passent par les RPC métier qui contrôlent les droits et journalisent les opérations.
ALTER FUNCTION public.verifier_dossier() SECURITY DEFINER;
--> statement-breakpoint
ALTER FUNCTION public.verifier_dossier()
  SET search_path = pg_catalog, public, auth, pg_temp;
--> statement-breakpoint

DROP POLICY IF EXISTS "maj adhesion bureau" ON public.adhesions;
DROP POLICY IF EXISTS "maj membre bureau" ON public.membres;
REVOKE INSERT, UPDATE, DELETE ON public.adhesions, public.membres
  FROM authenticated, anonymous;
