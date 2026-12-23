-- Base de l'arbre : lecture pour la famille invitée, écriture pour les éditeurs. Aucun nom de famille ici.
alter table prive.famille add column if not exists role text not null default 'lecteur' check (role in ('lecteur', 'editeur'));
create or replace function prive.est_editeur() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from prive.famille f where f.email = lower(auth.jwt() ->> 'email') and f.role = 'editeur')
$$;
revoke all on function prive.est_editeur() from public, anon;
grant execute on function prive.est_editeur() to authenticated;

create table if not exists public.documents (id text primary key, titre text not null, type text not null default 'dossier', date_texte text not null default '', annee int, lieu text not null default '', cote text not null default '', texte text not null default '', images jsonb not null default '[]', vignette text, liens jsonb not null default '[]');
create table if not exists public.personnes (id text primary key, prenoms text not null default '', nom text not null default '', autres_noms text not null default '', sexe text not null default 'M' check (sexe in ('M', 'F')), vivant boolean not null default false, statut text not null default 'K' check (statut in ('P', 'C', 'S', 'V', 'K')), note text not null default '', pere_id text references public.personnes on delete set null deferrable initially deferred, mere_id text references public.personnes on delete set null deferrable initially deferred, photo text, liens jsonb not null default '[]');
create table if not exists public.unions (id text primary key, a_id text not null references public.personnes on delete cascade, b_id text not null references public.personnes on delete cascade, type text not null default 'mariage' check (type in ('mariage', 'couple')), date text not null default '', lieu text not null default '', texte text not null default '', fin_date text not null default '', fin_type text not null default '', fin_texte text not null default '', document_id text references public.documents on delete set null, source text not null default '', preuve text not null default 'famille');
create table if not exists public.evenements (id text primary key, personne_id text not null references public.personnes on delete cascade, type text not null check (type in ('naissance', 'deces', 'metier', 'domicile', 'autre')), date text not null default '', lieu text not null default '', texte text not null default '', document_id text references public.documents on delete set null, source text not null default '', preuve text not null default 'famille' check (preuve in ('acte', 'source', 'note', 'arbre', 'famille')));
create table if not exists public.document_personnes (document_id text references public.documents on delete cascade, personne_id text references public.personnes on delete cascade, rang int not null default 0, primary key (document_id, personne_id));
create table if not exists public.pistes (id text primary key, genre text not null default 'piste', titre text not null, texte text not null default '', etat text not null default 'a-faire' check (etat in ('a-faire', 'en-cours', 'trouve', 'sans-issue')), personne_id text references public.personnes on delete set null, rang int not null default 0);
create table if not exists public.lieux (nom text primary key, lat double precision not null, lon double precision not null);
create table if not exists public.recits (id text primary key, titre text not null, racine_id text references public.personnes on delete set null, texte text not null default '', rang int not null default 0);
create table if not exists public.reglages (cle text primary key, valeur text not null);
create table if not exists public.propositions (id bigint generated always as identity primary key, personne_id text references public.personnes on delete cascade, texte text not null check (length(texte) between 1 and 4000), auteur text not null default lower(auth.jwt() ->> 'email'), etat text not null default 'nouvelle' check (etat in ('nouvelle', 'acceptee', 'refusee')), le timestamptz not null default now());
create table if not exists public.journal (id bigint generated always as identity primary key, le timestamptz not null default now(), auteur text, action text not null, table_nom text not null, avant jsonb, apres jsonb);
create table if not exists public.sauvegardes (jour date primary key default current_date, contenu jsonb not null);
create index if not exists evenements_personne on public.evenements (personne_id);
create index if not exists journal_le on public.journal (le desc);

-- Tout l'arbre en un objet
create or replace function prive.contenu() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('format', 'arbre-familial', 'version', 1,
    'personnes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.personnes t),
    'unions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.unions t),
    'evenements', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id), '[]') from public.evenements t),
    'documents', (select coalesce(jsonb_agg(to_jsonb(t) order by t.annee, t.id), '[]') from public.documents t),
    'document_personnes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.document_id, t.rang), '[]') from public.document_personnes t),
    'pistes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.rang), '[]') from public.pistes t),
    'lieux', (select coalesce(jsonb_agg(to_jsonb(t) order by t.nom), '[]') from public.lieux t),
    'recits', (select coalesce(jsonb_agg(to_jsonb(t) order by t.rang), '[]') from public.recits t),
    'reglages', (select coalesce(jsonb_agg(to_jsonb(t) order by t.cle), '[]') from public.reglages t))
