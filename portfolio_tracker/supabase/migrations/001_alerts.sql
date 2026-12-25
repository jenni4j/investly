-- Email alerts. Run once in the Supabase SQL editor.
-- Safe to re-run: it only creates what is missing and never touches existing tables' data.

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  watchlist_id bigint not null references public.watchlist (id) on delete cascade,
  ticker text not null,
  stock_name text not null,
  request_text text not null check (char_length(request_text) between 1 and 300),
  rule jsonb not null,
  status text not null default 'active' check (status in ('active', 'sent', 'paused')),
  -- False while the condition is already true, so an alert only fires when it newly becomes true.
  armed boolean not null default true,
  last_checked_date date not null,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists alerts_user_id_idx on public.alerts (user_id);
create index if not exists alerts_active_idx on public.alerts (ticker) where status = 'active';

create table if not exists public.alert_events (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.alerts (id) on delete cascade,
  price_date date not null,
  recent_closes jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'sent')),
  attempts integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  -- One email at most for each alert and price date.
  unique (alert_id, price_date)
);

create table if not exists public.job_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean,
  summary jsonb
);

alter table public.alerts enable row level security;
alter table public.alert_events enable row level security;
alter table public.job_runs enable row level security;

-- Users can read and delete their own alerts. Only the server creates or changes them.
drop policy if exists "Read own alerts" on public.alerts;
create policy "Read own alerts" on public.alerts
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Delete own alerts" on public.alerts;
create policy "Delete own alerts" on public.alerts
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.alerts, public.alert_events, public.job_runs from anon, authenticated;
grant select, delete on public.alerts to authenticated;
grant all on public.alerts, public.alert_events, public.job_runs to service_role;
