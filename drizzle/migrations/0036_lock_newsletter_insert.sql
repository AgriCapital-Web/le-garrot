-- 0036 : les inscriptions à la newsletter passent par le RPC qui génère le jeton de désinscription.
-- Empêche l'insertion directe d'abonnés actifs sans jeton de retrait.
DROP POLICY IF EXISTS newsletter_inscription_publique ON public.newsletter_abonnes;
REVOKE INSERT ON public.newsletter_abonnes FROM anonymous, authenticated;
