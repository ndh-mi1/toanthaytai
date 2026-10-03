# QUY TẮC LẬP TRÌNH & BẢO MẬT (RULES.MD)

> **Mục tiêu:** Định nghĩa các chuẩn mực code, nguyên tắc xử lý lỗi và các ràng buộc bảo mật bắt buộc đối với hệ thống quản lý học sinh dưới 18 tuổi. Mọi đoạn code được sinh ra hoặc chỉnh sửa đều phải tuân thủ nghiêm ngặt tài liệu này.

---

## 1. QUY ƯỚC ĐẶT TÊN (NAMING CONVENTIONS)

### 1.1. Cơ sở dữ liệu (PostgreSQL / Supabase)
- **Tên bảng:** Viết thường, dùng `snake_case`, danh từ **số nhiều** (ví dụ: `users`, `classes`, `assignments`, `exam_attempts`, `attendance_records`).
- **Tên cột:** Viết thường, dùng `snake_case` (ví dụ: `full_name`, `created_at`, `duration_minutes`).
- **Khóa chính:** Đặt tên là `id`, kiểu `uuid` với giá trị mặc định `gen_random_uuid()` (riêng bảng `users` tham chiếu trực tiếp `auth.users(id)`).
- **Khóa ngoại:** Đặt tên theo dạng `<tên_bảng_số_ít>_id` (ví dụ: `class_id`, `student_id`, `session_id`).
- **Chỉ mục (Indexes):** Đặt theo định dạng `idx_<tên_bảng>_<tên_cột>` (ví dụ: `idx_class_enrollments_student_id`).

### 1.2. API Routes (Next.js App Router)
- **Đường dẫn thư mục:** Sử dụng `src/app/api/.../route.ts`.
- **Định dạng URL:** RESTful, chữ thường, phân tách bằng dấu gạch ngang (`kebab-case`) nếu có nhiều từ.
  - Ví dụ:
    - `/api/classes` (GET, POST)
    - `/api/classes/[id]/attendance` (POST: điểm danh)
    - `/api/assignments/[id]/submit` (POST: nộp bài tập)
    - `/api/exams/[id]/attempt` (POST: tạo phiên làm bài thi)
- **HTTP Methods:** Sử dụng đúng ngữ nghĩa chuẩn:
  - `GET`: Lấy dữ liệu (idempotent, không làm thay đổi trạng thái DB).
  - `POST`: Tạo mới tài nguyên hoặc thực hiện hành động tính toán (điểm danh, nộp bài).
  - `PATCH` / `PUT`: Cập nhật tài nguyên.
  - `DELETE`: Xóa tài nguyên.

### 1.3. Mã nguồn Frontend & Types
- **Thư mục & Tệp UI:**
  - Component React: `PascalCase.tsx` (ví dụ: `AttendanceButton.tsx`, `ExamCountdown.tsx`).
  - Trang Next.js: `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`.
- **Hàm & Tiện ích:** `camelCase.ts` (ví dụ: `calculateHaversine.ts`, `normalizeAnswer.ts`).
- **TypeScript Types / Interfaces:** `PascalCase` (ví dụ: `UserRole`, `ExamAttemptPayload`, `AnswerKeyItem`).

---

## 2. QUY TẮC XỬ LÝ LỖI (ERROR HANDLING)

> [!IMPORTANT]
> **TUYỆT ĐỐI KHÔNG NUỐT LỖI IM LẶNG:**
> Cấm sử dụng các khối `try { ... } catch (e) {}` trống hoặc chỉ ghi `console.log(e)` mà không phản hồi lỗi phù hợp về cho client.

### 2.1. Phân tích file Excel đáp án (`xlsx`)
- Phải bọc logic parse trong khối kiểm tra có xác thực chi tiết từng dòng.
- Nếu file sai định dạng hoặc thiếu cột, API phải trả về mã lỗi HTTP `400` kèm mảng chi tiết lỗi theo cấu trúc:
  ```json
  {
    "success": false,
    "error_code": "INVALID_EXCEL_FORMAT",
    "message": "File Excel không hợp lệ. Vui lòng kiểm tra lại định dạng.",
    "errors": [
      { "row": 3, "column": "dap_an_dung", "message": "Câu 2 thiếu đáp án đúng" },
      { "row": 7, "column": "diem", "message": "Điểm số phải là giá trị số lớn hơn 0" }
    ]
  }
  ```
