-- Best sellers: run once in Supabase > SQL Editor (safe to run again).
-- Additive only. Returns ONLY product ids and how many paid orders each one has,
-- for published products. No emails, names, amounts or order details are exposed.
-- Until this is run (or while there are no paid sales), the "Best sellers" section
-- on the home page simply stays hidden.
create or replace function public.product_sales()
returns table (product_id uuid, sales_count bigint)
language sql stable security definer set search_path = public as $$
  select oi.product_id, count(*)::bigint as sales_count
  from order_items oi
  join orders o on o.id = oi.order_id and o.status = 'paid'
  join products p on p.id = oi.product_id and p.status = 'published'
  group by oi.product_id
$$;
revoke all on function public.product_sales() from public;
grant execute on function public.product_sales() to anon, authenticated;
