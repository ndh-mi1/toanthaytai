# BẢNG THEO DÕI TIẾN ĐỘ DỰ ÁN (PROGRESS.MD)

> **Dự án:** Hệ thống Quản lý Lớp học Thêm Multi-Class (7-8 lớp × ~50 học sinh)  
> **Lộ trình:** 8 tuần phát triển  
> **Trạng thái hiện tại:** **Tuần 1→7 HOÀN THÀNH.** ADR-34 UX+comment đóng 2026-11-09. Ops ADR-35 Phase 1–2 ĐÓNG. **Kế tiếp: Tuần 8 Analytics (ADR-32).**  
> **Cập nhật lần cuối:** 2026-11-09 (Phiên 21: Video UX/comment + dọn data/TK + login/portal)

---

## 1. TỔNG QUAN TIẾN ĐỘ 8 TUẦN

| Tuần | Hạng mục công việc | Trạng thái | Ghi chú & Rủi ro |
|:---:|---|:---:|---|
| **Tuần 1** | **Nền tảng:** Next.js Landing page + Supabase DB Schema + Auth 3 role + RLS | 🟢 **Hoàn thành** | Landing redesign indigo editorial + copy mới (ADR-33); form tư vấn (ADR-26) |
| **Tuần 2** | **Quản lý Lớp & Học sinh:** CRUD lớp, enrollment học sinh, gợi ý lớp theo giờ | 🟢 **Hoàn thành** | CRUD lớp, xếp học sinh, Smart Suggestion thời gian thực, ADR-13 sĩ số mềm |
| **Tuần 3** | **Điểm danh GPS:** Mở phiên 200m/30p, Geolocation động Thầy/TA, Haversine server, không lưu GPS học sinh | 🟢 **Hoàn thành** | ADR-02, ADR-03, ADR-14; Báo cáo buổi; Build pass 100% |
| **Tuần 4-5** | **Deadline (Bài tập):** Giao bài tương tác 3 loại câu, Excel 9 cột, barem Bộ GD&ĐT, khóa điểm lần 1 | 🟢 **ĐÓNG CHÍNH THỨC** | AI PDF/Word + AnswerBank; Excel fallback; HITL crop; LaTeX hygiene (ADR-18→25) |
| **Bổ sung 1** | **LaTeX Math:** Hiển thị công thức toán học KaTeX trong đề và bài làm (ADR-19) | 🟢 **Hoàn thành** | + `latex-hygiene.ts` (ADR-24) |
| **Bổ sung 2** | **Import Word/PDF:** Nạp trực tiếp đề thi từ file Word (.docx) & PDF (.pdf) (ADR-20) | 🟢 **Hoàn thành** | Soft crop `box_2d`; HITL chính (ADR-22/25) |
| **Bổ sung 3** | **Đăng ký tư vấn Landing → Admin/TA** | 🟢 **Hoàn thành** | Bảng `consultation_leads` + tab Đăng ký (ADR-26) |
| **Tuần 6** | **Kiểm tra trên lớp:** Giờ thi server-side, autosave jsonb, tự thu bài | 🟢 **Hoàn thành** | ADR-04; API exams + Admin/Portal UI |
| **Tuần 7** | **Kho Video dùng chung:** YouTube iframe + import Sheet | 🟢 **Hoàn thành** | ADR-34 · Sheet + ôn tập · player/comment · migration `20261109` |
| **Tuần 8** | **Dashboard Phân tích & Leo Rank** | 🟡 *Plan đã chốt* | ADR-32: composite 20/40/40; BXH `grade×level`; mạnh/yếu/trend |
| **Ops** | **Bàn điều khiển ca + Import Sheet** | 🟢 Phase 1–2 | ADR-35; branch `cursor/class-command-board` (cần merge `main` / deploy) |

*Ghi chú ký hiệu: ⚪ Chưa làm | 🟡 Đang làm / Đang chuẩn bị | 🟢 Hoàn thành*

---

## 2. CHI TIẾT TỪNG TUẦN & CHECKLIST HÀNG MỤC

### Tuần 1: Nền tảng & Kiến trúc cốt lõi
- [x] Khởi tạo mã nguồn Next.js (App Router, TypeScript, Tailwind CSS, Lucide icons).
- [x] Xây dựng Landing Page tĩnh bám sát `.agent/DESIGN.md` (chạy local):
  - [x] Hero Section theo phong cách Asymmetric Editorial Bento Grid.
  - [x] Giới thiệu Thầy giáo (Profile Thầy Tài, avatar nét cao 1024x1024, châm ngôn).
  - [x] Đội ngũ Trợ giảng (TeachingAssistants cards).
  - [x] Danh sách lớp học đang mở (ClassList lọc Khối x Trình độ theo schema `classes`).
  - [x] Thông tin liên hệ, hotline 096 122 36 80, địa chỉ, kênh Zalo/Messenger/Fanpage và form tư vấn.
  - [x] Cổng đăng nhập mô phỏng (`/login` ticket style).
