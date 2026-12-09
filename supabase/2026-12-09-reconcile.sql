-- Payment safety net: every 2 minutes, Supabase calls /api/reconcile, which asks Flutterwave about
-- recent unpaid orders and delivers any that were paid (even if the redirect and webhook both failed).
create extension if not exists pg_cron;
create extension if not exists pg_net;
create table if not exists public.app_secrets (name text primary key, value text not null);
alter table public.app_secrets enable row level security; -- no policies: only the service role can read it
insert into public.app_secrets (name, value) values ('reconcile_token', encode(gen_random_bytes(24), 'hex')) on conflict (name) do nothing;
select cron.schedule('eds-reconcile-payments', '*/2 * * * *', $$
  select net.http_post(
    url := 'https://eminentdigitalshop.store/api/reconcile',
    headers := jsonb_build_object('content-type', 'application/json', 'x-reconcile-token', (select value from public.app_secrets where name = 'reconcile_token')),
    body := '{}'::jsonb, timeout_milliseconds := 25000)
$$);
