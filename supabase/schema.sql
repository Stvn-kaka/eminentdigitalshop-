-- Eminent Digital Shop: run once in Supabase > SQL Editor
create extension if not exists pgcrypto;
create table user_roles(user_id uuid references auth.users on delete cascade, role text check (role in ('admin')), primary key(user_id, role));
create function has_role(r text) returns boolean language sql stable security definer set search_path = public as $$ select exists(select 1 from user_roles where user_id = auth.uid() and role = r) $$;
create table products(id uuid primary key default gen_random_uuid(), slug text unique not null, title text not null, subtitle text, description text,
  product_type text not null default 'ebook' check (product_type in ('ebook','template','guide','course')),
  price_kobo int not null default 0, compare_at_price_kobo int, cover_image_url text,
  status text not null default 'draft' check (status in ('draft','published','archived')), is_featured boolean default false,
  created_at timestamptz default now(), updated_at timestamptz default now());
create table product_files(id uuid primary key default gen_random_uuid(), product_id uuid references products on delete cascade, file_path text not null, file_name text, sort_order int default 0);
create table coupons(id uuid primary key default gen_random_uuid(), code text unique not null, discount_type text check (discount_type in ('percent','fixed')), discount_value int not null, max_redemptions int, redemption_count int default 0, expires_at timestamptz, is_active boolean default true);
create table orders(id uuid primary key default gen_random_uuid(), order_number text unique default ('EDS-' || (floor(random()*900000)+100000)::int), email text not null, full_name text,
  status text default 'pending' check (status in ('pending','paid','failed','abandoned','refunded')), subtotal_kobo int, discount_kobo int default 0, total_kobo int,
  coupon_id uuid references coupons, paid_at timestamptz, created_at timestamptz default now());
create table order_items(id uuid primary key default gen_random_uuid(), order_id uuid references orders on delete cascade, product_id uuid references products,
  title_snapshot text, price_kobo_snapshot int, download_token text unique default encode(gen_random_bytes(24),'hex'), download_limit int default 10);
create table payments(id uuid primary key default gen_random_uuid(), order_id uuid references orders on delete cascade, provider text default 'paystack', reference text unique not null,
  status text default 'initiated', amount_kobo int, channel text, paid_at timestamptz, raw jsonb, created_at timestamptz default now());
create table downloads(id uuid primary key default gen_random_uuid(), order_item_id uuid references order_items on delete cascade, ip text, downloaded_at timestamptz default now());
create table newsletter_subscribers(email text primary key, created_at timestamptz default now());
create table contact_messages(id uuid primary key default gen_random_uuid(), name text, email text, message text, created_at timestamptz default now());
create table testimonials(id uuid primary key default gen_random_uuid(), author_name text, quote text, is_published boolean default true, sort_order int default 0);
create table faqs(id uuid primary key default gen_random_uuid(), question text, answer text, is_published boolean default true, sort_order int default 0);
create table site_settings(id int primary key default 1 check (id = 1), site_name text default 'Eminent Digital Shop', tagline text, contact_email text, contact_phone text, about text, privacy text, terms text, logo_url text, hero_headline text, hero_subtext text, hero_video_url text);
create table social_links(platform text primary key, url text, is_active boolean default true);
insert into site_settings default values;
insert into social_links(platform) values ('facebook'),('instagram'),('x'),('linkedin'),('tiktok'),('youtube');

do $$ declare t text; begin
  foreach t in array array['user_roles','products','product_files','coupons','orders','order_items','payments','downloads','newsletter_subscribers','contact_messages','testimonials','faqs','site_settings','social_links'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "admin all" on %I for all using (has_role(''admin'')) with check (has_role(''admin''))', t);
  end loop;
end $$;
create policy "public read" on products for select using (status = 'published');
create policy "public read" on testimonials for select using (is_published);
create policy "public read" on faqs for select using (is_published);
create policy "public read" on site_settings for select using (true);
create policy "public read" on social_links for select using (is_active);
create policy "public insert" on newsletter_subscribers for insert with check (true);
create policy "public insert" on contact_messages for insert with check (true);

insert into storage.buckets(id, name, public) values ('covers','covers',true), ('product-files','product-files',false) on conflict do nothing;
create policy "covers read" on storage.objects for select using (bucket_id = 'covers');
create policy "admin storage" on storage.objects for all using (has_role('admin') and bucket_id in ('covers','product-files')) with check (has_role('admin') and bucket_id in ('covers','product-files'));

-- 2026-12-06: local-currency pricing. Nigeria pays price_kobo in NGN; other countries pay price_usd_cents in USD.
alter table products add column if not exists price_usd_cents int, add column if not exists compare_at_price_usd_cents int;
alter table orders add column if not exists currency text not null default 'NGN' check (currency in ('NGN','USD'));
alter table payments add column if not exists currency text not null default 'NGN';
