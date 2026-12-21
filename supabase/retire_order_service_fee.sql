-- GLOBAL MARKET RWANDA: retire the old 500 RWF order service-fee field.
-- Run once in Supabase SQL Editor. This does not affect order status or ownership.

begin;

alter table public.orders
  alter column service_fee drop default;

alter table public.orders
  alter column service_fee drop not null;

update public.orders
set service_fee = null
where service_fee is not null;

comment on column public.orders.service_fee is
  'Legacy field retained for compatibility only. GLOBAL MARKET RWANDA does not charge an order service fee.';

commit;
