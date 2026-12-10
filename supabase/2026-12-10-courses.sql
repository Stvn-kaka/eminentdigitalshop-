-- Video courses. Additive only: nothing is dropped except widening the delivery check to allow 'course'.
-- 1) Courses are delivered as 'course' (watched in the library, never downloaded).
alter table public.products drop constraint if exists products_delivery_check;
alter table public.products add constraint products_delivery_check check (delivery in ('download', 'reader', 'both', 'course'));

-- 2) Lessons. Video links are private: only admins read this table directly.
--    Buyers get their links through /api/course after a purchase check.
create table if not exists public.course_lessons (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products on delete cascade,
  module text,                         -- e.g. "Module 1: Getting started" (lessons with the same text are grouped)
  title text not null,
  video_url text,                      -- Bunny, YouTube, Vimeo or a direct MP4 link
  duration_min int,
  notes text,
  is_preview boolean not null default false, -- free preview anyone can watch on the product page
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists course_lessons_product on public.course_lessons (product_id, sort_order);
alter table public.course_lessons enable row level security;
do $$ begin create policy "admin all" on public.course_lessons for all using (public.has_role('admin')) with check (public.has_role('admin'));
exception when duplicate_object then null; end $$;

-- 3) Each buyer's progress per lesson. People only see and change their own rows.
create table if not exists public.lesson_progress (
  user_id uuid not null references auth.users on delete cascade,
  lesson_id uuid not null references public.course_lessons on delete cascade,
  product_id uuid not null references public.products on delete cascade,
  done boolean not null default false,
  position_sec int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
alter table public.lesson_progress enable row level security;
do $$ begin create policy "own progress" on public.lesson_progress for all using (user_id = auth.uid()) with check (user_id = auth.uid());
exception when duplicate_object then null; end $$;

-- 4) Public course outline for the product page: titles and lengths only, never the video links.
create or replace function public.course_outline(p_slug text)
returns table (id uuid, module text, title text, duration_min int, is_preview boolean, sort_order int)
language sql stable security definer set search_path = public as $$
  select l.id, l.module, l.title, l.duration_min, l.is_preview, l.sort_order
  from course_lessons l join products p on p.id = l.product_id
  where p.slug = p_slug and p.status = 'published'
  order by l.sort_order, l.created_at
$$;
grant execute on function public.course_outline(text) to anon, authenticated;
