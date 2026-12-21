-- Publicly expose only the seller category for products, never profile contact details.
-- products.id is BIGINT in this project.

drop function if exists public.get_product_owner_roles(uuid[]);
drop function if exists public.get_product_owner_roles(bigint[]);

create or replace function public.get_product_owner_roles(product_ids bigint[])
returns table (product_id bigint, owner_role text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, pr.role::text
  from public.products p
  join public.profiles pr on pr.id = p.farmer_id
  where p.id = any(product_ids)
    and pr.role in ('farmer', 'trader', 'factory');
$$;

revoke all on function public.get_product_owner_roles(bigint[]) from public;
grant execute on function public.get_product_owner_roles(bigint[]) to anon, authenticated;
