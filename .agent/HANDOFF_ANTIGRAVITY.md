# Prompt bàn giao Antigravity — Tuần 3: Điểm danh GPS

> Sao chép khối dưới đây vào chat Antigravity mới. Ngày chốt: **2026-10-02**.

---

## PROMPT (copy từ đây)

Bạn là agent lập trình cho dự án **lophoc** (Next.js 14 App Router + Tailwind + Supabase).

### Đọc bắt buộc trước khi code
1. `.agent/PROCESS.md` — Gatekeeper, DoD Tuần 3
2. `.agent/MEMORY.md` — **ADR-02, ADR-03, ADR-14** (GPS); ADR-26/27 chỉ để biết Landing/leads đã đóng
3. `.agent/PROGRESS.md` — Phiên 11 + checklist Tuần 3
4. `.agent/DESIGN.md` — schema `attendance_sessions` / `attendance_records` + sequence điểm danh
5. `.agent/RULES.md` — RLS bắt buộc, không nuốt lỗi, snake_case

### Trạng thái đã chốt (KHÔNG mở lại trừ bug blocker)
- **BTVN / Deadline (Tuần 4-5):** ĐÓNG — ADR-18→25 (AI PDF/Word + AnswerBank, Excel fallback, HITL crop, KaTeX/`latex-hygiene`, khóa điểm lần 1).
- **Landing polish:** ĐÓNG — ADR-27 (không card đen, lime chữ đen, không ảnh nền card, TA ngang hàng).
- **Form đăng ký tư vấn:** ĐÓNG code — ADR-26; bảng `consultation_leads`; API `POST/GET/PATCH /api/consultation-leads`; tab **Đăng ký** trên `/admin`. Người dùng có thể cần chạy SQL `supabase/migrations/20261002_consultation_leads.sql` nếu chưa chạy.

### Nhiệm vụ phiên này = CHỈ Tuần 3: Điểm danh GPS động

**Mục tiêu nghiệp vụ**
1. Admin/TA trên `/admin`: nút **«Mở điểm danh»** cho lớp đang phụ trách → trình duyệt lấy Geolocation của **thiết bị Thầy/TA** (không dùng tọa độ tĩnh trên `classes` — ADR-14).
2. Tạo `attendance_sessions`: `session_lat`, `session_lng`, `radius_m = 200`, `opened_at`, `expires_at = now() + 30 phút`, `opened_by`.
3. Học sinh trên `/portal`: khi có phiên mở của lớp mình → xin vị trí → `POST` check-in.
4. Server tính **Haversine** (mét), so với `radius_m`; ghi `attendance_records` chỉ **`distance_m` + `status`** (`present` | `out_of_range` | `expired`). **Tuyệt đối không lưu lat/lng học sinh** (ADR-03).
5. Dashboard Admin/TA: danh sách có mặt / ngoài vùng / hết hạn theo phiên; học sinh không điểm danh chéo lớp (RLS + `class_enrollments`); `unique(session_id, student_id)`.

**Gợi ý API (bám DESIGN.md)**
- `POST /api/attendance/open` — body: `class_id` + coords thầy
- `POST /api/attendance/check-in` — body: `session_id` + lat/lng tạm (chỉ dùng tính khoảng cách, không persist)
- `GET` phiên đang mở / báo cáo theo `class_id` hoặc `session_id` (tự thiết kế gọn, khớp UI Editorial Bento hiện có)

**Haversine:** R Trái Đất ≈ `6371e3` mét; so sánh `distance_m <= radius_m` → `present`.

### UI
- Giữ Editorial Bento hiện có trên `/admin` và `/portal` (cam `#FA6705`, lime `#D4FF00`, paper cream). Không redesign Landing.
- UX rõ: hết hạn 30 phút, ngoài 200m, chưa cấp quyền GPS, phiên chưa mở.

### Không làm trong phiên này
- Import AI/crop BTVN, redesign Landing, thi online (Tuần 6), video (Tuần 7), cron dọn file (ADR-06) trừ khi user yêu cầu riêng.
- Không lưu GPS thô học sinh; không gắn lat/lng cố định vào `classes`.

### Definition of Done
- [ ] Mở phiên từ GPS thầy/TA, hết hạn 30 phút, bán kính 200m
- [ ] Check-in học sinh server-side Haversine; DB không có cột lat/lng học sinh
- [ ] RLS: chỉ lớp đã ghi danh; một lần / phiên
- [ ] Admin/TA xem báo cáo buổi học
- [ ] `npm run build` pass; cập nhật `.agent/PROGRESS.md` nhật ký phiên mới

Bắt đầu bằng đọc ADR-02/03/14 + schema attendance trong DESIGN, rồi đề xuất plan ngắn (file sẽ tạo/sửa) trước khi code trừ khi user bảo code luôn.

---

## Checklist người bàn giao (bạn / Thầy)
- [ ] Đã chạy `supabase/migrations/20261002_consultation_leads.sql` trên Supabase (nếu form Landing cần sống ngay)
- [ ] Smoke BTVN một lần (PDF hoặc Excel → nộp → sổ điểm) nếu chưa chắc
- [ ] Paste prompt trên vào Antigravity + mở workspace `D:\project\lophoc`