- [x] **Trạng thái Landing Page:** 🟢 ĐÃ CHỐT VÀ DUYỆT UI (Làm chuẩn mực thiết kế cho toàn bộ hệ thống).
- [x] Tạo dự án Supabase mới & cấu hình biến môi trường `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
- [x] Soạn thảo file migration `supabase/schema.sql` (10 bảng cơ sở dữ liệu, trigger đồng bộ user, RLS policies, seed 7 lớp học).
- [x] Thiết lập Row Level Security (RLS) cơ bản cho toàn bộ 10 bảng, bổ sung `public.is_ta()` và phân quyền cấp tài khoản.
- [x] Triển khai Mô hình Cấp Tài Khoản Đóng (Closed Provisioning Auth - ADR-10):
  - [x] Xóa bỏ hoàn toàn link/form đăng ký tự do (sign-up) trên toàn hệ thống.
  - [x] Xây dựng Server API `POST /api/admin/users/create` bảo vệ bằng RBAC: Admin tạo TA & Học sinh; TA chỉ được tạo Học sinh.
  - [x] Xây dựng Server API `GET /api/admin/users/list` phân quyền danh sách tài khoản theo role.
  - [x] Tích hợp Modal Cấp tài khoản mới và Bảng danh sách trực tiếp trên trang `/admin`.
- [x] Tích hợp Supabase Auth với 3 role (`admin`, `ta`, `student`) vào `/login` với tính năng tự điền tài khoản test.
- [x] Dựng giao diện `/admin` (Bảng điều khiển Thầy Tài & TA) và `/portal` (Cổng học sinh) chuẩn phong cách Editorial Bento Grid.
- [x] Nâng cấp `Navbar.tsx` lắng nghe session Auth theo thời gian thực và hỗ trợ đăng xuất.
- [x] Chạy script khởi tạo 3 tài khoản mẫu (`scripts/seed-users.mjs`).
- [x] Chạy migration `supabase/schema.sql` trên Supabase SQL Editor thành công (Tạo đủ 10 bảng, RLS, 7 lớp học mẫu).
- [x] Đạt Definition of Done (DoD) Tuần 1: Xác thực cả 3 role đăng nhập, điều hướng chuẩn, RLS bảo vệ dữ liệu.
- [ ] Deploy bản skeleton lên Vercel sau khi hoàn thành kiểm thử Auth live (hoặc gộp ở Tuần 2).

### Tuần 2: Quản lý Lớp học & Học sinh
- [x] Trang quản trị Admin: Thêm/Sửa/Xóa lớp học (`classes`), phân công Trợ giảng, cài đặt GPS phòng học.
- [x] Gán học sinh vào lớp (`class_enrollments`) với giao diện 2 cột trực quan, tìm kiếm nhanh và áp dụng ADR-13 (sĩ số ước lượng ~50 em, không khóa cứng).
- [x] Luồng đăng nhập của học sinh (đã được cấp tài khoản):
  - [x] Học sinh đăng nhập chỉ thấy danh sách lớp mình tham gia (RLS cô lập).
  - [x] Smart Suggestion: Tự động phát hiện và làm nổi bật lớp đang diễn ra (`• ĐANG TRONG GIỜ HỌC`) hoặc ca học tiếp theo dựa theo `schedule_day` + `schedule_time` thời gian thực.
- [x] Đạt Definition of Done (DoD) Tuần 2: Quản lý lớp học và xếp học sinh mượt mà, phân quyền chuẩn, `npm run build` đạt 100%.

### Tuần 3: Điểm danh GPS (Bảo vệ riêng tư)
- [x] Màn hình Admin/TA: Bấm "Mở điểm danh" cho lớp đang dạy (lấy GPS thiết bị Thầy/TA thời gian thực - ADR-14, tạo phiên bán kính 200m, thời hạn 30 phút - ADR-02).
- [x] Màn hình Học sinh: Xin quyền vị trí và gửi tọa độ xác thực về API qua Geolocation API.
- [x] API Route tính Haversine server-side (R ≈ 6,371,000m).
- [x] Lưu kết quả vào `attendance_records`: Tuyệt đối không lưu lat/lng học sinh (ADR-03), chỉ lưu `distance_m` + `status` (`present` | `out_of_range` | `expired`).
- [x] Dashboard báo cáo danh sách có mặt / ngoài bán kính / vắng mặt theo từng buổi học; hỗ trợ đóng phiên sớm; RLS & unique session-student.

### Tuần 4-5: Bài tập về nhà (Deadline) & Đề Bài Tương Tác 3 Loại Câu (ADR-18)
- [x] Admin/TA tạo bài tập: Chọn lớp, Tiêu đề, Hạn chót (Deadline), Link đề bài PDF/Drive, tải lên file Excel đáp án 9 cột hoặc nạp đề mẫu 10 câu Lớp 12.
- [x] Bộ công cụ tạo & xử lý Đề bài 3 loại câu (ADR-18):
  - [x] Hỗ trợ đầy đủ 3 loại câu: Trắc nghiệm 1 đáp án (`trac_nghiem`), Đúng/Sai 4 ý (`dung_sai`), Trả lời ngắn (`tra_loi_ngan`). Không giới hạn số câu.
  - [x] Tạo file Excel mẫu chuẩn 9 cột (`mau-bai-tap-ve-nha-thay-tai.xlsx`) gồm: Đề mẫu chuẩn Bộ GD&ĐT, Form nhập trống và Hướng dẫn chi tiết. Tải trực tiếp tại `/api/assignments/template`.
  - [x] Tính năng Import File Excel: Parser thông minh nhận diện cấu trúc 9 cột, phân loại câu hỏi, trích xuất 4 ý a/b/c/d, bắt lỗi chi tiết từng dòng/cột.
  - [x] API Route `POST /api/assignments/parse-excel` hỗ trợ upload và preview đề tức thì trước khi lưu.
- [x] Lưu cấu trúc đề chuẩn vào cột `answer_key (jsonb)` trong bảng `assignments`.
- [x] Bảo mật đề thi (Zero Knowledge Client): Tuyệt đối không trả về `correct_answer` cho học sinh trước khi nộp (`maskedQuestions`).
- [x] Giao diện học sinh (`/portal`) tương tác trực tiếp phong cách Azota/Quizizz:
  - [x] Hiển thị đề bài và lựa chọn/công tắc tương tác trực tiếp dưới từng câu hỏi.
  - [x] Radio cards cho Trắc nghiệm 4 lựa chọn A/B/C/D.
  - [x] Cặp nút toggle `[ĐÚNG]` và `[SAI]` độc lập cho từng ý (a, b, c, d) của câu Đúng/Sai.
  - [x] Ô nhập văn bản/số cho câu Trả lời ngắn.
  - [x] Thanh tiến độ làm bài thời gian thực, dải số nhảy câu nhanh `[1] [2] ...`, bộ lọc trạng thái (Tất cả / Chưa làm / Đã làm / Đúng / Sai).
  - [x] Cảnh báo màu đỏ nổi bật "CẢNH BÁO NỘP TRỄ" nếu làm bài sau deadline.
  - [x] Tính năng "Luyện tập lại ↺" cho phép ôn luyện nhiều lần.
- [x] Server-side grading (`POST /api/assignments/[id]/submit`):
  - [x] **Barem Đúng/Sai chuẩn Bộ GD&ĐT**: 1 ý = 0.1đ | 2 ý = 0.25đ | 3 ý = 0.50đ | 4 ý = 1.00đ.
  - [x] Chuẩn hóa văn bản trả lời ngắn (trim, lowercase, chấp nhận nhiều đáp án qua `|`, `/`, `,`).
  - [x] **Quy tắc khóa điểm lần 1**: Điểm chính thức vào sổ điểm (`official_score` / `submissions.score`) luôn là điểm lần đầu tiên (Attempt 1). Toàn bộ lần nộp sau được lưu vào `answers.history` phục vụ luyện tập.
  - [x] Đánh dấu cờ `is_late` và nhãn `NỘP TRỄ` màu đỏ nếu nộp sau deadline.
- [x] Sổ điểm & Thống kê giáo viên (`/admin`):
  - [x] Danh sách học sinh nộp bài kèm điểm chính thức (Lần 1), số lần làm bài, nhãn Nộp muộn / Đúng hạn.
  - [x] Panel soi bài làm chi tiết từng câu kèm bộ chuyển đổi `Lần 1 (Chính thức)`, `Lần 2 (Luyện tập)`, ...
- [x] Kiểm thử tự động đạt 100% PASS: `scripts/verify_homework.ts` (Logic chấm & Barem Bộ) và `scripts/verify_db_e2e.ts` (E2E Supabase).
- [x] **Đóng gói ổn định (2026-10-02):** AnswerBank + PDF Gemini; LaTeX hygiene; Excel soft-import; UI AI-first; PdfCropModal cuộn trang; soft `box_2d` crop nới margin; `npm run test:latex`.
- [x] **Chốt chính thức phân hệ BTVN (2026-10-02 cuối phiên):** Không mở scope mới trừ bug thực chiến; ADR-18 giai đoạn 2 = đã xong (ADR-20→25).
- [ ] Cấu hình cron job tự động dọn dẹp file đề bài/bài nộp quá hạn 7 ngày sau deadline (ADR-06).

### Bổ sung: Form đăng ký tư vấn (Landing → Admin/TA)
- [x] Migration SQL `consultation_leads` + RLS staff.
- [x] API `POST` public + `GET`/`PATCH` admin/ta.
- [x] Landing `ContactSection` gửi thật; tab **Đăng ký** trên `/admin`.
- [ ] **Người dùng chạy** `supabase/migrations/20261002_consultation_leads.sql` trên Supabase SQL Editor (bắt buộc để form sống).

### Tuần 6: Kiểm tra trực tiếp trên lớp (Thi online)
- [x] Admin tạo đề thi với `duration_minutes` và `opens_at` (tab **Kiểm tra**; clone BTVN hoặc import PDF/Word/Excel).
- [x] Học sinh bấm "Bắt đầu làm bài": Server tạo `exam_attempts`, chốt `started_at` và `deadline_at` theo giờ server.
- [x] Client đếm ngược theo `deadline_at` từ server.
- [x] Cơ chế Autosave debounce 1.5s → `answers (jsonb)`.
- [x] Tự động thu bài khi hết giờ (+ grace 30s server — ADR-04).
- [x] Chấm điểm server-side (barem Bộ GD&ĐT / reuse `gradeHomeworkSubmission`).
- [x] Khóa bài thi sau khi nộp (`submitted_at`; unique exam+student; không làm lại).

### Tuần 7: Kho Video bài giảng dùng chung (ADR-34) — 🟢 ĐÓNG 2026-10-16 · UX 2026-11-09
- [x] Migration bỏ `class_id`; thêm `youtube_id`, `grade`, `topic`, `is_published`, `is_featured`, `video_views`.
- [x] Helpers + Excel mẫu + parse TSV/Sheet; API CRUD + import + template + view.
- [x] Admin tab **Bài giảng** (`VideosTab`): CRUD, import Sheet/ôn tập, dedupe `youtube_id`, xem thử player.
- [x] Portal `VideoLibrary`: khối + accordion chương; «XEM RECORD BÀI GIẢNG»; player tài liệu trái + comment; deep-link `?video=`.
- [x] `video_comments` + API comments; migration `20261109_video_comments.sql` (**đã chạy**).
- [x] `verify_videos.ts` + ADR-34 / PROCESS DoD.
- [x] **Người dùng chạy** `20261016` + `20261108` + `20261109` (comments OK 2026-11-09).

### Tuần 8: Dashboard Phân tích học lực & Leo Rank (ADR-32) — PLAN ĐÃ CHỐT 2026-10-08
- [ ] Helper `analytics-helpers.ts`: composite, nhãn mạnh/yếu, trend 4 tuần, rank cohort.
- [ ] API `GET /api/analytics/overview` · `/cohort?grade=&level=` · `/students?class_id=` (admin/ta).
- [ ] Tab Admin **«Phân tích»** (`AnalyticsDashboard`): KPI, BXH leo rank, card cần chú ý, drill-down HS.
- [ ] Cohort: cùng Khối × Mức (vd. 12–khó: 12T1 thi đua 12T2).
- [ ] Composite: 20% chuyên cần + 40% BTVN lần 1 + 40% thi (normalize nếu thiếu mảng).
- [ ] `scripts/verify_analytics.ts` + gộp `test:audit`.
- **Hoãn sau dashboard (Pilot / 8b):** Zalo/SMS phụ huynh · PDF sổ điểm · pilot lớp thật · audit RLS rộng · cron ADR-06.

### Ops: Bàn điều khiển ca + Import danh sách HS (ADR-35) — 🟢 Phase 1–2 ĐÓNG 2026-10-17
- [x] `users.student_code` + migration `20261016_class_command_board.sql`.
- [x] `ClassCommandBoard`: cột ca, tìm mã HS, ops điểm danh/BTVN/thi/CSV, drawer + snapshot API.
- [x] Import danh sách HS: mẫu Excel `Mã HS|Họ tên` / nhiều lớp; nút **Import danh sách HS** trên tab Lớp.
- [x] Điểm danh trên danh sách lớp: mở phiên → tick ✓ từng HS trên Bảng ca (không import Sheet checkbox).
- [x] Badge «đang mở» tab Điểm danh → emerald contrast.
- [x] `verify_roster_import.ts` trong `test:audit`.
- [ ] Phase 3 (tuỳ chọn): kéo-thả HS giữa cột.
- [ ] **Merge/PR** `cursor/class-command-board` → `main` + deploy; user chạy migration nếu chưa.

---

## 3. NHẬT KÝ PHIÊN LÀM VIỆC (SESSION LOGS)

### Phiên 0: Khởi tạo Bộ tài liệu Quản lý Dự án (.agent/)
- **Thời gian:** 2026-09-27
- **Mục tiêu phiên:** Thiết lập đầy đủ 5 file tài liệu quản trị ngữ cảnh cho agent để chuẩn bị bước vào giai đoạn lập trình.
- **Việc đã hoàn thành:**
  - Tạo `.agent/PROCESS.md`: Định hình quy trình 8 tuần, nguyên tắc Gatekeeper không nhảy cóc và checklist DoD cho từng tính năng.
  - Tạo `.agent/MEMORY.md`: Ghi nhận 7 quyết định kiến trúc then chốt (ADR 01 - 07) và lý do lựa chọn (bỏ Python, GPS 200m/30p, không lưu tọa độ thô, giờ thi server-side, phân lớp khối x trình độ, cron dọn file 7 ngày, nhúng video YouTube/Drive).
  - Tạo `.agent/RULES.md`: Thiết lập quy chuẩn đặt tên, nguyên tắc không nuốt lỗi, bắt buộc bật RLS bảo vệ học sinh dưới 18 tuổi, và quy tắc kiểm thử vùng nhạy cảm.
  - Tạo `.agent/DESIGN.md`: Chi tiết schema 10 bảng DB, sơ đồ quan hệ Mermaid ERD, 3 sơ đồ sequence luồng dữ liệu chính và bản đồ điều hướng giao diện.
  - Tạo `.agent/PROGRESS.md`: Bản đồ theo dõi tiến độ chi tiết và nhật ký công việc.
- **Việc tiếp theo:** Bắt tay vào **Tuần 1**: Khởi tạo project Next.js và chuẩn bị script migration SQL schema cho Supabase.
- **Tồn đọng / Rủi ro:** Cần người dùng tạo dự án Supabase mới để lấy connection URL & API keys.

### Phiên 1: Xây dựng Landing Page tĩnh (Chạy local để duyệt UI)
- **Thời gian:** 2026-09-27
- **Mục tiêu phiên:** Dựng riêng toàn bộ giao diện tĩnh của Landing Page theo đúng chuẩn Editorial Bento Grid trong `.agent/DESIGN.md` để người dùng chụp màn hình gửi thầy duyệt.
- **Việc đã hoàn thành:**
  - Cài đặt & cấu hình Next.js 14 App Router, TypeScript, Tailwind CSS, Lucide icons.
  - Tách bạch toàn bộ dữ liệu mẫu vào `src/data/mockData.ts` (chuẩn theo schema `classes` và thông tin lớp học).
  - Tích hợp thông tin thực tế từ Fanpage Lớp Toán Thầy Tài (Hotline 096 122 36 80, Slogan "Rèn Đức - Luyện Tài", hình ảnh Thầy Tài độ nét cao 1024x1024).
  - Thay toàn bộ card nền đen than bằng card nền cam `#FA6705` đồng bộ thương hiệu.
  - Xử lý triệt để lỗi rớt dòng cho các thẻ pill (`whitespace-nowrap` & `shrink-0`).
  - Kiểm thử `npm run build` thành công 100% không có lỗi type hay cú pháp.
