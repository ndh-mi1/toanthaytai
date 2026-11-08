# QUY TRÌNH LÀM VIỆC & PHÁT TRIỂN (PROCESS.MD)

> **Dự án:** Hệ thống Quản lý Lớp học Thêm Multi-Class (7-8 lớp × ~50 học sinh)  
> **Mô hình phát triển:** Solo Developer, Part-time  
> **Mục tiêu file:** Định hình quy trình chuẩn xuyên suốt 8 tuần, kiểm soát chất lượng bằng nguyên tắc Gatekeeper và checklist Definition of Done (DoD) cho từng tính năng.

---

## 1. NGUYÊN TẮC GATEKEEPER (BẮT BUỘC TUÂN THỦ)

> [!CAUTION]
> **Quy tắc bất biến:**
> 1. **KHÔNG ĐƯỢC NHẢY CÓC** sang các tính năng phức tạp (Kiểm tra/Thi ở Tuần 6, Deadline ở Tuần 4-5) khi **Auth 3 role + Phân quyền RLS theo lớp** ở Tuần 1 và Tuần 2 chưa được kiểm thử và xác nhận hoạt động 100%.
> 2. Mọi tính năng mới chỉ được coi là hoàn thành khi thỏa mãn đầy đủ tiêu chí trong checklist **Definition of Done (DoD)** tương ứng.
> 3. Không triển khai tính năng phụ nếu tính năng cốt lõi của tuần hiện tại còn tồn đọng lỗi nghiêm trọng.

---

## 2. QUY TRÌNH LÀM VIỆC TỪNG PHIÊN (SESSION PROTOCOL)

Mỗi khi agent bắt đầu phiên làm việc mới với lập trình viên, phải tuân thủ nghiêm ngặt 3 bước sau:

```mermaid
flowchart TD
    A["Đầu phiên: Đọc PROGRESS.md & MEMORY.md"] --> B["Xác định công việc thuộc Scope tuần hiện tại"]
    B --> C["Thực hiện code & kiểm thử theo RULES.md"]
    C --> D{"Đạt tiêu chuẩn DoD?"}
    D -- Chưa --> C
    D -- Đạt --> E["Cuối phiên: Cập nhật PROGRESS.md & ghi MEMORY.md nếu có ADR mới"]
```

### Bước 1: Đầu phiên (Context Synchronization)
- Đọc `.agent/PROGRESS.md` để xác định chính xác đang ở tuần nào, task nào đang dở dang.
- Đọc `.agent/MEMORY.md` để nắm các quyết định kiến trúc đã chốt, tránh đề xuất thay đổi không phù hợp.
- Báo cáo ngắn gọn cho lập trình viên: *"Hôm nay chúng ta sẽ tiếp tục [Tên task] thuộc [Tuần X]."*

### Bước 2: Trong phiên (Execution & Validation)
- Chỉ viết code trong phạm vi công việc đã xác định.
- Áp dụng các quy tắc lập trình và bảo mật trong `.agent/RULES.md`.
- Với các module nhạy cảm (Điểm danh, Tính điểm), phải tự kiểm thử giả lập hoặc hướng dẫn lập trình viên kiểm thử trước khi chuyển bước.

### Bước 3: Cuối phiên (State Persistence)
- Cập nhật trạng thái từng đầu việc trong `.agent/PROGRESS.md` (chưa làm / đang làm / xong).
- Thêm 1 mục vào phần **Nhật ký phiên làm việc (Session Logs)** trong `.agent/PROGRESS.md`.
- Nếu trong phiên có quyết định kỹ thuật mới phát sinh (ví dụ: đổi định dạng JSON, đổi logic cắt chuỗi), phải ghi ngay vào `.agent/MEMORY.md`.

---

## 3. LỘ TRÌNH 8 TUẦN VÀ TIÊU CHÍ CHUYỂN BƯỚC

