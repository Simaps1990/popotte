-- Podium de l'année en cours : les 3 plus gros payeurs, plus la ligne de la personne connectée.
-- À exécuter une fois dans Supabase (SQL Editor). Ne modifie aucune donnée, lecture seule.
-- Seules les dettes `paid` (validées par un popotier) comptent, à la date de validation :
-- `updated_at`, car l'appli ne modifie plus une dette une fois payée. Une correction en masse
-- faite à la main sur d'anciennes dettes payées les ferait changer d'année.
create or replace function public.get_podium()
returns table (rang int, username text, total numeric, moi boolean)
language sql
stable
security definer
set search_path = public
as $$
  with totaux as (
    select p.id, coalesce(p.username, 'Sans pseudo') as username, sum(d.amount) as total,
           row_number() over (order by sum(d.amount) desc, p.username) as rang
    from debts d
    join profiles p on p.id = d.user_id
    where d.status = 'paid'
      and d.updated_at >= date_trunc('year', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris'
      and coalesce(p.username, '') not ilike 'supprime%'
    group by p.id, p.username
    having sum(d.amount) > 0
  )
  select t.rang::int, t.username, t.total, coalesce(t.id = auth.uid(), false)
  from totaux t
  where t.rang <= 3 or t.id = auth.uid()
  order by t.rang;
$$;

revoke execute on function public.get_podium() from public, anon;
grant execute on function public.get_podium() to authenticated;

-- Contrôle : affiche le podium actuel.
select rang, username, total from public.get_podium();
