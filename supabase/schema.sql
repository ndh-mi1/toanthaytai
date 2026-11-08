-- ==============================================================================
-- DATABASE SCHEMA CHO HỆ THỐNG LỚP TOÁN THẦY TÀI (MULTI-CLASS SYSTEM)
-- Phiên bản: Tuần 1 - Nền tảng Supabase + Auth 3 role + RLS
-- Tuân thủ chặt chẽ: .agent/DESIGN.md, .agent/RULES.md, .agent/MEMORY.md
-- ==============================================================================

-- 1. BẬT TIỆN ÍCH EXTENSION CẦN THIẾT
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ==============================================================================
-- 2. TẠO 10 BẢNG CƠ SỞ DỮ LIỆU
-- ==============================================================================

-- 2.1. Bảng users: Liên kết trực tiếp với auth.users(id)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'ta', 'student')) default 'student',
  full_name text not null,
  phone text,
  student_code text,               -- Mã HS vận hành (vd K18-002), không thay username
  created_at timestamptz default now()
);

create unique index if not exists users_student_code_unique
  on public.users (student_code)
  where student_code is not null and length(trim(student_code)) > 0;

-- 2.2. Bảng classes: Danh sách lớp học theo Khối x Trình độ
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,              -- vd: "Toán 10 - Nâng Cao & Tư Duy Chuyên"
  grade smallint not null check (grade in (10, 11, 12)),
  level text not null check (level in ('dễ', 'vừa', 'khó')),
  schedule_day text,               -- vd: "Thứ 3, Thứ 7"
  schedule_time text,              -- vd: "19:00 - 21:00"
  location_lat double precision,   -- Tọa độ phòng học cố định để mở điểm danh
  location_lng double precision,
  ta_id uuid references public.users(id) on delete set null,
  created_at timestamptz default now()
);

-- 2.3. Bảng class_enrollments: Học sinh tham gia lớp (Nhiều - Nhiều)
create table if not exists public.class_enrollments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references public.classes(id) on delete cascade not null,
  student_id uuid references public.users(id) on delete cascade not null,
  created_at timestamptz default now(),
  unique(class_id, student_id)
);

-- 2.4. Bảng attendance_sessions: Phiên điểm danh do Admin/TA mở theo buổi học
create table if not exists public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references public.classes(id) on delete cascade not null,
  opened_by uuid references public.users(id) not null,
  session_lat double precision not null,
  session_lng double precision not null,
  radius_m int default 200,
  pin_code text,                    -- PIN 4 số ngẫu nhiên (không hash từ id)
  opened_at timestamptz default now(),
  expires_at timestamptz not null   -- opened_at + 30 phút
);

-- 2.5. Bảng attendance_records: Kết quả điểm danh (TUYỆT ĐỐI KHÔNG LƯU TỌA ĐỘ THÔ CỦA HỌC SINH)
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.attendance_sessions(id) on delete cascade not null,
  student_id uuid references public.users(id) on delete cascade not null,
  distance_m int,                   -- Khoảng cách mét tính từ phòng học
  status text not null check (status in ('present', 'out_of_range', 'expired')),
  checked_at timestamptz default now(),
  unique(session_id, student_id)
);

-- 2.6. Bảng assignments: Đề bài tập về nhà / Deadline
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references public.classes(id) on delete cascade not null,
  title text not null,
  question_file_url text,          -- Link file đề PDF/Word trong Storage
  answer_key jsonb,                -- Parse từ Excel: [{question_no, type, correct_answer, points}]
  deadline timestamptz not null,
  created_at timestamptz default now()
);

-- 2.7. Bảng submissions: Bài nộp bài tập của học sinh
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid references public.assignments(id) on delete cascade not null,
  student_id uuid references public.users(id) on delete cascade not null,
  answers jsonb not null,          -- [{question_no, student_answer}]
  score numeric,
  is_late boolean default false,
  submitted_at timestamptz default now(),
  unique(assignment_id, student_id)
);

-- 2.8. Bảng exams: Đề thi trực tiếp trên lớp
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references public.classes(id) on delete cascade not null,
  title text not null,
  duration_minutes int not null,
  opens_at timestamptz not null,
  answer_key jsonb,                -- [{question_no, type, correct_answer, points}]
  created_at timestamptz default now()
);

