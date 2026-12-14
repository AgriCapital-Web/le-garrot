-- Appliquée sur Neon : résolution privée des identifiants et limitation des tentatives.
CREATE TABLE IF NOT EXISTS public.api_internal_secrets (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  secret text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.api_internal_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.api_internal_secrets FROM PUBLIC, anonymous, authenticated;
GRANT USAGE ON SCHEMA public TO anonymous;

CREATE OR REPLACE FUNCTION public.resolve_account_email(_identifier text, _secret text)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path TO public, neon_auth, pg_temp
AS $function$
  SELECT u.email
  FROM neon_auth."user" u
  LEFT JOIN public.user_profiles p ON p.user_id = u.id
  WHERE _secret = (SELECT secret FROM public.api_internal_secrets WHERE singleton = true)
    AND (
      lower(u.email) = lower(trim(_identifier))
      OR lower(p.username) = lower(trim(_identifier))
    )
  LIMIT 1
$function$;
REVOKE ALL ON FUNCTION public.resolve_account_email(text, text) FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_account_email(text, text) TO anonymous;

CREATE OR REPLACE FUNCTION public.consume_api_rate_limit(
  _key_hash text,
  _limit integer,
  _window_seconds integer,
  _secret text
)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
  WITH authorized AS (
    SELECT _key_hash AS key_hash
    WHERE _secret = (SELECT secret FROM public.api_internal_secrets WHERE singleton = true)
      AND _key_hash ~ '^[a-f0-9]{64}$'
      AND _limit BETWEEN 1 AND 100
      AND _window_seconds BETWEEN 1 AND 86400
  ),
  updated AS (
    INSERT INTO public.api_rate_limits AS limits
      (key_hash, window_started_at, attempt_count, updated_at)
    SELECT key_hash, now(), 1, now()
    FROM authorized
    ON CONFLICT (key_hash) DO UPDATE SET
      attempt_count = CASE
        WHEN limits.window_started_at < now() - (_window_seconds * interval '1 second') THEN 1
        ELSE limits.attempt_count + 1
      END,
      window_started_at = CASE
        WHEN limits.window_started_at < now() - (_window_seconds * interval '1 second') THEN now()
        ELSE limits.window_started_at
      END,
      updated_at = now()
    RETURNING attempt_count
  )
  SELECT COALESCE((SELECT attempt_count <= _limit FROM updated), false)
$function$;
REVOKE ALL ON FUNCTION public.consume_api_rate_limit(text, integer, integer, text) FROM PUBLIC, anonymous, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_api_rate_limit(text, integer, integer, text) TO anonymous;
