-- Digital Reader, step 1. Run once in Supabase > SQL Editor (safe to run again).
-- Additive only: one new column, one new table, two functions. Nothing is dropped or renamed.

-- 1) How each product is delivered. Books are read online by default (no file to copy and resell);
-- the admin can switch a product to 'download' (e.g. templates) or 'both'.
alter table public.products add column if not exists delivery text not null default 'reader';
do $$ begin
  alter table public.products add constraint products_delivery_check check (delivery in ('download', 'reader', 'both'));
exception when duplicate_object then null; end $$;

-- 2) Reading progress per signed-in customer and book. Each person can only see and change their own rows.
create table if not exists public.reading_progress (
  user_id uuid not null references auth.users on delete cascade,
  product_id uuid not null references public.products on delete cascade,
  page int not null default 1,
  pages int,
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
alter table public.reading_progress enable row level security;
do $$ begin
  create policy "own progress" on public.reading_progress for all
    using (user_id = auth.uid()) with check (user_id = auth.uid());
exception when duplicate_object then null; end $$;

-- 3) My Library: the signed-in customer's paid products, matched by their verified login email.
-- Returns only what the library page needs. The download token is only included when the product may be downloaded.
create or replace function public.my_library()
returns table (product_id uuid, slug text, title text, subtitle text, product_type text, cover_image_url text,
               delivery text, download_token text, purchased_at timestamptz, page int, pages int)
language sql stable security definer set search_path = public as $$
  select distinct on (p.id) p.id, p.slug, p.title, p.subtitle, p.product_type, p.cover_image_url, p.delivery,
         case when p.delivery in ('download', 'both') then oi.download_token end,
         o.paid_at, rp.page, rp.pages
  from orders o
  join order_items oi on oi.order_id = o.id
  join products p on p.id = oi.product_id
  left join reading_progress rp on rp.product_id = p.id and rp.user_id = auth.uid()
  where o.status = 'paid'
    and auth.uid() is not null
    and lower(o.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  order by p.id, o.paid_at desc
$$;
revoke all on function public.my_library() from public;
grant execute on function public.my_library() to authenticated;