-- 2.9. Bảng exam_attempts: Phiên làm bài kiểm tra (Giờ tính theo SERVER)
create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid references public.exams(id) on delete cascade not null,
  student_id uuid references public.users(id) on delete cascade not null,
  started_at timestamptz not null,       -- Giờ do SERVER chốt
  deadline_at timestamptz not null,      -- started_at + duration_minutes (SERVER tính)
  answers jsonb default '{}',            -- Autosave debounce từng câu
  score numeric,
  submitted_at timestamptz,
  unique(exam_id, student_id)
);

-- 2.10. Bảng videos: Kho Video bài giảng dùng chung (YouTube iframe — ADR-34)
-- Khớp Sheet thầy: chương · bài · đề/đáp án/handout · nhiều RECORD · tab program
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,                   -- TIÊU ĐỀ BÀI HỌC
  video_url text not null,               -- YouTube watch / youtu.be / embed (RECORD)
  youtube_id text,                       -- trích từ video_url
  description text,
  grade int check (grade is null or grade in (10, 11, 12)), -- null = mọi khối
  topic text,                            -- alias lọc; thường = chapter
  chapter text,                          -- CHƯƠNG HỌC
  de_bai_url text,
  dap_an_url text,
  handout_url text,
  record_part int,                       -- P1/P2/P3
  program text,                          -- tab Sheet (LỚP 12T1-2…)
  order_index int default 0,
  is_published boolean default true,
  is_featured boolean default false,
  created_by uuid references public.users(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2.11. Lượt xem video nhẹ (unique học sinh × video × ngày)
create table if not exists public.video_views (
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references public.videos(id) on delete cascade,
  student_id uuid not null references public.users(id) on delete cascade,
  watched_at timestamptz not null default now(),
  watch_date date not null default (timezone('Asia/Ho_Chi_Minh', now()))::date,
  unique (video_id, student_id, watch_date)
);

-- ==============================================================================
-- 3. HÀM VÀ TRIGGER TỰ ĐỘNG ĐỒNG BỘ AUTH.USERS VÀO PUBLIC.USERS
-- ==============================================================================

-- Hàm xử lý tự động khi có user mới tạo trong auth.users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.users (id, role, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'role', 'student'),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone'
  )
  on conflict (id) do update set
    role = coalesce(excluded.role, public.users.role),
    full_name = coalesce(excluded.full_name, public.users.full_name),
    phone = coalesce(excluded.phone, public.users.phone);
  return new;
end;
$$;

-- Trigger chạy sau khi có lệnh INSERT trên auth.users
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Đồng bộ ngay các user đã tạo từ trước (nếu có) vào public.users
insert into public.users (id, role, full_name, phone)
select 
  id, 
  coalesce(raw_user_meta_data->>'role', 'student'),
  coalesce(raw_user_meta_data->>'full_name', split_part(email, '@', 1)),
  raw_user_meta_data->>'phone'
from auth.users
on conflict (id) do update set
  role = coalesce(excluded.role, public.users.role),
  full_name = coalesce(excluded.full_name, public.users.full_name),
  phone = coalesce(excluded.phone, public.users.phone);

-- Hàm kiểm tra quyền admin / TA tiện dụng cho RLS
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.users
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.users
    where id = auth.uid() and role in ('admin', 'ta')
  );
$$;

create or replace function public.is_ta()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.users
    where id = auth.uid() and role = 'ta'
  );
$$;

-- ==============================================================================
-- 4. BẬT ROW LEVEL SECURITY (RLS) & THIẾT LẬP POLICIES BẢO MẬT
-- ==============================================================================

alter table public.users enable row level security;
alter table public.classes enable row level security;
alter table public.class_enrollments enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.exams enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.videos enable row level security;
alter table public.video_views enable row level security;

-- 4.1. Policies cho bảng users (Mô hình Closed Provisioning Auth: Admin & TA)
drop policy if exists "Ai cũng có thể xem profile cơ bản" on public.users;
drop policy if exists "Xem profile bản thân hoặc staff" on public.users;
create policy "Xem profile bản thân hoặc staff"
  on public.users for select
  using (auth.uid() = id or public.is_staff());

