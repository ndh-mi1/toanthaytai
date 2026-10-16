-- Class Command Board — mã HS vận hành (student_code)
-- Username đăng nhập giữ nguyên (ADR-12); student_code là mã lớp kiểu K18-002

alter table public.users
  add column if not exists student_code text;

create unique index if not exists users_student_code_unique
  on public.users (student_code)
  where student_code is not null and length(trim(student_code)) > 0;

comment on column public.users.student_code is
  'Mã học sinh vận hành lớp (vd K18-002). Không thay username đăng nhập.';
