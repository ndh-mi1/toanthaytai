# 📋 DANH SÁCH TÀI KHOẢN — LỚP TOÁN THẦY TÀI

Cập nhật **2026-11-09**: đã xóa toàn bộ tài khoản test cũ (admin/TA/HS demo + roster). Chỉ còn 2 tài khoản vận hành.

---

## 1. Quản trị viên (Admin)
* **Họ tên:** Nguyễn Đức Tài
* **Vai trò:** `admin`
* **Tên đăng nhập:** `tai.nguyenduc`
* **Mật khẩu hiện tại:** `Hbcbt5RK`
* **Email nội bộ:** `tai.nguyenduc@lophoc.internal`
* **Ghi chú:** Họ tên **không** gắn hậu tố `(Admin)`.

---

## 2. Học sinh (Student)
* **Họ tên:** Nguyễn Đình Huy
* **Vai trò:** `student`
* **Tên đăng nhập:** `huy.nguyendinh`
* **Mật khẩu hiện tại:** `7heSLmx2`
* **Email nội bộ:** `huy.nguyendinh@lophoc.internal`
* **Ghi chú:** Họ tên **không** gắn hậu tố `(Học Sinh)`.

---

## 📌 Đăng nhập
1. Vào `/login` (production hoặc `http://localhost:3000/login`).
2. Nhập **tên đăng nhập** + **mật khẩu** (không cần đuôi email).
3. Hệ thống chuyển hướng: Admin → `/admin` · Học sinh → `/portal`.

## 🔧 Script hỗ trợ
* `node scripts/create-accounts.mjs` — tạo/cập nhật 2 TK trên (sinh mật khẩu mới).
* `node scripts/wipe-old-users.mjs` — xóa mọi user trừ `tai.nguyenduc` + `huy.nguyendinh`.
* `node scripts/wipe-soon-domain-data.mjs` — xóa data Lớp/BTVN/Thi/Điểm danh/Leads (giữ videos).