- **Trạng thái hiện tại:** 🟢 **ĐÃ CHỐT VÀ PHÊ DUYỆT UI LANDING PAGE**. Style design này chính thức trở thành chuẩn mực thiết kế (ADR-09) cho toàn bộ các phân hệ tiếp theo.
- **Kế hoạch Phiên 2 (Tiếp tục Tuần 1):** 
  1. Tạo dự án Supabase mới.
  2. Xuất file migration `supabase/schema.sql` (10 bảng, khóa ngoại, RLS).
  3. Cài đặt `@supabase/supabase-js`, `@supabase/ssr` và biến môi trường.
  4. Triển khai Supabase Auth 3 role (`admin`, `ta`, `student`) và bảo vệ các route.

### Phiên 2: Kết nối Supabase Database, Auth 3-Role & Giao diện Dashboard/Portal
- **Thời gian:** 2026-09-28
- **Mục tiêu phiên:** Tạo kết nối Supabase, sinh mã migration 10 bảng, kích hoạt RLS, khởi tạo 3 tài khoản mẫu (`admin`, `ta`, `student`), đấu nối trang `/login` thật và dựng skeleton `/admin` & `/portal`.
- **Việc đã hoàn thành:**
  - Nhận project URL và API keys (`anon` & `service_role`) từ người dùng, lưu an toàn vào `.env.local`.
  - Cài đặt `@supabase/supabase-js` và `@supabase/ssr`.
  - Viết bộ client Supabase chuẩn hóa cho Next.js 14 App Router:
    - `src/lib/supabase/client.ts` (Browser Client).
    - `src/lib/supabase/server.ts` (Server Client với cookie session).
    - `src/lib/supabase/admin.ts` (Admin Client với service_role key).
    - `src/lib/supabase/middleware.ts` & `src/middleware.ts` (Tự động refresh token session).
  - Soạn thảo master SQL script `supabase/schema.sql` (10 bảng, trigger `handle_new_user`, RLS policies, phân quyền `GRANT` cho PostgREST API, seed 7 lớp học Toán 10/11/12).
  - Viết và chạy thành công script `scripts/seed-users.mjs` tạo sẵn 3 tài khoản phân quyền:
    - Admin: Username `admin` (Mật khẩu: `ThayTai@2026#admin`)
    - Trợ giảng: Username `duc.nguyenminh` (Mật khẩu: `ThayTai@2026#ta`)
    - Học sinh: Username `huy.nguyendinh` (Mật khẩu: `ThayTai@2026#student`)
  - Chuyển đổi `/login` thành giao diện Auth thật kết nối Supabase, loại bỏ tính năng đăng ký tự do, bổ sung nút "Tự Điền" tài khoản test theo từng role.
  - Xây dựng giao diện Admin Dashboard (`/admin`) có modal cấp tài khoản mới và Cổng Học sinh (`/portal`) theo chuẩn phong cách Editorial Bento Grid (`#FA6705`, `#F4F1EA`, viền 1px, Bricolage Grotesque).
  - Triển khai Closed Provisioning Auth (ADR-10) với 2 API route bảo vệ chặt chẽ: `POST /api/admin/users/create` và `GET /api/admin/users/list`.
  - Người dùng chạy thành công `supabase/schema.sql` trên Supabase: Tạo đủ 10 bảng, RLS, 7 lớp học mẫu, trigger `handle_new_user` và sync 3 tài khoản.
  - Đã kiểm tra kết nối live & test đăng nhập cả 3 role đều trả về OK.
  - Ghi nhận ADR-11: Dữ liệu lớp học hiện tại là placeholder data, sẽ cập nhật dữ liệu thật khi Thầy Tài gửi.
  - Kiểm thử `npm run build` thành công 100% không có cảnh báo hay lỗi kiểu dữ liệu.
- **Trạng thái hiện tại:** 🟢 **TUẦN 1 HOÀN THÀNH 100% THEO ĐÚNG DEFINITION OF DONE**.
- **Kế hoạch Phiên 3 (Bước sang Tuần 2: Quản lý Lớp học & Xếp Học sinh):**
  1. Khi Thầy Tài cung cấp thông tin thực tế: Cập nhật tên lớp, ca học, phòng học, gán Trợ giảng phụ trách.
  2. Xây dựng giao diện Quản lý Lớp học (CRUD `classes`) cho Admin/TA trên `/admin/classes`.
  3. Xây dựng tính năng Xếp học sinh vào lớp (CRUD `class_enrollments`, tối đa 50 em/lớp).
  4. Màn hình học sinh: Hiển thị đúng danh sách lớp đã ghi danh, tự động gợi ý lớp đang học theo giờ hiện tại (Smart Suggestion).

