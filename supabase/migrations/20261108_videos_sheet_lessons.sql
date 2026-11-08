-- =============================================================================
-- Video bài giảng khớp form Sheet thầy (ADR-34 bổ sung)
-- Chương · tiêu đề bài · Đề bài / Đáp án / Handout · nhiều RECORD (P1/P2/P3)
-- program = tên tab Sheet (vd LỚP 12T1-2)
-- =============================================================================

alter table public.videos add column if not exists chapter text;
alter table public.videos add column if not exists de_bai_url text;
alter table public.videos add column if not exists dap_an_url text;
alter table public.videos add column if not exists handout_url text;
alter table public.videos add column if not exists record_part int;
alter table public.videos add column if not exists program text;

comment on column public.videos.chapter is 'CHƯƠNG HỌC trên Sheet thầy (vd HÀM SỐ VÀ ĐỒ THỊ)';
comment on column public.videos.de_bai_url is 'Link ĐỀ BÀI (Drive/PDF…)';
comment on column public.videos.dap_an_url is 'Link ĐÁP ÁN';
comment on column public.videos.handout_url is 'Link HANDOUT';
comment on column public.videos.record_part is 'Thứ tự RECORD P1/P2/P3 (null = một bản ghi)';
comment on column public.videos.program is 'Tab Sheet / nhóm ca (vd LỚP 12T1-2, ÔN TẬP HỌC KÌ I)';

-- Đồng bộ topic ← chapter nếu topic trống (lọc Portal cũ)
update public.videos
set topic = chapter
where (topic is null or length(trim(topic)) = 0)
  and chapter is not null
  and length(trim(chapter)) > 0;

create index if not exists idx_videos_chapter on public.videos (chapter);
create index if not exists idx_videos_program on public.videos (program);
