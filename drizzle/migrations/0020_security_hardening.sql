-- Durcissement des accès internes.
-- Le compteur de références et la préparation des notifications ne sont pas des API publiques.

ALTER TABLE public.adhesion_numero_counter ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.adhesion_numero_counter FROM PUBLIC, anonymous, authenticated;

REVOKE ALL PRIVILEGES ON FUNCTION public.preparer_notifications_carence() FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.preparer_notifications_carence() TO garrot_owner;

-- Le cron Vercel se connecte avec garrot_owner ; les rôles applicatifs ne peuvent plus
-- déclencher eux-mêmes la préparation globale des notifications.
-- Le compteur est manipulé uniquement par la fonction SECURITY DEFINER dédiée.

ALTER FUNCTION public.prochain_numero_adhesion() SET search_path TO public, pg_temp;
ALTER FUNCTION public.preparer_notifications_carence() SET search_path TO public, pg_temp;

COMMENT ON TABLE public.adhesion_numero_counter IS
  'Compteur interne des références d’adhésion ; accès réservé aux fonctions SECURITY DEFINER.';