### Phiên 3: Quản Lý Lớp Học, Xếp Học Sinh & Thuật Toán Smart Suggestion (Tuần 2)
- **Thời gian:** 2026-09-28
- **Mục tiêu phiên:** Xây dựng trọn vẹn phân hệ Quản lý Lớp học (`classes`), Xếp học sinh vào lớp (`class_enrollments`), Cổng Học sinh (`/portal`) với thuật toán Smart Suggestion thời gian thực, áp dụng ADR-13 (sĩ số ước lượng 50 học sinh, không khóa cứng).
- **Việc đã hoàn thành:**
  - Viết module `src/lib/schedule-helpers.ts`: Chuyển đổi và đánh giá thời khóa biểu tiếng Việt, tính toán trạng thái lớp học theo thời gian thực (`in_session`, `upcoming_today`, `upcoming_week`).
  - Xây dựng 5 Server API Routes bảo vệ bằng RBAC:
    - `GET, POST /api/classes`: Lấy danh sách lớp kèm sĩ số `enrollment_count`, tạo lớp mới.
    - `GET, PATCH, DELETE /api/classes/[id]`: Chi tiết, cập nhật và xóa lớp học.
    - `GET, POST /api/classes/[id]/enrollments`: Lấy danh sách học sinh trong lớp và học sinh khả dụng, ghi danh học sinh (không khóa cứng ở 50).
    - `DELETE /api/classes/[id]/enrollments/[studentId]`: Gỡ học sinh khỏi lớp.
    - `GET /api/portal/my-classes`: Trả về danh sách lớp của học sinh đang đăng nhập kèm Smart Suggestion.
  - Nâng cấp giao diện `/admin`:
    - Tích hợp Tab switcher liền mạch: `[ QUẢN LÝ LỚP & SĨ SỐ ]` và `[ CẤP TÀI KHOẢN NỘI BỘ ]`.
    - Bento Grid danh sách các lớp học với bộ lọc theo Khối (10, 11, 12), thanh tiến độ sĩ số `StripedGauge`, nút xếp học sinh, sửa và xóa.
    - Modal Tạo/Sửa lớp học đầy đủ thông tin: Tên lớp, Khối, Trình độ, Lịch học, Phòng học/GPS, Trợ giảng.
    - Modal Xếp học sinh 2 cột: Cột đã theo học và Cột thêm mới với ô tìm kiếm live và checkbox chọn nhiều.
  - Nâng cấp giao diện Cổng Học Sinh (`/portal`):
    - Đấu nối dữ liệu thật từ Supabase qua `/api/portal/my-classes`.
    - Hero Card Smart Suggestion: Nhận diện thời gian thực làm nổi bật lớp đang diễn ra (`• ĐANG TRONG GIỜ HỌC` nền Acid Lime `#D4FF00`) hoặc ca học sắp tới trong ngày/trong tuần.
    - Bento Grid "Các Lớp Học Của Tôi" hiển thị đúng các lớp học sinh được ghi danh (cô lập RLS).
  - Dọn sạch toàn bộ database theo yêu cầu người dùng: Xóa toàn bộ lớp học và bản ghi ghi danh cũ (hiện tại có 0 lớp trong DB để người dùng tự do test từ đầu).
  - Khởi tạo đúng 03 tài khoản theo chuẩn mới:
    - Admin: `tai.nguyenduc` (Password: `ThayTai@2026#admin`)
    - Trợ giảng: `hoa.lekim` (Password: `ThayTai@2026#ta`)
    - Học sinh: `huy.nguyendinh` (Password: `ThayTai@2026#student`)
  - Cập nhật giao diện Đăng Nhập (`/login`): Cập nhật nút "Tự Điền" và placeholder cho 3 tài khoản test mới.
  - Áp dụng ADR-14: Loại bỏ toàn bộ trường nhập và hiển thị tọa độ GPS tĩnh ở cấp lớp (`location_lat`, `location_lng`) trên UI và API payload. Chuẩn bị cho cơ chế lấy tọa độ động từ thiết bị Thầy/TA khi bấm "Mở điểm danh".
  - Kết nối dữ liệu sống giữa Landing Page (`src/components/landing/ClassList.tsx`) và Admin Dashboard qua API `GET /api/classes`. Loại bỏ hoàn toàn `mockClasses` tĩnh. Hiển thị Empty State trang nhã khi chưa có lớp nào được mở.
  - Áp dụng ADR-15: Phân định rạch ròi quyền hạn giữa Admin và Trợ Giảng (TA):
    - **Admin:** Toàn quyền Tạo, Sửa, Xóa lớp; Xếp/gỡ học sinh; Cấp tài khoản TA và Học sinh.
    - **Trợ giảng:** Chỉ có quyền Xếp/gỡ học sinh vào lớp có sẵn. Ẩn hoàn toàn nút Tạo/Sửa/Xóa lớp trên UI; các API routes liên quan đều chặn cứng (403 Forbidden) nếu caller không phải Admin.
  - Tự động xếp lớp khi cấp tài khoản mới: Thêm dropdown chọn lớp ngay trong modal "Cấp Tài Khoản Mới" của cả Admin và Trợ giảng; tự động ghi danh vào `class_enrollments`, hiển thị tên lớp trong thẻ thông tin thành công và nội dung sao chép gửi Zalo.
  - Thêm role guard chuyển hướng học sinh về `/portal` nếu cố tình truy cập trang `/admin`.
  - Ghi nhận đầy đủ các quyết định kiến trúc ADR-13, ADR-14, ADR-15 vào `MEMORY.md`.
  - Kiểm thử toàn diện: `npx tsc --noEmit` đạt 0 lỗi; `npm run build` hoàn thành 100% production build thành công.
- **Trạng thái hiện tại:** 🟢 **TUẦN 2 HOÀN THÀNH 100% THEO ĐÚNG DEFINITION OF DONE**. Toàn bộ hệ thống sẵn sàng sạch sẽ cho người dùng tự do kiểm thử.

### Phiên 4: Phân Hệ Giao Bài Tập & Nộp Bài Trắc Nghiệm Online (BTVN Form - Đảo Thứ Tự Ưu Tiên)
- **Thời gian:** 2026-09-29
- **Mục tiêu phiên:** Đảo thứ tự phát triển theo yêu cầu người dùng: ưu tiên hoàn thiện trọn vẹn phân hệ Giao Bài & Deadline trắc nghiệm (BTVN Form) trước tính năng Điểm danh GPS; tích hợp bộ đề mẫu 78 câu thực tế Lớp 12 - Tính đơn điệu.
- **Việc đã hoàn thành:**
  - Tạo dữ liệu mẫu `src/data/sample-homework-12.ts` chứa đầy đủ 78 câu trắc nghiệm với đáp án đối chiếu chuẩn (`1A 2D 3B... 78A`).
  - Viết module tiện ích `src/lib/assignment-helpers.ts`:
    - `parseQuickAnswerString`: Parser regex thông minh hỗ trợ mọi định dạng nhập (`1A 2D`, `1.A 2.B`, `ABCD...`).
    - `gradeSubmission`: Chấm điểm server-side thang 10.0 chuẩn mực, tính toán chi tiết từng câu đúng/sai và điểm kiếm được.
    - `getDeadlineCountdown`: Bộ đếm ngược thời gian thực, tự động gắn cờ khẩn cấp khi còn dưới 6 tiếng hoặc đánh dấu đã hết hạn.
  - Xây dựng 4 Server API Routes bảo vệ bằng RBAC:
    - `GET, POST /api/assignments`: Lấy danh sách bài tập (ẩn hoàn toàn `answer_key` với học sinh; hiển thị tỷ lệ nộp bài với Admin/TA), tạo bài tập mới.
    - `GET, PATCH, DELETE /api/assignments/[id]`: Xem chi tiết bài tập, cập nhật đề/đáp án/deadline, xóa bài tập. Trả về `submission.details` cho học sinh đã nộp để xem lại.
    - `POST /api/assignments/[id]/submit`: Học sinh nộp bài, server chấm điểm tức thì, so khớp deadline để gắn cờ `is_late`, upsert vào bảng `submissions`.
    - `GET /api/assignments/[id]/submissions`: Sổ điểm giáo viên: tỷ lệ hoàn thành, điểm trung bình, điểm cao nhất, danh sách học sinh và đáp án chi tiết từng em.
  - Nâng cấp giao diện Admin Dashboard (`/admin`):
    - Thêm Tab thứ 3: `[ Giao Bài & Deadline (BTVN) ]` với bộ đếm bài tập.
    - Bento Grid danh sách bài tập kèm pill đếm ngược, số lượng câu hỏi và thước đo `StripedGauge` tỷ lệ nộp bài.
    - Tạo file mẫu Excel chuẩn `mau-dap-an-trac-nghiem.xlsx` (kèm 78 câu thực tế Thầy Tài, form nhập trống 50 câu, hướng dẫn chi tiết).
    - Gắn nút **`[ Tải File Excel Mẫu (.xlsx) ]`** trên Header Tab 3 và liên kết tải nhanh bên trong Modal tạo bài tập (`GET /api/assignments/template`).
    - Xây dựng vùng kéo thả & chọn tệp **Nhập Đáp Án Từ File Excel**: Tự động parse và validate từng dòng với thư viện `xlsx`, bắt lỗi rõ ràng nếu sai định dạng, tự động đồng bộ lên lưới bubble A/B/C/D.
    - Xây dựng API Route `POST /api/assignments/parse-excel` hỗ trợ xử lý file phía server.
    - Modal Tạo bài tập: Chọn lớp, Tiêu đề, Hạn chót, Link đề PDF/Drive, nút "⚡ Nạp đề mẫu: Bài 1 - Tính đơn điệu (78 câu)", ô nhập nhanh chuỗi đáp án, và lưới bubble A/B/C/D bấm chọn trực tiếp.
    - Modal Sổ điểm & Soi bài làm: Xem metrics lớp học, danh sách nộp bài và modal soi chi tiết bài làm từng học sinh.
  - Nâng cấp giao diện Cổng Học Sinh (`/portal`):
    - Thẻ thống kê nhanh "BÀI TẬP VỀ NHÀ" tự động hiển thị số lượng bài đã nộp / cần làm theo thời gian thực.
    - Section "Bài Tập Về Nhà & Deadline" với bộ lọc trạng thái (Tất cả, Cần làm, Đã nộp), nhãn thời hạn khẩn cấp.
    - Phiếu Làm Bài Trắc Nghiệm Online (Modal Bubble Sheet):
      - Thiết kế Bento responsive, tối ưu tuyệt đối cho cảm ứng điện thoại lẫn máy tính.
      - Hỗ trợ câu hỏi linh hoạt từ bài ngắn đến 78 câu (có thanh tiến độ, bộ lọc câu chưa làm / đã làm, nút xóa chọn).
      - Hộp thoại xác nhận trước khi nộp để cảnh báo số câu chưa khoanh.
      - Chế độ xem lại bài làm (Review mode): Điểm số chính thức thang 10, huy hiệu nộp đúng hạn/nộp muộn, danh sách câu hỏi phân loại Đúng (xanh kèm điểm cộng) và Sai (đỏ kèm đáp án đúng đối chiếu).
  - Ghi nhận quyết định kiến trúc **ADR-16** và **ADR-17** vào `MEMORY.md`.
  - Kiểm thử toàn diện: `npx tsc --noEmit` đạt 0 lỗi; `npm run build` hoàn thành 100% production build thành công (9/9 routes).
