-- GLOBAL MARKET RWANDA: final security and privacy-consent hardening
-- Run once in Supabase SQL Editor. Safe to re-run.

begin;

-- 1) Correct the public seller-role RPC: products.id is BIGINT.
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

-- 2) Store explicit farmer consent and the exact time/version accepted.
alter table public.farmer_challenges
  add column if not exists privacy_consent boolean not null default false,
  add column if not exists privacy_consent_at timestamptz,
  add column if not exists privacy_policy_version text;

create or replace function public.gmr_record_farmer_consent()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.privacy_consent is distinct from true then
    raise exception 'Privacy consent is required before submitting a farmer challenge.';
  end if;
  new.privacy_consent_at := now();
  new.privacy_policy_version := coalesce(nullif(new.privacy_policy_version, ''), '2026-12-22');
  return new;
end;
$$;

drop trigger if exists gmr_record_farmer_consent on public.farmer_challenges;
create trigger gmr_record_farmer_consent
before insert on public.farmer_challenges
for each row execute function public.gmr_record_farmer_consent();

revoke all on function public.gmr_record_farmer_consent() from public, anon, authenticated;

-- Re-assert strict farmer challenge access: farmers submit their own only;
-- only admins can read, update or delete the sensitive reports.
alter table public.farmer_challenges enable row level security;
alter table public.farmer_challenges force row level security;
revoke all on public.farmer_challenges from anon, authenticated;
grant insert, select, update, delete on public.farmer_challenges to authenticated;

drop policy if exists "Farmers can submit their own challenge reports" on public.farmer_challenges;
create policy "Farmers can submit their own challenge reports"
on public.farmer_challenges for insert to authenticated
with check (
  farmer_id = auth.uid()
  and privacy_consent = true
  and privacy_consent_at is not null
  and nullif(trim(privacy_policy_version), '') is not null
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'farmer'
  )
);

drop policy if exists "Only admins can read farmer challenge reports" on public.farmer_challenges;
create policy "Only admins can read farmer challenge reports"
on public.farmer_challenges for select to authenticated
using (public.is_admin());

drop policy if exists "Only admins can update farmer challenge reports" on public.farmer_challenges;
create policy "Only admins can update farmer challenge reports"
on public.farmer_challenges for update to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Only admins can delete farmer challenge reports" on public.farmer_challenges;
create policy "Only admins can delete farmer challenge reports"
on public.farmer_challenges for delete to authenticated
using (public.is_admin());

-- 3) A private helper used by database-side guards.
create or replace function public.gmr_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.gmr_is_admin() from public, anon, authenticated;

-- 4) Enforce important permissions in database triggers, not only in JavaScript.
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
       or actor_role not in ('trader', 'factory') then
      raise exception 'Only traders and factories may create orders for themselves.';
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

drop trigger if exists gmr_orders_insert_guard on public.orders;
create trigger gmr_orders_insert_guard
before insert on public.orders
for each row execute function public.gmr_guard_market_mutations();

drop trigger if exists gmr_orders_update_delete_guard on public.orders;
create trigger gmr_orders_update_delete_guard
before update or delete on public.orders
for each row execute function public.gmr_guard_market_mutations();

drop trigger if exists gmr_products_delete_guard on public.products;
create trigger gmr_products_delete_guard
before delete on public.products
for each row execute function public.gmr_guard_market_mutations();

drop trigger if exists gmr_seed_requests_insert_guard on public.seed_requests;
create trigger gmr_seed_requests_insert_guard
before insert on public.seed_requests
for each row execute function public.gmr_guard_market_mutations();

drop trigger if exists gmr_seed_requests_update_delete_guard on public.seed_requests;
create trigger gmr_seed_requests_update_delete_guard
before update or delete on public.seed_requests
for each row execute function public.gmr_guard_market_mutations();

drop trigger if exists gmr_support_messages_delete_guard on public.support_messages;
create trigger gmr_support_messages_delete_guard
before delete on public.support_messages
for each row execute function public.gmr_guard_market_mutations();

revoke all on function public.gmr_guard_market_mutations() from public, anon, authenticated;

-- 5) Prevent users from changing their own role or creating another Admin.
create or replace function public.gmr_protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if new.role = 'admin' and old.role <> 'admin' then
      raise exception 'A new administrator cannot be created through profile editing.';
    end if;
    if not public.gmr_is_admin() then
      raise exception 'Only an administrator may change user roles.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists gmr_protect_profile_role on public.profiles;
create trigger gmr_protect_profile_role
before update of role on public.profiles
for each row execute function public.gmr_protect_profile_role();

revoke all on function public.gmr_protect_profile_role() from public, anon, authenticated;

-- 6) Rebuild account deletion as an Admin-only operation.
-- Drop the previous signature first so its old return type cannot block this migration.
-- Related records are removed first, then the profile and Auth account.
drop function if exists public.admin_delete_user(uuid);

create function public.admin_delete_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  deleted_count integer;
begin
  if auth.uid() is null or not public.gmr_is_admin() then
    raise exception 'Only an administrator may delete accounts.';
  end if;
  if target_user_id is null or target_user_id = auth.uid() then
    raise exception 'You cannot delete the active administrator account.';
  end if;

  delete from public.orders
  where buyer_id = target_user_id
     or product_id in (
       select id from public.products where farmer_id = target_user_id
     );

  delete from public.products where farmer_id = target_user_id;
  delete from public.seed_requests where farmer_id = target_user_id;
  delete from public.support_messages
    where user_id = target_user_id or sender_id = target_user_id;
  delete from public.notifications where recipient_id = target_user_id;
  delete from public.farmer_challenges where farmer_id = target_user_id;
  delete from public.profiles where id = target_user_id;

  delete from auth.users where id = target_user_id;
  get diagnostics deleted_count = row_count;
  if deleted_count = 0 then
    raise exception 'The requested account was not found.';
  end if;
end;
$$;

revoke all on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;

commit;
