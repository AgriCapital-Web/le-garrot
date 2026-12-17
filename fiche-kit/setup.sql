-- ════════════════════════════════════════════════════════════════════════════
--  setup.sql — à exécuter dans Neon (SQL Editor). Tout est « if not exists ».
--  ADAPTER les noms de tables/colonnes à ceux du projet (ici : table « adhesions »).
--  Neon = PostgreSQL seul (pas de stockage de fichiers) : photo et signature sont gardées en base,
--  en texte base64 (images réduites : ~60 Ko pour la photo, ~10 Ko pour la signature).
-- ════════════════════════════════════════════════════════════════════════════

-- 1) Référence automatique et ILLIMITÉE : GAR-00001, GAR-00002, GAR-00003 … GAR-99999, puis GAR-100000, GAR-100001…
--    (5 chiffres minimum, jamais tronquée : le numéro grandit simplement au-delà de 99 999).
--    Chaque adhésion reçoit le numéro suivant ; la colonne est UNIQUE donc aucun doublon possible.
create sequence if not exists adhesion_reference_seq as bigint start 1;
create or replace function next_adhesion_reference() returns text
language sql as $$
  select 'GAR-' || case when length(n::text) >= 5 then n::text else lpad(n::text, 5, '0') end
  from (select nextval('adhesion_reference_seq') as n) s
$$;
-- Pour repartir de 1 (ex. après des tests) :  alter sequence adhesion_reference_seq restart with 1;
-- Les numéros ne sont jamais réutilisés : une adhésion supprimée laisse un « trou », c'est normal.

-- 2) Colonnes utilisées par le générateur (ignorer celles qui existent déjà)
alter table adhesions add column if not exists reference      text unique default next_adhesion_reference();
alter table adhesions add column if not exists photo_b64      text;         -- JPEG en data URL / base64
alter table adhesions add column if not exists signature_b64  text;         -- PNG transparent en data URL / base64
alter table adhesions add column if not exists signed_at      timestamptz;
alter table adhesions add column if not exists validated_at   timestamptz;