- **Trạng thái hiện tại:** 🟢 **PHÂN HỆ GIAO BÀI & DEADLINE HOÀN THÀNH 100% THEO ĐÚNG DEFINITION OF DONE**.
- **Kế hoạch tiếp theo:**
  - Phiên 5: Tái thiết toàn diện BTVN 3 loại câu theo format mới (ADR-18).
  - Phiên 6: Tích hợp công thức Toán KaTeX / LaTeX (ADR-19).
  - Phiên 7: Tính năng Import trực tiếp Word (.docx) & PDF (.pdf) (ADR-20).

### Phiên 5: Tái Thiết Toàn Diện Phân Hệ BTVN — Đề Bài Tương Tác 3 Loại Câu (ADR-18)
- **Thời gian:** 2026-09-29
- **Mục tiêu phiên:** Đập đi xây lại đúng hướng: thay thế phiếu khoanh bong bóng rỗng bằng đề tương tác trực tiếp (Azota/Quizizz), áp dụng barem chấm Đúng/Sai chuẩn Bộ GD&ĐT (0.1, 0.25, 0.5, 1.0), lưu lịch sử nhiều lần nộp và khóa vĩnh viễn điểm lần 1 vào sổ điểm chính thức.
- **Việc đã hoàn thành:**
  - Viết lại `src/lib/assignment-helpers.ts` với 3 loại câu: `trac_nghiem`, `dung_sai`, `tra_loi_ngan`.
  - Cập nhật thuật toán tính điểm Đúng/Sai chuẩn Bộ GD&ĐT `calculateMoETTrueFalseScore`.
  - Nâng cấp API nộp bài: khóa điểm lần 1, lưu `answers.history` cho các lần luyện tập lại.
  - Tạo file mẫu Excel 9 cột `mau-bai-tap-ve-nha-thay-tai.xlsx` gồm 3 sheet.
  - Viết bộ test tự động E2E `scripts/verify_homework.ts` và `scripts/verify_db_e2e.ts` đạt 100% PASS.

### Phiên 6: Chuẩn Hóa Hiển Thị Công Thức Toán Học KaTeX / LaTeX (ADR-19)
- **Thời gian:** 2026-09-30
- **Mục tiêu phiên:** Tích hợp KaTeX hiển thị công thức toán học sắc nét, chuyên nghiệp cho toàn bộ đề bài, lựa chọn A/B/C/D, ý con a/b/c/d, câu trả lời ngắn và sổ điểm.
- **Việc đã hoàn thành:**
  - Cài đặt `katex`, `@types/katex`, nhúng CSS vào `RootLayout`.
  - Tạo component `src/components/ui/MathText.tsx` hỗ trợ inline math, block math, raw LaTeX an toàn.
  - Tích hợp `MathText` vào `/portal` và `/admin`.
  - Cập nhật 10 câu hỏi mẫu lớp 12 chuẩn LaTeX vào `src/data/sample-homework-12.ts`.

### Phiên 7: Tính Năng Import Trực Tiếp File Word (.docx) & PDF (.pdf) (ADR-20)
- **Thời gian:** 2026-09-30
- **Mục tiêu phiên:** Thực hiện Lựa chọn A từ người dùng: hoàn thiện tính năng import trực tiếp đề thi từ file Word (`.docx`) và PDF (`.pdf`) không cần qua file Excel trung gian.
- **Việc đã hoàn thành:**
  - Cài đặt `mammoth` và `pdf-parse` (kèm types) để trích xuất văn bản thuần và cấu trúc từ buffer.
  - Xây dựng module phân tích đề thi thông minh `src/lib/docx-parser.ts`:
    + Trích xuất tiêu đề đề bài (`suggested_title`) tự động điền vào form.
    + Tự động bỏ qua phần tóm tắt lý thuyết đầu file để tập trung vào câu hỏi.
    + Nhận diện chính xác 3 dạng câu: Trắc nghiệm 4 lựa chọn (A/B/C/D), Đúng/Sai (a/b/c/d), và Trả lời ngắn.
    + Bóc tách bảng đáp án ở cuối đề thi (`BẢNG ĐÁP ÁN: 1.A 2.B...`) và đáp án trong `Lời giải: Chọn [A-D]`, `[Đúng]`, `[Sai]`.
    + Chuẩn hóa ký hiệu toán học phổ biến sang KaTeX LaTeX.
    + Kiến trúc Dual-Engine: Smart Rule-Based Engine offline kết hợp tùy chọn Gemini AI khi có `GEMINI_API_KEY`.
  - Tạo Server API Route `POST /api/assignments/parse-document`: Nhận file upload multipart, kiểm tra quyền admin/ta, trả về cấu trúc câu hỏi 3 loại.
  - Nâng cấp giao diện Modal Giao Bài (`src/app/admin/page.tsx`):
    + Bộ chọn nguồn đề: Tab "Nạp file Word (.docx) / PDF", Tab "Nạp file Excel (.xlsx)" và Nút "Đề mẫu 12".
    + Vùng kéo thả file Word/PDF với spinner trạng thái và thông báo kết quả chi tiết.
    + Giao diện Xem Trước & Hiệu Chỉnh (Human-in-the-Loop): Cho phép Thầy/TA click vào phương án A/B/C/D để đổi đáp án đúng 1-click, click Đúng/Sai để đổi giá trị ý con, sửa đáp án trả lời ngắn, đổi điểm số hoặc xóa câu hỏi.
  - Kiểm thử toàn diện: `scripts/verify_import_feature.ts` vượt qua 100% trên tệp Word thực tế của Thầy Tài (61 câu) và format đề hỗn hợp 2025.
  - `npx tsc --noEmit` đạt 0 lỗi; `npm run build` hoàn thành 100% production build thành công (10/10 routes).
### Phiên 9: Chốt Giải Pháp Human-in-the-Loop Cắt Hình PDF & Đóng Tính Năng Giao BTVN (ADR-22)
- **Thời gian:** 2026-10-01
- **Mục tiêu phiên:** 
  - Thực thi quyết định dứt khoát của Thầy: Dừng 100% nghiên cứu AI tự động crop vector (TikZ) vốn không ổn định.
  - Hoàn thiện giải pháp **Human-in-the-Loop cố định, lâu dài** cho hình vẽ / đồ thị vector trong đề thi PDF.
  - Tích hợp công cụ Kéo-Cắt trực quan (`PdfCropModal`), Dán nhanh Clipboard (`Ctrl+V` / Snipping Tool), Tải file ảnh trực tiếp và xem phóng to Lightbox.
  - Kiểm thử đóng gói và chính thức đóng phân hệ Giao Bài Tập Về Nhà & Deadline.
