-- Newsletter LE GARROT : identité de l'abonné et désinscription autonome.
create extension if not exists pgcrypto;
alter table public.newsletter_abonnes add column if not exists nom text not null default '';
alter table public.newsletter_abonnes add column if not exists prenoms text not null default '';
alter table public.newsletter_abonnes add column if not exists unsubscribe_token_hash text;
create unique index if not exists newsletter_unsubscribe_token_unique on public.newsletter_abonnes(unsubscribe_token_hash) where unsubscribe_token_hash is not null;

drop function if exists public.inscrire_newsletter(text);
create or replace function public.inscrire_newsletter(_nom text, _prenoms text, _email text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nom text := btrim(coalesce(_nom,''));
  v_prenoms text := btrim(coalesce(_prenoms,''));
  v_email text := lower(btrim(coalesce(_email,'')));
  v_token text := encode(gen_random_bytes(32), 'hex');
begin
  if length(v_nom) not between 2 and 100 then raise exception 'Saisissez un nom valide.'; end if;
  if length(v_prenoms) not between 2 and 150 then raise exception 'Saisissez vos prénoms.'; end if;
  if length(v_email) not between 6 and 254 or v_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$' then
    raise exception 'Adresse e-mail invalide.';
  end if;
  insert into public.newsletter_abonnes(email, nom, prenoms, source, statut, unsubscribe_token_hash)
  values(v_email, v_nom, v_prenoms, 'actualites', 'actif', encode(digest(v_token, 'sha256'), 'hex'))
  on conflict (lower(email)) do update set nom=excluded.nom, prenoms=excluded.prenoms, statut='actif',
    unsubscribe_token_hash=excluded.unsubscribe_token_hash, updated_at=now();
  return v_token;
end;
$$;
revoke all on function public.inscrire_newsletter(text,text,text) from public;
grant execute on function public.inscrire_newsletter(text,text,text) to anonymous, authenticated;
