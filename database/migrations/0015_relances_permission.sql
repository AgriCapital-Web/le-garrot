-- Les relances automatiques sont réservées aux comptes autorisés à gérer les cotisations.
DO $rbac$
DECLARE v_def text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE n.nspname='public' AND p.proname='preparer_relances_quotidiennes' AND p.prokind='f';
  IF v_def IS NOT NULL THEN
    v_def := replace(v_def,'NOT public.est_bureau()','NOT public.has_permission(auth.uid(), ''contributions.manage'')');
    v_def := replace(v_def,'not public.est_bureau()','not public.has_permission(auth.uid(), ''contributions.manage'')');
    EXECUTE v_def;
  END IF;
END
$rbac$;
