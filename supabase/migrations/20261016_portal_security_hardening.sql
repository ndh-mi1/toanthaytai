-- Portal security hardening (2026-10-16)
-- 1) Khóa tự leo quyền role trên public.users
-- 2) Che answer_key: HS không SELECT trực tiếp exams/assignments (chỉ qua API service role)
-- 3) exam_attempts: HS chỉ SELECT; ghi điểm chỉ qua API
-- 4) submissions: không cho HS tự ghi score khi INSERT
-- 5) attendance_sessions.pin_code ngẫu nhiên; HS không đọc rộng mọi phiên
-- 6) Thu hẹp SELECT users (phone) — vẫn cho authenticated xem profile cơ bản của chính mình + staff

-- --------------------------------------------------------------------------
-- 1. Khóa cột role khi tự UPDATE
-- --------------------------------------------------------------------------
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

drop policy if exists "Người dùng tự cập nhật thông tin của mình" on public.users;
create policy "Người dùng tự cập nhật thông tin của mình"
  on public.users for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Thu hẹp SELECT users: chính mình hoặc staff (tránh dump phone toàn hệ thống)
drop policy if exists "Ai cũng có thể xem profile cơ bản" on public.users;
create policy "Xem profile bản thân hoặc staff"
  on public.users for select
  using (auth.uid() = id or public.is_staff());

-- --------------------------------------------------------------------------
-- 2. assignments / exams: chỉ staff SELECT qua RLS (HS dùng Next.js API)
-- --------------------------------------------------------------------------
drop policy if exists "Học sinh xem bài tập của lớp mình" on public.assignments;
drop policy if exists "Staff xem bài tập" on public.assignments;
create policy "Staff xem bài tập"
  on public.assignments for select
  using (public.is_staff());

drop policy if exists "Mọi người xem đề thi đang mở" on public.exams;
drop policy if exists "Staff xem đề thi" on public.exams;
create policy "Staff xem đề thi"
  on public.exams for select
  using (public.is_staff());

-- --------------------------------------------------------------------------
-- 3. exam_attempts: bỏ FOR ALL — HS chỉ đọc; ghi qua service role API
-- --------------------------------------------------------------------------
drop policy if exists "Học sinh tạo và lưu lượt thi" on public.exam_attempts;
drop policy if exists "Staff quản lý lượt thi" on public.exam_attempts;
create policy "Staff quản lý lượt thi"
  on public.exam_attempts for all
  using (public.is_staff())
  with check (public.is_staff());

-- SELECT policy "Học sinh xem lượt thi của mình" giữ nguyên

-- --------------------------------------------------------------------------
-- 4. submissions: chặn ghi score giả khi INSERT
-- --------------------------------------------------------------------------
drop policy if exists "Học sinh nộp bài tập" on public.submissions;
create policy "Học sinh nộp bài tập"
  on public.submissions for insert
  with check (auth.uid() = student_id and score is null);

drop policy if exists "Staff quản lý bài nộp" on public.submissions;
create policy "Staff quản lý bài nộp"
  on public.submissions for all
  using (public.is_staff())
  with check (public.is_staff());

-- --------------------------------------------------------------------------
-- 5. PIN ngẫu nhiên trên attendance_sessions
-- --------------------------------------------------------------------------
alter table public.attendance_sessions
  add column if not exists pin_code text;

-- Backfill phiên cũ (legacy hash deterministic để verify cũ vẫn chạy qua resolveSessionPin)
-- Không bắt buộc fill; app fallback generateSessionPin(id)

-- Thu hẹp SELECT phiên điểm danh: staff hoặc HS đã ghi danh lớp đó
drop policy if exists "Học sinh xem phiên điểm danh đang mở" on public.attendance_sessions;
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

-- Không inject pin_code cho HS qua RLS (họ vẫn SELECT được cột nếu có quyền cột).
-- API active đã không trả pin_code cho HS. Thu hồi SELECT pin_code khỏi authenticated:
-- (Postgres column privilege — optional; service_role bypass)
revoke select on public.attendance_sessions from anon, authenticated;
grant select (
  id, class_id, opened_by, session_lat, session_lng, radius_m,
  opened_at, expires_at
) on public.attendance_sessions to authenticated;
-- Staff cần pin_code qua API service role (bypasses grants). Admin client = service_role.