| Tuần | Trọng tâm | Việc cần hoàn tất trước khi chuyển sang tuần sau |
|---|---|---|
| **Tuần 1** | **Nền tảng (Supabase + Auth + Landing)** | Schema 9 bảng chạy thành công; Auth 3 role hoạt động; RLS cơ bản bật; Landing page chạy trên Vercel. |
| **Tuần 2** | **Quản lý Lớp & Học sinh** | Admin tạo/sửa lớp; gán học sinh vào lớp (`class_enrollments`); học sinh đăng nhập thấy đúng lớp của mình; UI gợi ý lớp theo giờ. |
| **Tuần 3** | **Điểm danh GPS** | Mở session (200m / 30p) từ GPS **thiết bị Thầy/TA** (ADR-14); API Haversine; không lưu tọa độ thô học sinh (ADR-03); RLS chặn điểm danh chéo lớp; dashboard báo cáo. |
| **Tuần 4-5** | **Deadline (Bài tập về nhà)** | 🟢 **ĐÃ ĐÓNG** — 3 loại câu, barem Bộ GD&ĐT, khóa điểm lần 1, AI PDF/Word + Excel fallback, HITL crop, KaTeX (xem ADR-18→25). Không mở scope mới trừ bug. |
| **Tuần 6** | **Kiểm tra trên lớp (Thi online)** | 🟢 **ĐÃ ĐÓNG** — ADR-04 server timer + autosave + auto-submit; Studio đề chung (ADR-31). |
| **Tuần 7** | **Kho Video dùng chung** | 🟢 **ĐÃ ĐÓNG** — ADR-34: YouTube iframe, import Sheet/Excel, không theo lớp; Portal lọc khối/chủ đề. |
| **Tuần 8** | **Dashboard Phân tích & Leo Rank** | 🟡 *Đã chốt plan (ADR-32)* — Composite 20/40/40; BXH cohort `grade×level`; nhãn mạnh/yếu; trend tiến bộ/sa sút. Pilot/Zalo/SMS → sau khi dashboard ổn. |
| **Ops (song song)** | **Bàn điều khiển ca + import Sheet** | 🟢 Phase 1–2 ĐÓNG (ADR-35) — không thay Gatekeeper tuần; Phase 3 (kéo-thả) tùy chọn sau. |

---

## 4. CHECKLIST "DEFINITION OF DONE" (DOD) CHO TỪNG TÍNH NĂNG

### 4.1. Tính năng Điểm danh GPS (Tuần 3)
- [ ] Admin/TA có thể bấm nút "Mở điểm danh" cho lớp đang phụ trách, tọa độ lớp/phòng học được ghi nhận vào `attendance_sessions`.
- [ ] Thời gian hiệu lực được tính tự động: `expires_at = opened_at + 30 phút`.
- [ ] Phía học sinh: xin quyền Geolocation API trên trình duyệt kèm thông báo mục đích sử dụng rõ ràng.
- [ ] API Route Next.js nhận tọa độ học sinh, tính khoảng cách Haversine so với phòng học.
- [ ] **Bảo mật dữ liệu:** DB **tuyệt đối không có cột** lưu lat/lng của học sinh; chỉ lưu `distance_m` và `status` (`present` nếu $\le 200\text{m}$, `out_of_range` nếu $> 200\text{m}$, `expired` nếu quá 30 phút).
- [ ] RLS: Học sinh không thể điểm danh cho lớp mà mình không tham gia (`class_enrollments`).
- [ ] RLS: Học sinh không thể điểm danh 2 lần trong cùng 1 phiên (`unique(session_id, student_id)`).
- [ ] Admin/TA có màn hình xem danh sách điểm danh thời gian thực (ai có mặt, ai vắng).

### 4.2. Tính năng Bài tập Deadline (Tuần 4-5) — 🟢 ĐÃ ĐÓNG (2026-10-02)
- [x] Admin giao bài: AI PDF/Word (Gemini + AnswerBank + HITL crop) **hoặc** Excel 9 cột fallback; lưu `answer_key (jsonb)`.
- [x] 3 loại câu + barem Bộ GD&ĐT + khóa điểm lần 1 + KaTeX (`latex-hygiene`).
- [x] RLS: Học sinh không nhận `correct_answer` trước khi nộp (`maskedQuestions`).
- [x] Nộp sau deadline → `is_late = true`.
- [ ] Cron dọn file đề/bài nộp > 7 ngày sau deadline (ADR-06) — tồn đọng nhẹ, không chặn Tuần 3.
- **Không mở lại scope BTVN** trừ bug blocker thực chiến. Chi tiết: ADR-18 → ADR-25.