- **Những phần đã hoàn thành 100%:**
  - **Component Kéo-Cắt Đồ Thị PDF (`src/components/admin/PdfCropModal.tsx`):**
    + Render ảnh các trang đề thi PDF với độ phân giải cao.
    + Cho phép chuyển trang linh hoạt (Trang 1 / N, Phím mũi tên, Nút chuyển).
    + Kéo chuột vẽ hình chữ nhật tự do (Drag-to-crop) với thước đo pixel trực quan.
    + Cắt trực tiếp trong trình duyệt qua HTML5 Canvas `<canvas>` tức thì (< 1ms), không tốn chi phí mạng.
    + Hỗ trợ phím tắt dán ảnh `Ctrl+V` từ bộ nhớ tạm ngay trong modal kèm công cụ Zoom phóng to/thu nhỏ (75% - 180%).
    + Tùy chọn tải file ảnh từ máy tính thay thế linh hoạt.
  - **Tích hợp vào Giao Diện Quản Trị Modal Giao Bài (`src/app/admin/page.tsx`):**
    + Nhận diện danh sách trang PDF chụp màn hình (`pdf_page_screenshots`) từ API `POST /api/assignments/parse-document`.
    + Huy hiệu thông báo trạng thái trang PDF sẵn sàng.
    + Tại mỗi câu hỏi trong danh sách xem trước:
      * Nút "✂️ Cắt từ trang đề": Mở modal kéo cắt đúng trang tương ứng cho câu đó.
      * Nút "📋 Dán (Ctrl+V)": Tự động đọc Clipboard hệ thống (chụp từ Snipping Tool `Win+Shift+S`) hoặc nhấn `Ctrl+V` trực tiếp khi chọn câu.
      * Nút "📁 Tải ảnh": Chọn file ảnh từ máy tính.
      * Khi đã có ảnh: Hiển thị thumbnail kèm xem phóng to chi tiết, nút "✂️ Cắt lại", "📋 Dán lại", "🔄 Đổi file", "✕ Xóa".
  - **Cổng Học Sinh (`src/app/portal/page.tsx`):**
    + Hiển thị hình ảnh / đồ thị rõ ràng khi làm bài tập cũng như khi xem báo cáo kết quả chi tiết, hỗ trợ phóng to Lightbox.
  - **Kiểm thử & Biên dịch hệ thống:**
    + Khắc phục cảnh báo TypeScript downlevel iteration trên Map iterator.
    + Chạy `npm run build` thành công 100% (10/10 routes tĩnh & động).
    + Dev server hoạt động trơn tru tại `http://localhost:3000`.
- **Trạng thái phân hệ:** 🟢 **HOÀN TẤT VÀ CHÍNH THỨC ĐÓNG PHÂN HỆ GIAO BÀI TẬP VỀ NHÀ & DEADLINE**. Sẵn sàng chuyển tiếp sang Tuần 3 (Điểm danh GPS).

### Phiên 10: Hardening Import PDF/AI + LaTeX + Crop — Đóng gói lại phân hệ BTVN
- **Thời gian:** 2026-10-02
- **Mục tiêu phiên:** Ổn định hóa pipeline giao bài sau bàn giao: đáp án Gemini, LaTeX vỡ bảng, Excel hết token, UI sạch, crop hình.
- **Việc đã hoàn thành:**
  - **Đáp án:** `AnswerBank` từ HDG/bảng đáp; merge sau Gemini; giữ gửi PDF + text supplement; `needs_review` dịu hơn.
  - **LaTeX:** module `src/lib/latex-hygiene.ts` — bảo vệ `\text`/`\frac`/`\ne` trước JSON.parse; repair + sanitize `array`; `MathText` dùng chung; test `npm run test:latex`.
  - **Excel:** map cột resilient, soft-import khi AI fail / hết token; UI ưu tiên AI → Excel phụ.
  - **Hình:** schema bắt buộc `has_figure`/`box_2d`; soft crop nới ~12%+pad; HITL `PdfCropModal` **cuộn trang** (bỏ nút trước/sau); `PDFParse({ data })`.
  - **Tài liệu agent:** cập nhật ADR-22/24/25 (`MEMORY.md`), nhật ký phiên (`PROGRESS.md`); xóa `parse_server_debug.log`; `.gitignore` thêm `*.log`, `scratch*`.
- **File trọng tâm:**
  - `src/lib/docx-parser.ts`, `src/lib/latex-hygiene.ts`, `src/lib/excel-helpers.ts`
  - `src/components/ui/MathText.tsx`, `src/components/admin/PdfCropModal.tsx`
  - `src/app/admin/page.tsx`, `scripts/test-latex-hygiene.ts`
- **Trạng thái:** 🟢 **Phân hệ BTVN đóng gói ổn định** — không mở thêm scope trừ bug thực chiến.
- **Kế hoạch tiếp theo (Tuần 3):**
  1. Admin/TA: «Mở điểm danh» → Geolocation thầy → `attendance_sessions` (200m / 30 phút).
  2. Portal học sinh: gửi vị trí → Haversine server → chỉ lưu `distance_m` + `status` (ADR-03, ADR-14).
  3. Dashboard có mặt / vắng theo buổi.
- **Tồn đọng nhẹ (không chặn Tuần 3):** cron dọn file 7 ngày (ADR-06); soft crop phụ thuộc chất lượng `box_2d` của model; đề scan không text layer vẫn cần HITL/Excel.

### Phiên 11: Chốt BTVN + Landing polish + Đăng ký tư vấn — Bàn giao Antigravity
- **Thời gian:** 2026-10-02 (tối)
- **Mục tiêu phiên:**
  1. Xác nhận phân hệ Giao Bài Tập Về Nhà đã đủ vận hành → **đóng chính thức**, không mở feature mới.
  2. Hoàn thiện UI Landing (Editorial Bento): không card đen, không ảnh nền trong card, lime = chữ đen, hero 2+3 card, TA ngang hàng.
  3. Form đăng ký tư vấn Landing gửi DB; Admin/TA xem tại tab **Đăng ký**.
  4. Cập nhật `.agent` (MEMORY ADR-26/27, PROGRESS) + prompt bàn giao Antigravity cho **Tuần 3 GPS**.
- **Việc đã hoàn thành:**
  - **BTVN:** Giữ nguyên pipeline ổn định (ADR-18→25). File trọng tâm không đổi kiến trúc: `docx-parser`, `latex-hygiene`, `excel-helpers`, `PdfCropModal`, `MathText`, API `assignments/*`, modal giao bài `/admin`, làm bài `/portal`.
  - **Landing:** `HeroSection`, `TeacherIntro`, `TeachingAssistants`, `ClassList`, `ContactSection`, `Footer`, `Navbar`; copy ngắn VN; motion CSS + reduced-motion.
  - **Leads:** `consultation_leads` migration + `POST/GET/PATCH /api/consultation-leads` + tab Đăng ký `/admin`.
  - **Agent docs:** ADR-26, ADR-27; sửa ghi chú ADR-18 giai đoạn 2; nhật ký phiên 11.
- **Việc người dùng cần làm trước khi sang GPS:**
  1. Chạy SQL `supabase/migrations/20261002_consultation_leads.sql` trên Supabase.
  2. Smoke test: Landing gửi đăng ký → Admin/TA thấy tab Đăng ký; Giao 1 đề PDF/AI hoặc Excel → học sinh nộp → sổ điểm lần 1 khóa.
- **Trạng thái:** 🟢 **BTVN ĐÓNG** · 🟢 **Landing + Leads ĐÓNG (chờ chạy migration)** · 🟡 **Tuần 3 GPS = next**.
### Phiên 12: Hoàn thành Toàn diện Phân hệ Điểm Danh GPS Động (Tuần 3 - ADR-02, ADR-03, ADR-14)
- **Thời gian:** 2026-10-03
- **Mục tiêu phiên:**
  1. Admin/TA `/admin`: Mở phiên điểm danh động lấy Geolocation từ thiết bị Thầy/TA thời gian thực (ADR-14, không lat/lng tĩnh).
  2. Tạo `attendance_sessions`: `session_lat`/`session_lng`, bán kính mặc định 200m, thời hạn 30 phút (ADR-02), tự động đóng phiên cũ cùng lớp.
  3. Cổng học sinh `/portal`: Check-in xác thực vị trí thời gian thực khi có phiên đang mở của lớp mình.
  4. Thuật toán Haversine phía Server (R ≈ 6,371,000m) tính khoảng cách chính xác, ghi nhận `present` (<=200m), `out_of_range` (>200m), `expired`.
  5. Bảo mật tuyệt đối (ADR-03): Chỉ lưu `distance_m` và `status`, TUYỆT ĐỐI không lưu tọa độ GPS (`lat`/`lng`) học sinh.
  6. Dashboard báo cáo chi tiết buổi điểm danh: Tỷ lệ có mặt, ngoài bán kính, vắng mặt, tìm kiếm học sinh, đóng phiên sớm, RLS & `unique(session_id, student_id)`.
  7. Kiểm thử tự động `scripts/verify_attendance_system.ts` đạt 100% PASS, `npm run build` đạt 100% PASS.
