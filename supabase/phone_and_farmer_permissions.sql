-- GLOBAL MARKET RWANDA: phone details, farmer permissions, and seed-request deletion
-- Run this migration in Supabase SQL Editor after the matching website deployment.

begin;

alter table public.orders
  add column if not exists buyer_phone text;

alter table public.seed_requests
  add column if not exists phone text;

create or replace function public.gmr_guard_market_mutations()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
begin
  select role into actor_role
  from public.profiles
  where id = auth.uid();

  if TG_TABLE_NAME = 'orders' and TG_OP = 'INSERT' then
    if new.buyer_id is distinct from auth.uid()
       or actor_role is distinct from 'trader'
          and actor_role is distinct from 'factory' then
      raise exception 'Only traders and factories may create orders for themselves.';
    end if;
    if nullif(trim(new.buyer_phone), '') is null then
      raise exception 'A phone number is required for every order.';
    end if;
    if exists (
      select 1 from public.products p
      where p.id = new.product_id and p.farmer_id = auth.uid()
    ) then
      raise exception 'You cannot order your own product.';
    end if;
    new.status := 'pending';
    return new;
  end if;

  if TG_TABLE_NAME = 'seed_requests' and TG_OP = 'INSERT' then
    if new.farmer_id is distinct from auth.uid()
       or actor_role is distinct from 'farmer' then
      raise exception 'Only farmers may submit seed requests for themselves.';
    end if;
    if nullif(trim(new.phone), '') is null then
      raise exception 'A phone number is required for every seed request.';
    end if;
    new.status := 'pending';
    return new;
  end if;

  if not public.gmr_is_admin() then
    raise exception 'Only an administrator may perform this action.';
  end if;

  if TG_OP = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

-- Reassert trigger attachment so the updated checks apply to inserts and
-- admin-only update/delete operations for orders and seed requests.
drop trigger if exists gmr_orders_insert_guard on public.orders;
create trigger gmr_orders_insert_guard
before insert on public.orders
for each row execute function public.gmr_guard_market_mutations();

drop trigger if exists gmr_orders_update_delete_guard on public.orders;
create trigger gmr_orders_update_delete_guard
before update or delete on public.orders
for each row execute function public.gmr_guard_market_mutations();

drop trigger if exists gmr_seed_requests_insert_guard on public.seed_requests;
create trigger gmr_seed_requests_insert_guard
before insert on public.seed_requests
for each row execute function public.gmr_guard_market_mutations();

drop trigger if exists gmr_seed_requests_update_delete_guard on public.seed_requests;
create trigger gmr_seed_requests_update_delete_guard
before update or delete on public.seed_requests
for each row execute function public.gmr_guard_market_mutations();

revoke all on function public.gmr_guard_market_mutations() from public, anon, authenticated;

-- Ensure an explicit Admin-only DELETE policy exists for seed requests.
alter table public.seed_requests enable row level security;
grant delete on public.seed_requests to authenticated;
drop policy if exists "gmr_admin_delete_seed_requests" on public.seed_requests;
create policy "gmr_admin_delete_seed_requests"
on public.seed_requests
for delete
to authenticated
using (public.gmr_is_admin());

commit;
