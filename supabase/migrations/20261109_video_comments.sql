-- Bình luận dưới video bài giảng (portal học sinh)
create table if not exists public.video_comments (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) > 0 and char_length(body) <= 1000),
  created_at timestamptz not null default now()
);

create index if not exists idx_video_comments_video
  on public.video_comments (video_id, created_at desc);

alter table public.video_comments enable row level security;

drop policy if exists "Authenticated đọc comment video" on public.video_comments;
drop policy if exists "Học sinh / staff đăng comment" on public.video_comments;

create policy "Authenticated đọc comment video"
  on public.video_comments for select
  to authenticated
  using (true);

create policy "Học sinh / staff đăng comment"
  on public.video_comments for insert
  to authenticated
  with check (auth.uid() = user_id);

grant select, insert on public.video_comments to authenticated;
grant all on public.video_comments to service_role;
