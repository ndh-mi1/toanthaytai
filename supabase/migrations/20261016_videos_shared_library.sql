-- =============================================================================
-- Tuần 7 — Kho Video bài giảng dùng chung (ADR-34)
-- Bỏ phụ thuộc class_id; metadata lọc grade/topic; YouTube-only; RLS authenticated
-- QUAN TRỌNG: Drop policy phụ thuộc class_id TRƯỚC khi drop cột.
-- =============================================================================

alter table public.videos enable row level security;

-- 0. Gỡ policy / FK phụ thuộc class_id (trước khi drop cột)
drop policy if exists "Học sinh xem video lớp mình học" on public.videos;
drop policy if exists "Admin quản lý video bài giảng" on public.videos;
drop policy if exists "Authenticated xem video published" on public.videos;
drop policy if exists "Staff quản lý video bài giảng" on public.videos;

alter table public.videos drop constraint if exists videos_class_id_fkey;

-- 1. Schema videos
alter table public.videos drop column if exists class_id;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'videos' and column_name = 'lesson_name'
  ) then
    alter table public.videos rename column lesson_name to title;
  end if;
end $$;

alter table public.videos add column if not exists youtube_id text;
alter table public.videos add column if not exists description text;
alter table public.videos add column if not exists grade int;
alter table public.videos add column if not exists topic text;
alter table public.videos add column if not exists is_published boolean default true;
alter table public.videos add column if not exists is_featured boolean default false;
alter table public.videos add column if not exists created_by uuid references public.users(id);
alter table public.videos add column if not exists updated_at timestamptz default now();

-- Ràng buộc khối (null = mọi khối)
alter table public.videos drop constraint if exists videos_grade_check;
alter table public.videos
  add constraint videos_grade_check
  check (grade is null or grade in (10, 11, 12));

create index if not exists idx_videos_order on public.videos (order_index asc, created_at desc);
create index if not exists idx_videos_youtube_id on public.videos (youtube_id);
create index if not exists idx_videos_grade on public.videos (grade);
create index if not exists idx_videos_published on public.videos (is_published);

-- 2. Lượt xem nhẹ (unique / học sinh / video / ngày)
create table if not exists public.video_views (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  student_id uuid not null references public.users(id) on delete cascade,
  watched_at timestamptz not null default now(),
  watch_date date not null default (timezone('Asia/Ho_Chi_Minh', now()))::date,
  unique (video_id, student_id, watch_date)
);

create index if not exists idx_video_views_video on public.video_views (video_id);
create index if not exists idx_video_views_student on public.video_views (student_id);

alter table public.video_views enable row level security;

-- 3. RLS videos (policy mới)
create policy "Authenticated xem video published"
  on public.videos for select
  using (
    auth.role() = 'authenticated'
    and (is_published = true or public.is_staff())
  );

create policy "Staff quản lý video bài giảng"
  on public.videos for all
  using (public.is_staff())
  with check (public.is_staff());

-- 4. RLS video_views
drop policy if exists "HS ghi lượt xem của mình" on public.video_views;
drop policy if exists "HS xem lượt xem của mình" on public.video_views;
drop policy if exists "Staff xem mọi lượt xem video" on public.video_views;

create policy "HS ghi lượt xem của mình"
  on public.video_views for insert
  with check (auth.uid() = student_id);

create policy "HS xem lượt xem của mình"
  on public.video_views for select
  using (auth.uid() = student_id or public.is_staff());

create policy "Staff xem mọi lượt xem video"
  on public.video_views for select
  using (public.is_staff());

grant select, insert on public.video_views to authenticated;
grant all on public.videos to authenticated;
grant all on public.video_views to service_role;
grant all on public.videos to service_role;
