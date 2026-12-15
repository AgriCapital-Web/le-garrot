-- Preserve the original technical authentication reference when an adhesion number is corrected.
-- The public membership number may change; the internal Neon Auth identity must remain stable.
ALTER TABLE public.adhesions ADD COLUMN IF NOT EXISTS auth_reference text;
UPDATE public.adhesions
SET auth_reference = numero
WHERE auth_reference IS NULL;
