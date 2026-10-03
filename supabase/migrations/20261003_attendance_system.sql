-- ==============================================================================
-- MIGRATION: PHÂN HỆ ĐIỂM DANH GPS ĐỘNG (TUẦN 3)
-- Tuân thủ: ADR-02 (200m / 30 phút), ADR-03 (Bảo vệ riêng tư, không lưu GPS học sinh),
--           ADR-14 (Tọa độ động theo thiết bị Thầy/TA mở phiên).
-- ==============================================================================

-- 1. Bảng attendance_sessions (Phiên điểm danh)
create table if not exists public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references public.classes(id) on delete cascade not null,
  opened_by uuid references public.users(id) not null,
  session_lat double precision not null,
  session_lng double precision not null,
  radius_m int default 200,
  opened_at timestamptz default now(),
  expires_at timestamptz not null
);

-- 2. Bảng attendance_records (Kết quả điểm danh)
-- TUYỆT ĐỐI KHÔNG CÓ CỘT LƯU LAT/LNG CỦA HỌC SINH (ADR-03)
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.attendance_sessions(id) on delete cascade not null,
  student_id uuid references public.users(id) on delete cascade not null,
  distance_m int,                   -- Khoảng cách mét tính từ phòng học
  status text not null check (status in ('present', 'out_of_range', 'expired')),
  checked_at timestamptz default now(),
  unique(session_id, student_id)
);

-- 3. Tạo Indexes tối ưu truy vấn
create index if not exists idx_attendance_sessions_class_id on public.attendance_sessions(class_id);
create index if not exists idx_attendance_sessions_expires_at on public.attendance_sessions(expires_at);
create index if not exists idx_attendance_records_session_id on public.attendance_records(session_id);
create index if not exists idx_attendance_records_student_id on public.attendance_records(student_id);

-- 4. Bật Row Level Security (RLS)
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;

-- 5. RLS Policies cho attendance_sessions
drop policy if exists "Admin/TA quản lý phiên điểm danh" on public.attendance_sessions;
create policy "Admin/TA quản lý phiên điểm danh"
  on public.attendance_sessions for all
  using (public.is_staff());

drop policy if exists "Học sinh xem phiên điểm danh lớp mình" on public.attendance_sessions;
create policy "Học sinh xem phiên điểm danh lớp mình"
  on public.attendance_sessions for select
  using (
    public.is_staff() or
    exists (
      select 1 from public.class_enrollments ce
      where ce.class_id = attendance_sessions.class_id and ce.student_id = auth.uid()
    )
  );

-- 6. RLS Policies cho attendance_records
drop policy if exists "Admin/TA xem tất cả bản ghi điểm danh" on public.attendance_records;
create policy "Admin/TA xem tất cả bản ghi điểm danh"
  on public.attendance_records for select
  using (public.is_staff());

drop policy if exists "Học sinh xem kết quả điểm danh của mình" on public.attendance_records;
create policy "Học sinh xem kết quả điểm danh của mình"
  on public.attendance_records for select
  using (auth.uid() = student_id);

drop policy if exists "Học sinh gửi điểm danh" on public.attendance_records;
create policy "Học sinh gửi điểm danh"
  on public.attendance_records for insert
  with check (auth.uid() = student_id);
