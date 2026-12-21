-- Publicly expose only the seller category for products, never profile contact details.
create or replace function public.get_product_owner_roles(product_ids uuid[])
returns table (product_id uuid, owner_role text)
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

revoke all on function public.get_product_owner_roles(uuid[]) from public;
grant execute on function public.get_product_owner_roles(uuid[]) to anon, authenticated;