- **Những phần đã hoàn thành:**
  - **Module tiện ích & Thuật toán (`src/lib/attendance-helpers.ts`):**
    + Hàm `calculateHaversineDistance(lat1, lon1, lat2, lon2)` (R = 6,371,000m).
    + Hàm `getSessionRemainingTime` đếm ngược thời gian phiên còn lại.
    + Hàm `formatDistance` định dạng khoảng cách hiển thị mét/km.
  - **Backend API Routes (6 endpoints):**
    + `POST /api/attendance/open`: Mở phiên điểm danh động từ GPS thiết bị Thầy/TA, bán kính 200m, thời hạn 30 phút.
    + `POST /api/attendance/check-in`: Nhận GPS học sinh, tính Haversine server-side, ghi nhận kết quả và tuân thủ nghiêm ngặt ADR-03.
    + `GET /api/attendance/active`: Trả về danh sách phiên đang mở dành riêng cho học sinh theo lớp đã ghi danh kèm trạng thái check-in.
    + `GET /api/attendance/sessions`: Trả về danh sách phiên điểm danh kèm thống kê sĩ số có mặt cho Admin/TA.
    + `GET /api/attendance/sessions/[id]`: Báo cáo chi tiết từng học sinh trong lớp (có mặt, ngoài bán kính, vắng mặt).
    + `POST /api/attendance/sessions/[id]/close`: Đóng phiên điểm danh sớm theo yêu cầu của Thầy/TA.
  - **Database Migration (`supabase/migrations/20261003_attendance_system.sql`):**
    + Hoàn thiện indexes và chính sách RLS chặt chẽ cho `attendance_sessions` và `attendance_records`.
  - **Giao diện Quản trị Admin/TA (`src/app/admin/page.tsx`):**
    + Tab điều hướng "Điểm danh GPS" với huy hiệu động hiển thị số ca đang mở.
    + Header card phong cách Editorial Bento, bộ lọc lớp, thanh chỉ số nhanh.
    + Bento grid các phiên điểm danh với bộ đếm ngược thời gian thực, tiến độ sĩ số `StripedGauge`, nút đóng phiên sớm.
    + Modal "Mở điểm danh mới" tích hợp HTML5 Geolocation API của thiết bị Thầy/TA kèm quy chế điểm danh rõ ràng.
    + Modal "Báo cáo chi tiết buổi học" với 4 thẻ chỉ số, bộ lọc trạng thái, tìm kiếm học sinh và cam kết bảo mật ADR-03.
  - **Giao diện Cổng Học sinh (`src/app/portal/page.tsx`):**
    + Thẻ Quick Stats cập nhật trạng thái điểm danh theo thời gian thực.
    + Banner / Bento card phiên điểm danh đang mở nổi bật, đếm ngược thời gian, nút bấm 1-click xin quyền GPS và điểm danh ngay.
    + Cập nhật Feature 2 trong Roadmap 8 tuần sang trạng thái "ĐANG HOẠT ĐỘNG" (Khả dụng ✓).
  - **Kiểm thử & Biên dịch:**
    + Viết và chạy thành công script kiểm thử `scripts/verify_attendance_system.ts` đạt 100% PASS (Haversine, 200m boundary, 30m duration, ADR-03 privacy schema).
    + Sửa lỗi downlevel iteration trên Map trong `PdfCropModal.tsx`.
    + Chạy `npm run build` thành công 100% (10/10 routes tĩnh & dynamic).
- **Trạng thái:** 🟢 **TUẦN 3 (ĐIỂM DANH GPS) HOÀN THÀNH 100% THEO ĐÚNG DoD & ADR.**
- **Kế hoạch tiếp theo:**
  - Sẵn sàng bước sang **Tuần 6: Phòng Kiểm Tra Trực Tiếp Trên Lớp (Exams)** với giờ thi server-side và autosave jsonb.

### Phiên 13: Điểm Danh Đa Kênh Tăng Cường, Nhận Diện Thương Hiệu $\sum$-T & Chuẩn Bị Triển Khai
- **Thời gian:** 2026-10-04 - 2026-10-07
- **Mục tiêu phiên:**
  1. Thẩm mỹ & Trải nghiệm Landing/Login: Redesign Landing chống generic AI, chuẩn hóa màu sắc; gỡ bỏ nút tự điền mật khẩu trên `/login` và xuất file bàn giao tài khoản test độc lập (`TAI_KHOAN_TEST.md`).
  2. Điểm danh đa kênh thực chiến (ADR-29): Duyệt tay trực tiếp (Manual Check-in Override), Trình chiếu QR xoay động 20s lớp học (Classroom Dynamic QR Projector), và Mã PIN Khẩn cấp 4 số (Emergency 4-Digit PIN).
  3. Khắc phục lỗi dữ liệu báo cáo buổi học: Đồng bộ cột `created_at` (thay vì `enrolled_at`) trên bảng `class_enrollments`.
  4. Bộ nhận diện thương hiệu độc bản (ADR-30): Thiết kế logo vector Monogram $\sum$ - T với toạ độ neon vàng `#CEFF1A` trên nền cam `#FA6705`, tạo component `BrandLogo.tsx`, gắn favicon vector `src/app/icon.svg` & `public/logo.svg`, gắn đồng bộ trên Navbar, Footer, Login, Admin, Portal.
  5. Kiểm thử toàn diện & Đóng gói: `npm run test:audit` đạt 100% PASS (5/5 nhóm test), `npm run build` hoàn thành 10/10 routes. Commit `988653b` đẩy lên nhánh chính `main`.
- **Trạng thái:** 🟢 **Hoàn tất 100% các phân hệ nền tảng, quản lý lớp, điểm danh đa kênh và bài tập về nhà.**
- **Kế hoạch tiếp theo:**
  - Bắt tay vào **Tuần 6: Phòng Kiểm Tra Trực Tiếp Trên Lớp (Exams / Thi Online)**.

### Phiên 14: Tuần 6 — Kiểm tra trên lớp (Server Timer + Autosave + Auto-submit)
- **Thời gian:** 2026-10-07
- **Mục tiêu:** Triển khai phân hệ Exams theo ADR-04 / DESIGN sequence C.
- **Việc đã hoàn thành:**
  - API: `GET/POST /api/exams`, `GET/DELETE /api/exams/[id]`, `POST .../start`, `PATCH .../autosave`, `POST .../submit`.
  - Helper: `exam-helpers.ts` (countdown, grace 30s); `maskQuestionsForStudent` + `normalizeHomeworkQuestions` trong `assignment-helpers.ts`.
  - Admin: tab **Kiểm tra** (`ExamsTab`) — tạo đề (clone BTVN hoặc import PDF/Word/Excel), xem kết quả, xóa.
  - Portal: `ExamPanel` — bắt đầu/tiếp tục, đồng hồ server, autosave 1.5s, hết giờ tự nộp, khóa 1 lần.
  - Kiểm thử: `scripts/verify_exams.ts` + gộp vào `test:audit`; `npm run build` 10/10 routes + 5 exam endpoints.
- **Trạng thái:** 🟢 **Tuần 6 ĐÓNG**.
- **Kế hoạch tiếp theo:** Tuần 7 — Kho Video bài giảng (YouTube unlisted / Drive, RLS theo lớp).

### Phiên 15: Studio đề chung + Xóa tài khoản / phiên điểm danh — Kết phiên & Push
- **Thời gian:** 2026-10-07 (tối)
- **Mục tiêu:**
  1. Nâng studio tạo đề thi / BTVN đủ thao tác (thêm/xóa/đổi loại/sắp xếp/nhân bản/lọc review).
  2. Đồng bộ BTVN + Kiểm tra qua `QuestionStudio`.
  3. Xóa user thật (Auth + DB); xóa phiên điểm danh (+ cascade records).
  4. Cập nhật `.agent`, commit & push `main`.
- **Việc đã hoàn thành:**
  - `QuestionStudio.tsx` — HITL đầy đủ; `ExamsTab` + modal giao BTVN dùng chung.
  - `DELETE /api/admin/users/[id]` — admin/ta; không tự xóa; reassign `attendance_sessions.opened_by`.
  - `DELETE /api/attendance/sessions/[id]` — xóa phiên + records; nút Xóa trên card Admin.
  - `verify_exams` trong `test:audit`; siết `layout` font Inter trên body.
- **Trạng thái:** 🟢 **Phiên đóng** · Tuần 6 + ops xóa ổn định trên `main`.
- **Roadmap còn lại:** (đã cập nhật ở Phiên 16)

