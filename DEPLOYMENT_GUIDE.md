# HƯỚNG DẪN ĐÓNG GÓI & DEPLOY PRODUCTION (VERCEL + SUPABASE)

Hệ thống **Lớp Toán Thầy Tài** (Next.js 14 App Router + Tailwind CSS + Supabase) đã được rà soát an toàn bảo mật, dọn dẹp và kiểm thử tự động 100%.

---

## 1. CÁC BƯỚC CHUẨN BỊ TRÊN SUPABASE

1. **Đăng nhập Supabase Dashboard**: [https://supabase.com/dashboard](https://supabase.com/dashboard)
2. **Tạo mới hoặc mở Project hiện tại**.
3. **Mở SQL Editor** và chạy các script migration theo thứ tự:
   - **Bước 3.1**: Chạy toàn bộ file [`supabase/schema.sql`](supabase/schema.sql) để tạo 10 bảng cơ sở dữ liệu cốt lõi, triggers, RLS policies và dữ liệu 7 lớp mẫu.
   - **Bước 3.2**: Chạy [`supabase/migrations/20261002_consultation_leads.sql`](supabase/migrations/20261002_consultation_leads.sql) để tạo bảng nhận đăng ký tư vấn từ Landing page.
   - **Bước 3.3**: Chạy [`supabase/migrations/20261003_attendance_system.sql`](supabase/migrations/20261003_attendance_system.sql) để tạo indexes và hoàn thiện RLS cho điểm danh GPS.
4. **Khởi tạo tài khoản Quản trị viên (Admin Thầy Tài)**:
   - Chạy script: `node scripts/seed-users.mjs`
   - Hoặc tạo tài khoản trên giao diện Supabase Auth với email `thaytai@lophoc.internal` và role `admin` trong bảng `public.users`.
5. **Lấy các Khóa Bí Mật (API Keys)**:
   - Vào **Project Settings -> API**:
     - `Project URL` -> `NEXT_PUBLIC_SUPABASE_URL`
     - `Project API keys (anon / public)` -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `Project API keys (service_role / secret)` -> `SUPABASE_SERVICE_ROLE_KEY` *(Tuyệt đối giữ bí mật)*

---

## 2. DEPLOY LÊN VERCEL (RECOMMENDED)

### Cách A: Deploy qua Vercel Dashboard (GitHub / GitLab / Bitbucket)
1. Đẩy mã nguồn dự án lên kho Git riêng (Private Repository).
2. Đăng nhập [Vercel](https://vercel.com/) -> Chọn **Add New Project**.
3. Chọn Repository dự án `lophoc`.
4. Cấu hình **Build and Output Settings**:
   - Framework Preset: `Next.js`
   - Build Command: `npm run build`
   - Output Directory: `.next`
5. Khai báo **Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`: URL project Supabase
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Khóa anon public
   - `SUPABASE_SERVICE_ROLE_KEY`: Khóa service role bí mật
   - `GEMINI_API_KEY`: *(Tùy chọn)* Khóa API Google Gemini để nhận diện tự động đề thi từ Word/PDF
6. Bấm **Deploy**. Vercel sẽ tự động build và cấp tên miền `*.vercel.app` miễn phí có HTTPS.

### Cách B: Deploy trực tiếp bằng Vercel CLI
```bash
npm install -g vercel
vercel login
vercel
# Trả lời các câu hỏi cấu hình dự án, sau đó thêm biến môi trường:
vercel env add NEXT_PUBLIC_SUPABASE_URL production
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production
vercel env add SUPABASE_SERVICE_ROLE_KEY production
vercel env add GEMINI_API_KEY production
# Deploy bản production:
vercel --prod
```

---

## 3. CHECKLIST KIỂM THỬ TRƯỚC KHI BÀN GIAO THỰC CHIẾN

- [x] **Biên dịch Production**: `npm run build` thành công 100% (10 routes tĩnh & dynamic).
- [x] **Kiểm thử Toàn Diện**: `npm run test:audit` đạt 100% PASS:
  - Rà soát bảo mật 22 API endpoints (RBAC admin/ta/student).
  - Không rò rỉ Service Role Key ra client browser.
  - Zero-knowledge masking đề thi bài tập cho học sinh.
  - Quyền riêng tư GPS (ADR-03): Chỉ lưu `distance_m` và `status`, không lưu GPS thô.
  - Bật RLS 100% trên các bảng cơ sở dữ liệu.
- [x] **Dọn dẹp mã nguồn**: Đã xóa các file log và tệp rác.

---

## 4. HỖ TRỢ VẬN HÀNH & HOTLINE
- Hotline / Zalo: **096 122 36 80**
- Hệ thống sẵn sàng vận hành tại:
  - Cổng Quản trị: `/admin`
  - Cổng Học sinh: `/portal`
  - Landing Page: `/`