### 4.3. Tính năng Kiểm tra trên lớp (Tuần 6) — 🟢 ĐÃ ĐÓNG (2026-10-07)
- [x] Tạo bài thi với `duration_minutes` và `opens_at` (Admin tab Kiểm tra).
- [x] Server chốt `started_at` / `deadline_at` (ADR-04); client chỉ đếm ngược UI.
- [x] Autosave debounce 1.5s → `answers (jsonb)`.
- [x] Hết giờ client auto-submit; server grace `deadline_at + 30s` (dùng autosave nếu quá hạn).
- [x] Chấm server-side (3 loại câu + barem Bộ GD&ĐT); khóa `submitted_at` — không làm lại.
- API: `GET/POST /api/exams`, `POST .../start`, `PATCH .../autosave`, `POST .../submit`.

### 4.4. Kho Video bài giảng dùng chung (Tuần 7 — ADR-34) — 🟢 ĐÃ ĐÓNG (2026-10-16) · Sheet 2026-11-08 · UX/comment 2026-11-09
- [x] Schema `videos` không `class_id`; metadata `grade` / `topic` / `is_published` / `is_featured` / `youtube_id`.
- [x] Form Sheet thầy: `chapter`, `de_bai_url`, `dap_an_url`, `handout_url`, `record_part`, `program` (+ migration `20261108_videos_sheet_lessons.sql`).
- [x] Admin/TA: tab Video — CRUD, import Excel hyperlink / TSV, mẫu RECORD, upsert theo `youtube_id`; sheet Ôn tập; xem thử player.
- [x] Học sinh đã đăng nhập xem mọi video published (không cần enrollment lớp).
- [x] Portal: lọc khối + accordion chương (ôn tập cuối); «XEM RECORD BÀI GIẢNG»; player trái tài liệu + comment / phải video.
- [x] `video_comments` + `/api/videos/[id]/comments` (+ migration `20261109_video_comments.sql`).
- [x] `scripts/verify_videos.ts` trong `test:audit`.
- **Người dùng:** chạy `20261016` + `20261108` + `20261109_video_comments.sql` trên Supabase (comments đã chạy OK 2026-11-09).

### 4.5. Dashboard Phân tích học lực & Leo Rank (Tuần 8 — ADR-32)
- [ ] Tab Admin **«Phân tích»**: filter Khối × Mức × Lớp; KPI tổng; bảng xếp hạng cohort.
- [ ] Công thức composite 20% chuyên cần + 40% BTVN lần 1 + 40% thi (normalize khi thiếu dữ liệu).
- [ ] Cohort rank = cùng `grade` + `level` (vd. 12T1 & 12T2 mức khó thi đua chung).
- [ ] Nhãn Mạnh / Trung bình / Yếu + badge Tiến bộ / Sa sút / Ổn định (cửa sổ 4 tuần).
- [ ] API staff-only: `/api/analytics/overview`, `/cohort`, `/students`; `verify_analytics` trong audit.
- [ ] **Không** làm trong tuần này: Zalo/SMS tự động, PDF sổ điểm phức tạp, ML.

### 4.6. Bàn điều khiển ca + Import Sheet (ADR-35) — 🟢 Phase 1–2 ĐÓNG (2026-10-17)
- [x] Tab Lớp mặc định = Bảng ca; `users.student_code`; `GET /api/classes/roster-board`.
- [x] Drawer snapshot; banner sĩ số / phiên điểm danh; lọc khối; sửa lớp từ cột.
- [x] Import long/wide Sheet: preview diff → map ca → apply (tạo TK + enroll); mẫu Excel; nút header **Import Sheet**.
- [x] `scripts/verify_roster_import.ts` trong `test:audit`.
- [ ] Phase 3 (tuỳ chọn): kéo-thả HS giữa cột.
- **Người dùng:** chạy `20261016_class_command_board.sql` trên Supabase; merge/deploy branch `cursor/class-command-board` nếu production còn trên `main` cũ.
