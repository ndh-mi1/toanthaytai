-- ==============================================================================
-- Migration: consultation_leads (đăng ký tư vấn từ Landing)
-- Chạy trên Supabase SQL Editor nếu DB đã tồn tại.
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

create index if not exists consultation_leads_created_idx
  on public.consultation_leads (created_at desc);

alter table public.consultation_leads enable row level security;

-- Không cho anon đọc/ghi trực tiếp. Insert/Select/Update qua API (service role).
drop policy if exists "Staff xem đăng ký tư vấn" on public.consultation_leads;
create policy "Staff xem đăng ký tư vấn"
  on public.consultation_leads for select
  using (public.is_staff());

drop policy if exists "Staff cập nhật đăng ký tư vấn" on public.consultation_leads;
create policy "Staff cập nhật đăng ký tư vấn"
  on public.consultation_leads for update
  using (public.is_staff())
  with check (public.is_staff());

-- Insert công khai chỉ qua service_role (API POST), không mở policy insert cho anon.

grant all on table public.consultation_leads to service_role;
grant select, update on table public.consultation_leads to authenticated;
