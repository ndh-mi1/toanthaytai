# 📋 DANH SÁCH TÀI KHOẢN TEST - HỆ THỐNG LỚP TOÁN THẦY TÀI

Tài liệu này lưu trữ thông tin các tài khoản mẫu (test accounts) phục vụ kiểm thử, demo và bàn giao hệ thống.

---

## 1. Tài Khoản Quản Trị Viên (Admin)
* **Chủ tài khoản:** Thầy Tài
* **Vai trò:** Quản trị viên tối cao (`admin`)
* **Tên đăng nhập:** `tai.nguyenduc`
* **Mật khẩu:** `ThayTai@2026#admin`
* **Email hệ thống:** `tai.nguyenduc@lophoc.internal`
* **Quyền hạn:** 
  - Toàn quyền truy cập Bảng quản trị `/admin`.
  - Quản lý lớp học, mở & kết thúc phiên điểm danh GPS.
  - Tạo và giao bài tập trắc nghiệm, đúng/sai, tự luận (hỗ trợ nhập Word/PDF qua AI Gemini, Excel mẫu, OCR cắt ảnh).
  - Soi bài làm, chấm điểm, thống kê báo cáo kết quả.
  - Cấp tài khoản mới cho Học sinh và Trợ giảng.
  - Quản lý danh sách đăng ký tư vấn từ Landing Page.

---

## 2. Tài Khoản Trợ Giảng (Teaching Assistant)
* **Chủ tài khoản:** Lê Kim Hoa (Trợ Giảng)
* **Vai trò:** Trợ giảng chuyên trách (`ta`)
* **Tên đăng nhập:** `hoa.lekim`
* **Mật khẩu:** `ThayTai@2026#ta`
* **Email hệ thống:** `hoa.lekim@lophoc.internal`
* **Số điện thoại:** `0988776655`
* **Lớp phụ trách:** Khối 12 · Lớp 12T1
* **Quyền hạn:**
  - Truy cập Bảng quản trị `/admin` với quyền Trợ giảng.
  - Mở phiên điểm danh lớp học, theo dõi học sinh có mặt/vắng mặt.
  - Soi chi tiết bài làm, hỗ trợ chấm bài tập và sửa bài.
  - Tiếp nhận danh sách học sinh đăng ký tư vấn từ Landing Page để liên hệ.

---

## 3. Tài Khoản Học Sinh Mẫu (Student)
* **Chủ tài khoản:** Nguyễn Đình Huy
* **Vai trò:** Học sinh (`student`)
* **Tên đăng nhập:** `huy.nguyendinh`
* **Mật khẩu:** `ThayTai@2026#student`
* **Email hệ thống:** `huy.nguyendinh@lophoc.internal`
* **Số điện thoại:** `0912345678`
* **Lớp tham gia:** Khối 12 · Lớp 12T1
* **Quyền hạn:**
  - Truy cập Cổng học tập học viên `/portal`.
  - Làm bài tập về nhà theo chuẩn cấu trúc mới của Bộ GD&ĐT (Trắc nghiệm 4 lựa chọn, Đúng/Sai MoET, Điền số ngắn).
  - Nộp bài thi có đồng hồ đếm ngược, kiểm tra kết quả & lời giải chi tiết.
  - Điểm danh GPS theo bán kính phòng học Thầy Tài mở.

---

## 4. Các Tài Khoản Học Sinh Khác (Đã Cấp Trong DB)
| STT | Họ và Tên | Tên đăng nhập | Mật khẩu mặc định | Trạng thái |
|:---:|:---|:---|:---|:---|
| 1 | Nguyễn Công Hải Nam | `nam.nguyenconghai` | `ThayTai@2026#student` | Đã kích hoạt |
| 2 | Nguyễn Văn Tuấn Hưng | `hung.nguyenvantuan` | `ThayTai@2026#student` | Đã kích hoạt |
| 3 | Nguyễn Văn Tuấn Hưng (2) | `hung.nguyenvantuan1` | `ThayTai@2026#student` | Đã kích hoạt |

---

## 📌 Hướng Dẫn Đăng Nhập
1. Truy cập trang đăng nhập: `https://loptoanthaytai.vercel.app/login` (hoặc `http://localhost:3000/login`).
2. Nhập **Tên đăng nhập** (không cần nhập đuôi email `@lophoc.internal`).
3. Nhập **Mật khẩu**.
4. Nhấn **Đăng nhập**. Hệ thống sẽ tự động nhận diện vai trò và chuyển hướng:
   - Admin & Trợ giảng: chuyển hướng tới `/admin`.
   - Học sinh: chuyển hướng tới `/portal`.