### Phiên 16: Chốt lại plan Tuần 8 — Dashboard Phân tích & Leo Rank (không code)
- **Thời gian:** 2026-10-08
- **Mục tiêu:** Tránh làm sai hướng Tuần 8 (không còn lấy Zalo/SMS làm trọng tâm); ghi ADR + PROCESS/PROGRESS.
- **Quyết định người dùng:**
  1. BXH theo cohort **Khối × Mức** (12T1 & 12T2 cùng mức khó thi đua chung).
  2. Composite **A:** chuyên cần 20% + BTVN lần 1 40% + thi 40%.
- **Việc đã hoàn thành (docs only):**
  - ADR-32 trong `MEMORY.md`.
  - PROCESS § bảng tuần + DoD 4.5.
  - PROGRESS: bảng tuần, checklist Tuần 8 mới, nhật ký Phiên 16.
- **Không code** trong phiên này.
- **Trạng thái:** 🟢 **Kết phiên** · Plan Tuần 8 sẵn sàng triển khai khi bật Agent.
- **Thứ tự gợi ý phiên sau:**
  1. Code **Tuần 8 Analytics** (nếu ưu tiên vận hành nhìn số liệu), hoặc
  2. Code **Tuần 7 Video** (nếu bám Gatekeeper PROCESS tuần tự).
  3. Pilot / Zalo / cron — sau khi analytics ổn.

### Phiên 17: Design System Premium Editorial + Redesign UI toàn hệ + Copy Landing
- **Thời gian:** 2026-10-11
- **Mục tiêu:** Viết lại `.agent/DESIGN.md`; migrate UI cam/lime → indigo editorial; tinh chỉnh Hero; cập nhật copy tuyển sinh; kết phiên commit/push.
- **Việc đã hoàn thành:**
  - `DESIGN.md` — Premium Editorial (token, type, component, anti-patterns); giữ ERD/luồng nghiệp vụ.
  - Token: `tailwind.config.ts`, `globals.css`; primitives BrandLogo / StatusPill / EditorialButton / MicroLabel / StripedGauge; logo SVG.
  - Skin Admin / Portal / Login / Landing / Exams / QuestionStudio theo palette mới.
  - Hero: composition editorial, khung kép ảnh thầy, typography một dòng; copy *Xuất phát sớm* + HSA + Đồng Sậy - Đan Phượng.
  - ADR-33; deprecate ADR-08 (cam brand). Gỡ import `MicroLabel` thừa ở `/login`.
- **Không làm:** Tuần 7 Video, Tuần 8 Analytics code.
- **Trạng thái:** 🟢 **Kết phiên** · Push `main`.
- **Phiên sau:** Tuần 8 Analytics (ADR-32) hoặc Tuần 7 Video (ADR-07).

### Phiên 18: Mobile UX + Đồng hồ tick + Tuần 7 Video dùng chung (ADR-34)
- **Thời gian:** 2026-10-16
- **Mục tiêu:**
  1. Tối ưu Portal/Login cho điện thoại (đã push `371595f`).
  2. Đồng hồ điểm danh + deadline BTVN tick client (`useNowTick`).
  3. Triển khai Tuần 7 theo plan: video dùng chung, import Sheet/Excel, YouTube iframe.
- **Việc đã hoàn thành (Video):**
  - Migration `20261016_videos_shared_library.sql` + cập nhật `schema.sql`.
  - `video-helpers.ts`, API `/api/videos/*`, Admin `VideosTab`, Portal `VideoLibrary`.
  - Featured, deep-link `?video=`, `video_views`, `verify_videos.ts`, ADR-34.
- **Trạng thái:** 🟢 **Tuần 7 ĐÓNG** (chờ user chạy migration SQL).
- **Phiên sau:** Tuần 8 Analytics (ADR-32).

### Phiên 19: Class Command Board + Import Sheet roster (ADR-35 Phase 1–2) — Kết phiên
- **Thời gian:** 2026-10-16 → 2026-10-17
- **Mục tiêu:**
  1. Hardening bảo mật admin/portal/PIN/RLS (đã ship trước đó trên nhánh).
  2. Bàn điều khiển ca (Phase 1) + mã HS `student_code`.
  3. Import/diff Sheet roster (Phase 2) — preview → map ca → apply.
  4. Discoverability nút Import trên header; badge «đang mở» emerald; cập nhật `.agent`; xóa handoff Tuần 3 cũ.
- **Việc đã hoàn thành:**
  - Phase 1: `ClassCommandBoard`, `roster-board`, snapshot API, banner/lọc khối/sửa lớp.
  - Phase 2: `roster-import-helpers`, `POST /api/classes/roster-import`, `roster-template`, `RosterImportModal`, nút header **Import Sheet**.
  - ADR-35 / PROCESS §4.6 / PROGRESS checklist Ops; `verify_roster_import` trong audit.
  - Xóa `.agent/HANDOFF_ANTIGRAVITY.md` (prompt bàn giao Tuần 3 đã lỗi thời).
- **Branch:** `cursor/class-command-board` (ahead of `main` tại tip Phase 1 nếu `main` chưa merge Phase 2).
- **Trạng thái:** 🟢 **Kết phiên** · ADR-35 Phase 1–2 ĐÓNG.
- **Phiên sau (ưu tiên):**
  1. Merge/deploy Command Board → `main` + chạy migration `student_code` nếu chưa.
  2. **Tuần 8 Analytics** (ADR-32).
  3. Tuỳ chọn: ADR-35 Phase 3 kéo-thả; cron ADR-06; pilot lớp thật.

### Phiên 20: Video khớp form Sheet RECORD thầy (ADR-34)
- **Thời gian:** 2026-11-08
- **Mục tiêu:** Ưu tiên #1 — đối chiếu Sheet «BỘ RECORD» (chương / đề / đáp án / RECORD×N / handout / tab lớp) và sửa import + UI.
- **Việc đã hoàn thành:**
  - Migration `20261108_videos_sheet_lessons.sql` (chapter, de_bai/dap_an/handout urls, record_part, program).
  - Parser Sheet thầy (hyperlink Excel + forward-fill chương + multi RECORD); mẫu template mới; Portal nhóm chương→bài.
  - ADR-34 / PROCESS §4.4 / `verify_videos` 26 PASS.
- **Người dùng cần:** chạy SQL migration mới trên Supabase; xuất Sheet → Excel rồi Import (giữ link).
- **Trạng thái:** 🟢 Đóng (tiếp tục polish Phiên 21).
- **Phiên sau:** Tuần 8 Analytics (ADR-32) hoặc pilot import Sheet Record thật.

### Phiên 21: Video UX + Comment + Dọn môi trường + Login/Portal — Kết phiên
- **Thời gian:** 2026-11-09
- **Mục tiêu:**
  1. Hoàn thiện player Portal (tài liệu trái + bình luận) và copy Admin/HS.
  2. Nhóm mục lục theo khối + chương ôn tập cuối; fix import (dedupe, không kế thừa link trống).
  3. Dọn data test / tài khoản cũ; siết login + bỏ sticky header Portal.
- **Việc đã hoàn thành:**
  - **Video:** `video_comments` + `GET/POST /api/videos/[id]/comments`; player trái Đề/Đáp án/Handout + comment, phải iframe; Admin xem thử cùng layout tài liệu.
  - **UX copy:** Portal «XEM RECORD BÀI GIẢNG»; bỏ mô tả Import Excel / «Ôn tập ở cuối» trên Admin header; tab Soon **giữ UI** (không xóa tab).
  - **Import/parser:** sheet Ôn tập; chương ôn tập xếp cuối; sync materials theo `youtube_id`; Soon chip khi thiếu link.
  - **Ops data:** wipe 68 user cũ (giữ `tai.nguyenduc` + `huy.nguyendinh`); wipe data Lớp (4) / BTVN / Thi / Điểm danh / Leads; scripts `create-accounts`, `wipe-old-users`, `wipe-soon-domain-data`.
  - **Login:** bỏ chữ thừa (role / đuôi email / quên MK); siết tỉ lệ card.
  - **Portal:** bỏ `sticky` header (tránh nền trong suốt đè nội dung khi cuộn) — Admin vốn không sticky.
- **Commit `main` (đã push):** `fcaf029` → `e089260` (comments/player, wipe scripts, restore Soon tabs, login, sticky fix).
- **Tài khoản sống:** Admin `tai.nguyenduc` / `Hbcbt5RK` · HS `huy.nguyendinh` / `7heSLmx2` (xem `TAI_KHOAN_TEST.md`).
- **Trạng thái:** 🟢 **Kết phiên** · Tuần 7 UX+comment ĐÓNG trên `main`.
- **Phiên sau (ưu tiên):**
  1. **Tuần 8 Analytics** (ADR-32).
  2. Pilot import Sheet Record thật + smoke comment trên production.
  3. Merge/deploy ADR-35 Command Board nếu production còn thiếu; cron ADR-06.