drop policy if exists "Người dùng tự cập nhật thông tin của mình" on public.users;
create policy "Người dùng tự cập nhật thông tin của mình"
  on public.users for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create or replace function public.lock_users_role_column()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    new.role := old.role;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_lock_users_role on public.users;
create trigger trg_lock_users_role
  before update on public.users
  for each row
  execute procedure public.lock_users_role_column();

drop policy if exists "Admin có toàn quyền trên bảng users" on public.users;
create policy "Admin có toàn quyền trên bảng users"
  on public.users for all
  using (public.is_admin());

drop policy if exists "Trợ giảng có thể quản lý thông tin học sinh" on public.users;
create policy "Trợ giảng có thể quản lý thông tin học sinh"
  on public.users for update
  using (public.is_ta() and role = 'student')
  with check (public.is_ta() and role = 'student');

-- 4.2. Policies cho bảng classes
drop policy if exists "Mọi người đều có thể xem danh sách lớp" on public.classes;
create policy "Mọi người đều có thể xem danh sách lớp"
  on public.classes for select
  using (true);

drop policy if exists "Admin và TA có quyền quản lý lớp" on public.classes;
create policy "Admin và TA có quyền quản lý lớp"
  on public.classes for all
  using (public.is_staff());

-- 4.3. Policies cho bảng class_enrollments (Học sinh chỉ xem lớp của mình)
drop policy if exists "Học sinh xem lớp mình đang học" on public.class_enrollments;
create policy "Học sinh xem lớp mình đang học"
  on public.class_enrollments for select
  using (auth.uid() = student_id or public.is_staff());

drop policy if exists "Admin quản lý danh sách học sinh vào lớp" on public.class_enrollments;
create policy "Admin quản lý danh sách học sinh vào lớp"
  on public.class_enrollments for all
  using (public.is_staff());

-- 4.4. Policies cho các bảng tài liệu, bài tập, video, điểm danh (Cơ bản Tuần 1)
drop policy if exists "Học sinh xem bài tập của lớp mình" on public.assignments;
drop policy if exists "Staff xem bài tập" on public.assignments;
create policy "Staff xem bài tập"
  on public.assignments for select
  using (public.is_staff());

drop policy if exists "Admin tạo và sửa bài tập" on public.assignments;
create policy "Admin tạo và sửa bài tập"
  on public.assignments for all
  using (public.is_staff());

drop policy if exists "Học sinh xem video lớp mình học" on public.videos;
drop policy if exists "Admin quản lý video bài giảng" on public.videos;
drop policy if exists "Authenticated xem video published" on public.videos;
drop policy if exists "Staff quản lý video bài giảng" on public.videos;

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

drop policy if exists "HS ghi lượt xem của mình" on public.video_views;
drop policy if exists "HS xem lượt xem của mình" on public.video_views;
drop policy if exists "Staff xem mọi lượt xem video" on public.video_views;

create policy "HS ghi lượt xem của mình"
  on public.video_views for insert
  with check (auth.uid() = student_id);

create policy "HS xem lượt xem của mình"
  on public.video_views for select
  using (auth.uid() = student_id or public.is_staff());

drop policy if exists "Học sinh xem kết quả điểm danh của mình" on public.attendance_records;
create policy "Học sinh xem kết quả điểm danh của mình"
  on public.attendance_records for select
  using (auth.uid() = student_id or public.is_staff());

drop policy if exists "Học sinh gửi điểm danh" on public.attendance_records;
create policy "Học sinh gửi điểm danh"
  on public.attendance_records for insert
  with check (auth.uid() = student_id);

drop policy if exists "Admin/TA quản lý phiên điểm danh" on public.attendance_sessions;
create policy "Admin/TA quản lý phiên điểm danh"
  on public.attendance_sessions for all
  using (public.is_staff());

drop policy if exists "Học sinh xem phiên điểm danh đang mở" on public.attendance_sessions;
drop policy if exists "HS xem phiên lớp mình hoặc staff" on public.attendance_sessions;
create policy "HS xem phiên lớp mình hoặc staff"
  on public.attendance_sessions for select
  using (
    public.is_staff()
    or exists (
      select 1 from public.class_enrollments ce
      where ce.class_id = attendance_sessions.class_id
        and ce.student_id = auth.uid()
    )
  );