$$;
revoke all on function prive.contenu() from public, anon, authenticated;
-- Un lecteur ne voit que l'année pour les personnes vivantes
create or replace function public.arbre() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c jsonb; begin
  if not prive.est_famille() then raise exception 'acces reserve' using errcode = '42501'; end if;
  c := prive.contenu();
  if prive.est_editeur() then return c || '{"role":"editeur"}'; end if;
  return c || jsonb_build_object('role', 'lecteur', 'pistes', '[]'::jsonb,
    'personnes', (select coalesce(jsonb_agg(case when p.vivant then to_jsonb(p) || '{"note":"","liens":[]}' else to_jsonb(p) end order by p.id), '[]') from public.personnes p),
    'unions', (select coalesce(jsonb_agg(case when a.vivant or b.vivant then to_jsonb(u) || jsonb_build_object('date', coalesce(substring(u.date from '\d{4}'), ''), 'lieu', '', 'texte', '', 'fin_date', '', 'fin_type', '', 'fin_texte', '') else to_jsonb(u) end order by u.id), '[]') from public.unions u join public.personnes a on a.id = u.a_id join public.personnes b on b.id = u.b_id),
    'evenements', (select coalesce(jsonb_agg(case when p.vivant then to_jsonb(e) || jsonb_build_object('date', coalesce(substring(e.date from '\d{4}'), ''), 'lieu', '', 'texte', '') else to_jsonb(e) end order by e.id), '[]') from public.evenements e join public.personnes p on p.id = e.personne_id where not p.vivant or e.type = 'naissance'));
end $$;
revoke all on function public.arbre() from public, anon;
grant execute on function public.arbre() to authenticated;

-- Historique, et une sauvegarde complète avant la première modification de chaque jour
create or replace function prive.photo_du_jour() returns void language sql volatile security definer set search_path = '' as $$
  insert into public.sauvegardes (jour, contenu) select current_date, prive.contenu() where exists (select 1 from public.personnes) on conflict (jour) do nothing;
  delete from public.sauvegardes where jour not in (select s.jour from public.sauvegardes s order by s.jour desc limit 30)
