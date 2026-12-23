-- Lot 1 : données dans la base, dépôt direct pendant une fenêtre limitée, signe de vie
create table if not exists prive.paquet (id int primary key default 1 check (id = 1), donnees jsonb not null, pages jsonb not null, maj timestamptz not null default now());
create table if not exists prive.fenetre (empreinte text primary key, fin timestamptz not null);
create table if not exists prive.vie (id int primary key default 1 check (id = 1), vu timestamptz not null default now());
alter table prive.paquet enable row level security;
alter table prive.fenetre enable row level security;
alter table prive.vie enable row level security;
create or replace function prive.jeton_ok(jeton text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from prive.fenetre f where f.empreinte = encode(sha256(convert_to(jeton, 'UTF8')), 'hex') and f.fin > now())
$$;
revoke all on function prive.jeton_ok(text) from public, anon, authenticated;
create or replace function public.deposer(jeton text, donnees jsonb, pages jsonb) returns timestamptz language plpgsql security definer set search_path = '' as $$
begin
  if not prive.jeton_ok(jeton) then raise exception 'refus' using errcode = '42501'; end if;
  insert into prive.paquet as p (id, donnees, pages, maj) values (1, deposer.donnees, deposer.pages, now())
  on conflict (id) do update set donnees = excluded.donnees, pages = excluded.pages, maj = now();
  return now();
end $$;
create or replace function public.lire_arbre() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('donnees', p.donnees, 'pages', p.pages, 'maj', p.maj) from prive.paquet p where prive.est_famille()
$$;
revoke all on function public.lire_arbre() from public, anon;
grant execute on function public.lire_arbre() to authenticated;
revoke all on function public.deposer(text, jsonb, jsonb) from public;
grant execute on function public.deposer(text, jsonb, jsonb) to anon;
create or replace function public.signe_de_vie() returns date language sql volatile security definer set search_path = '' as $$
  insert into prive.vie as v (id, vu) values (1, now()) on conflict (id) do update set vu = now() where v.vu < now() - interval '1 hour';
  select current_date
$$;
revoke all on function public.signe_de_vie() from public;
grant execute on function public.signe_de_vie() to anon, authenticated;