drop policy if exists "Học sinh xem bài nộp của mình" on public.submissions;
create policy "Học sinh xem bài nộp của mình"
  on public.submissions for select
  using (auth.uid() = student_id or public.is_staff());

drop policy if exists "Học sinh nộp bài tập" on public.submissions;
create policy "Học sinh nộp bài tập"
  on public.submissions for insert
  with check (auth.uid() = student_id and score is null);

drop policy if exists "Staff quản lý bài nộp" on public.submissions;
create policy "Staff quản lý bài nộp"
  on public.submissions for all
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Học sinh xem lượt thi của mình" on public.exam_attempts;
create policy "Học sinh xem lượt thi của mình"
  on public.exam_attempts for select
  using (auth.uid() = student_id or public.is_staff());

drop policy if exists "Học sinh tạo và lưu lượt thi" on public.exam_attempts;
drop policy if exists "Staff quản lý lượt thi" on public.exam_attempts;
create policy "Staff quản lý lượt thi"
  on public.exam_attempts for all
  using (public.is_staff())
  with check (public.is_staff());

drop policy if exists "Mọi người xem đề thi đang mở" on public.exams;
drop policy if exists "Staff xem đề thi" on public.exams;
create policy "Staff xem đề thi"
  on public.exams for select
  using (public.is_staff());

drop policy if exists "Admin quản lý đề thi" on public.exams;
create policy "Admin quản lý đề thi"
  on public.exams for all
  using (public.is_staff());

-- ==============================================================================
-- 4.B Bảng consultation_leads: Đăng ký tư vấn từ Landing (Admin + TA xem)
-- ==============================================================================

create table if not exists public.consultation_leads (
  id uuid primary key default gen_random_uuid(),
  student_name text not null,
  phone text not null,
  grade smallint not null check (grade in (10, 11, 12)),
  note text,
  status text not null default 'new'
    check (status in ('new', 'contacted', 'enrolled', 'closed')),
  staff_note text,
  handled_by uuid references public.users(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists consultation_leads_status_idx
  on public.consultation_leads (status, created_at desc);

alter table public.consultation_leads enable row level security;

drop policy if exists "Staff xem đăng ký tư vấn" on public.consultation_leads;
create policy "Staff xem đăng ký tư vấn"
  on public.consultation_leads for select
  using (public.is_staff());

drop policy if exists "Staff cập nhật đăng ký tư vấn" on public.consultation_leads;
create policy "Staff cập nhật đăng ký tư vấn"
  on public.consultation_leads for update
  using (public.is_staff())
  with check (public.is_staff());

-- ==============================================================================
-- 5. SEED DATA KHỞI TẠO CÁC LỚP HỌC MẪU CỦA LỚP TOÁN THẦY TÀI
-- ==============================================================================

insert into public.classes (name, grade, level, schedule_day, schedule_time)
values
  ('Toán 10 - Căn Bản & Nền Tảng', 10, 'dễ', 'Thứ 2, Thứ 5', '17:30 - 19:30'),
  ('Toán 10 - Nâng Cao & Tư Duy Chuyên', 10, 'khó', 'Thứ 3, Thứ 7', '19:00 - 21:00'),
  ('Toán 11 - Tiêu Chuẩn & Luyện Dạng', 11, 'vừa', 'Thứ 4, Thứ 6', '17:30 - 19:30'),
  ('Toán 11 - Vận Dụng Cao & Hình Không Gian', 11, 'khó', 'Thứ 3, Chủ Nhật', '19:00 - 21:00'),
  ('Toán 12 - Lấy Gốc & Tối Ưu Điểm 7-8', 12, 'dễ', 'Thứ 2, Thứ 6', '19:30 - 21:30'),
  ('Toán 12 - Luyện Đề TN THPT & ĐGNL', 12, 'vừa', 'Thứ 4, Thứ 7', '19:30 - 21:30'),
  ('Toán 12 - Mục Tiêu 9+ & Thủ Khoa Đại Học', 12, 'khó', 'Thứ 5, Chủ Nhật', '19:30 - 21:30')
on conflict do nothing;

-- ==============================================================================
-- 6. CẤP QUYỀN TRUY CẬP SCHEMA CHO API (PHÒNG KHI BỊ TẮT TỰ ĐỘNG EXPOSE)
-- ==============================================================================
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all routines in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on routines to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

