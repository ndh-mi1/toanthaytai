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
| **Tuần 6** | **Kiểm tra trên lớp (Thi online)** | Bắt đầu làm bài tính giờ ở server (`started_at`, `deadline_at`); client autosave jsonb; tự động thu bài khi hết giờ; chuẩn hóa câu trả lời ngắn; chấm điểm tức thì. |
| **Tuần 7** | **Xem Record bài giảng** | Admin thêm video nhúng (YouTube unlisted / Drive); học sinh lọc video theo lớp đang học; sắp xếp theo `order_index`. |
| **Tuần 8** | **Polish & Pilot thực tế** | Thử nghiệm trên 1-2 lớp thật; kiểm tra sai số GPS thực tế; audit bảo mật RLS; thông báo chính sách quyền riêng tư vị trí cho học sinh/phụ huynh. |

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

### 4.3. Tính năng Kiểm tra trên lớp (Tuần 6 - Rủi ro kỹ thuật cao nhất)
- [ ] Tạo bài thi với `duration_minutes` và `opens_at`.
- [ ] Khi học sinh bấm "Bắt đầu làm bài":
  - [ ] Server tạo bản ghi `exam_attempts` với `started_at = now()` (giờ server).
  - [ ] Server tính `deadline_at = started_at + duration_minutes`.
  - [ ] Client nhận `deadline_at` từ server để hiển thị đồng hồ đếm ngược (chỉ để hiển thị UI, không dùng để phán quyết).
- [ ] Cơ chế Autosave: Mỗi khi học sinh chọn đáp án, client tự động debounce (1-2s) gửi payload lên API để cập nhật trường `answers (jsonb)`. Đảm bảo rớt mạng/F5 không mất bài.
- [ ] Thu bài tự động:
  - [ ] Client tự động submit khi đồng hồ về 0.
  - [ ] Server kiểm tra: nếu thời điểm submit trễ hơn `deadline_at + 30 giây` (gia hạn trễ mạng), tự động chốt bài thi với các câu đã autosave gần nhất.
- [ ] Chấm điểm:
  - [ ] Trắc nghiệm 1 đáp án / Nhiều đáp án: So khớp chính xác.
  - [ ] Trả lời ngắn: Chuẩn hóa chuỗi trước khi so khớp (loại bỏ khoảng trắng đầu/cuối, chuyển về chữ thường, bỏ dấu chấm câu thừa).
- [ ] Khóa bài thi: Sau khi đã submit, học sinh không thể gửi thêm request cập nhật đáp án (`unique(exam_id, student_id)` và ràng buộc `submitted_at is not null`).

### 4.4. Tính năng Xem Video bài giảng (Tuần 7)
- [ ] Admin có thể tạo bài giảng với `lesson_name`, `class_id`, `video_url` (link YouTube unlisted hoặc Google Drive preview) và `order_index`.
- [ ] Học sinh đăng nhập chỉ xem được danh sách video của các lớp mình đã đăng ký học (`class_enrollments`).
- [ ] Giao diện xem video nhúng iframe mượt mà trên cả máy tính lẫn điện thoại, hiển thị bài học sắp xếp theo thứ tự `order_index`.