- Không bao giờ lưu file hoặc tạo `answer_key` khi có ít nhất một dòng bị lỗi.

### 2.2. Xử lý chấm điểm & Thu bài
- Quá trình chấm điểm bài tập (`submissions`) và bài thi (`exam_attempts`) phải đảm bảo tính toàn vẹn (atomic).
- Bắt buộc kiểm tra các trường hợp đặc biệt:
  - Học sinh nộp danh sách câu trả lời rỗng (`answers = {}`).
  - Học sinh nộp thừa câu không có trong đề bài.
  - Lỗi mạng trong lúc gửi request nộp bài -> API phải có khả năng xử lý an toàn (idempotent submission).

---

## 3. BẢO MẬT & PHÂN QUYỀN RLS (ROW LEVEL SECURITY)

> [!CAUTION]
> **Ràng buộc an toàn dữ liệu:**
> Toàn bộ các bảng liên quan đến thông tin cá nhân và kết quả học tập của học sinh **BẮT BUỘC BẬT RLS** trên Supabase.

1. **Bật RLS mặc định:**
   ```sql
   alter table users enable row level security;
   alter table classes enable row level security;
   alter table class_enrollments enable row level security;
   alter table attendance_sessions enable row level security;
   alter table attendance_records enable row level security;
   alter table assignments enable row level security;
   alter table submissions enable row level security;
   alter table exams enable row level security;
   alter table exam_attempts enable row level security;
   alter table videos enable row level security;
   ```
2. **Nguyên tắc cô lập dữ liệu theo lớp:**
   - Học sinh chỉ có quyền xem thông tin lớp học, video, bài tập, đề thi của các lớp mà em đó có tên trong bảng `class_enrollments`.
   - Học sinh lớp A tuyệt đối không được đọc dữ liệu hay nộp bài vào lớp B.
3. **Bảo vệ Đáp án (`answer_key`):**
   - Cột `answer_key` trong bảng `assignments` và `exams` **không bao giờ** được gửi về cho học sinh trong thời gian làm bài hoặc trước khi hạn chót kết thúc.
   - Việc so khớp đáp án phải diễn ra hoàn toàn ở phía server (Server-Side Grading) hoặc qua RPC function an toàn.
4. **Quản lý Khóa Bí Mật (Secrets):**
   - Tuyệt đối không hardcode Supabase `service_role` key, database connection string, hay JWT secret trong mã nguồn.
   - Tất cả biến bí mật phải được lưu trong `.env.local` (local) và Vercel Environment Variables (production).
   - Biến dành cho client phải có tiền tố `NEXT_PUBLIC_`, biến bí mật chỉ dùng ở server-side và không bao giờ export sang client bundle.

---

## 4. QUY TẮC RIÊNG CHO CÁC KHU VỰC NHẠY CẢM

### 4.1. Dữ liệu Vị trí GPS & Quyền riêng tư của Học sinh (< 18 tuổi)
- **Chỉ lưu kết quả:** API tính khoảng cách bằng Haversine, ghi nhận `distance_m` và `status`. **Nghiêm cấm** thêm cột lưu `lat`, `lng` hay độ chính xác GPS của học sinh vào database.
- **Minh bạch thông tin:** Trên giao diện điểm danh của học sinh, phải có dòng ghi chú thông báo rõ:  
  *"Hệ thống chỉ tạm thời kiểm tra khoảng cách của bạn tới lớp học và KHÔNG lưu trữ vị trí GPS của bạn."*

### 4.2. Logic Chấm điểm & Điểm danh
- **Quy tắc Kiểm tra trước khi Merge:** Mọi thay đổi mã nguồn liên quan đến:
  - Công thức tính khoảng cách điểm danh (`calculateHaversine`)
  - Hàm chuẩn hóa câu trả lời ngắn (`normalizeAnswer`)
  - Logic tính điểm tổng bài thi
  **Bắt buộc** phải được chạy kiểm thử qua script test tự động (unit test) hoặc test tay với bộ dữ liệu giả lập (mock data) có sẵn trước khi merge vào nhánh chính.