$$;
revoke all on function prive.photo_du_jour() from public, anon, authenticated;
create or replace function prive.avant() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform prive.photo_du_jour(); return null; end $$;
create or replace function prive.noter() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('arbre.import', true), '') <> 'oui' and (tg_op <> 'UPDATE' or to_jsonb(old) <> to_jsonb(new)) then
    insert into public.journal (auteur, action, table_nom, avant, apres) values (lower(auth.jwt() ->> 'email'), tg_op, tg_table_name, case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  end if;
  return null;
end $$;

-- Remplace tout l'arbre par un fichier ; la version d'avant est gardée dans les sauvegardes
create or replace function public.importer(contenu jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t text; n int; bilan jsonb := '{}'; begin
  if not prive.est_editeur() then raise exception 'reserve aux editeurs' using errcode = '42501'; end if;
  if contenu ->> 'format' is distinct from 'arbre-familial' or jsonb_array_length(contenu -> 'personnes') < 1 then raise exception 'fichier non reconnu'; end if;
  if exists (select 1 from public.personnes) then
    insert into public.sauvegardes values (current_date, prive.contenu()) on conflict (jour) do update set contenu = excluded.contenu;
  end if;
  perform set_config('arbre.import', 'oui', true);
  create temp table props on commit drop as select personne_id, texte, auteur, etat, le from public.propositions;
  foreach t in array array['document_personnes', 'evenements', 'unions', 'pistes', 'recits', 'lieux', 'reglages', 'documents', 'personnes'] loop
    execute format('delete from public.%I where true', t);
  end loop;
  foreach t in array array['documents', 'personnes', 'unions', 'evenements', 'document_personnes', 'pistes', 'lieux', 'recits', 'reglages'] loop
    execute format('insert into public.%1$I select * from jsonb_populate_recordset(null::public.%1$I, $1)', t) using coalesce(contenu -> t, '[]');
    get diagnostics n = row_count; bilan := bilan || jsonb_build_object(t, n);
  end loop;
  insert into public.propositions (personne_id, texte, auteur, etat, le) select personne_id, texte, auteur, etat, le from pg_temp.props where personne_id in (select id from public.personnes);
  perform set_config('arbre.import', '', true);
  insert into public.journal (auteur, action, table_nom, apres) values (lower(auth.jwt() ->> 'email'), 'IMPORT', 'arbre', bilan);
  return bilan;
end $$;
revoke all on function public.importer(jsonb) from public, anon;
grant execute on function public.importer(jsonb) to authenticated;

-- Annule une modification de l'historique
create or replace function public.annuler(numero bigint) returns void language plpgsql security definer set search_path = '' as $$
declare j public.journal; cle text; n int; begin
  if not prive.est_editeur() then raise exception 'reserve aux editeurs' using errcode = '42501'; end if;
  select * into j from public.journal where id = numero;
  if j.id is null or j.action = 'IMPORT' or j.table_nom not in ('personnes', 'unions', 'evenements', 'documents', 'document_personnes', 'pistes', 'recits', 'lieux', 'reglages') then raise exception 'rien a annuler'; end if;
  if j.action = 'INSERT' then
    execute format('delete from public.%1$I t where to_jsonb(t) = $1', j.table_nom) using j.apres;
  elsif j.action = 'UPDATE' then
    select string_agg(quote_ident(c.column_name), ', ') into cle from information_schema.columns c where c.table_schema = 'public' and c.table_name = j.table_nom;
    execute format('update public.%1$I t set (%2$s) = (select %2$s from jsonb_populate_record(null::public.%1$I, $1)) where to_jsonb(t) = $2', j.table_nom, cle) using j.avant, j.apres;
  else
    execute format('insert into public.%1$I select * from jsonb_populate_record(null::public.%1$I, $1)', j.table_nom) using j.avant;
  end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'modifie depuis'; end if;
end $$;
revoke all on function public.annuler(bigint) from public, anon;
grant execute on function public.annuler(bigint) to authenticated;

-- Droits : les éditeurs écrivent, les lecteurs passent par arbre() et proposent
do $$ declare t text; begin
  foreach t in array array['personnes', 'unions', 'evenements', 'documents', 'document_personnes', 'pistes', 'lieux', 'recits', 'reglages', 'propositions', 'journal', 'sauvegardes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('drop policy if exists editeurs on public.%I', t);
    if t in ('journal', 'sauvegardes') then
      execute format('grant select on public.%I to authenticated', t);
      execute format('create policy editeurs on public.%I for select to authenticated using ((select prive.est_editeur()))', t);
    else
      execute format('grant select, insert, update, delete on public.%I to authenticated', t);
      execute format('create policy editeurs on public.%I for all to authenticated using ((select prive.est_editeur())) with check ((select prive.est_editeur()))', t);
      if t <> 'propositions' then
        execute format('drop trigger if exists avant on public.%I', t);
        execute format('create trigger avant before insert or update or delete on public.%I for each statement execute function prive.avant()', t);
        execute format('drop trigger if exists noter on public.%I', t);
        execute format('create trigger noter after insert or update or delete on public.%I for each row execute function prive.noter()', t);
      end if;
    end if;
  end loop;
end $$;
drop policy if exists proposer on public.propositions;
create policy proposer on public.propositions for insert to authenticated with check ((select prive.est_famille()) and etat = 'nouvelle' and auteur = lower(auth.jwt() ->> 'email'));
drop policy if exists "Les éditeurs ajoutent des images" on storage.objects;
create policy "Les éditeurs ajoutent des images" on storage.objects for insert to authenticated with check (bucket_id = 'arbre' and (select prive.est_editeur()));

-- Appel quotidien qui garde le projet actif ; ne donne accès à rien
create or replace function public.signe_de_vie() returns date language sql stable set search_path = '' as $$ select current_date $$;
grant execute on function public.signe_de_vie() to anon, authenticated;
