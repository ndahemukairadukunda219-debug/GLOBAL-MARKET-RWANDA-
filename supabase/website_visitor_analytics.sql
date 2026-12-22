-- GLOBAL MARKET RWANDA: Website visitor analytics
-- Stores an anonymous random browser key and page path only.
-- No names, emails, phone numbers, or account IDs are collected.
create table if not exists public.gmr_website_visits (
  id bigint generated always as identity primary key,
  visitor_key text not null,
  page_path text not null default '/',
  visited_at timestamptz not null default now()
);
create index if not exists gmr_website_visits_visited_at_idx
  on public.gmr_website_visits (visited_at);
alter table public.gmr_website_visits enable row level security;
drop policy if exists "Public can record website visits" on public.gmr_website_visits;
create policy "Public can record website visits"
  on public.gmr_website_visits for insert to anon, authenticated
  with check (length(visitor_key) between 20 and 80 and length(page_path) between 1 and 300);
drop policy if exists "Admins can read website visits" on public.gmr_website_visits;
create policy "Admins can read website visits"
  on public.gmr_website_visits for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));
revoke all on public.gmr_website_visits from anon, authenticated;
grant insert (visitor_key, page_path) on public.gmr_website_visits to anon, authenticated;
grant select on public.gmr_website_visits to authenticated;
