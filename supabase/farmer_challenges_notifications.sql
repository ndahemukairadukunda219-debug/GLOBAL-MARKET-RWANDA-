-- GLOBAL MARKET RWANDA: add farmer phone and notify admins on new challenge
-- Run this script in Supabase SQL Editor after the first farmer_challenges migration.

alter table public.farmer_challenges
  add column if not exists phone text;

create or replace function public.notify_admin_farmer_challenge()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (recipient_id, title, body, type, is_read)
  select
    p.id,
    'Imbogamizi nshya y''umuhinzi',
    'Umuhinzi ' || new.full_name || ' yohereje imbogamizi nshya. Reba muri Admin Dashboard.',
    'farmer_challenge',
    false
  from public.profiles p
  where p.role = 'admin';

  return new;
end;
$$;

drop trigger if exists on_farmer_challenge_notify_admin on public.farmer_challenges;

create trigger on_farmer_challenge_notify_admin
after insert on public.farmer_challenges
for each row
execute function public.notify_admin_farmer_challenge();

revoke all on function public.notify_admin_farmer_challenge() from public, anon, authenticated;
