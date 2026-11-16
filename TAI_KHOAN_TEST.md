# 📋 TÀI KHOẢN — LỚP TOÁN THẦY TÀI

Cập nhật **2026-11-16**.

---

## 1. Admin / HS mẫu
| Vai trò | Họ tên | Username | Mật khẩu |
|---|---|---|---|
| Admin | Nguyễn Đức Tài | `tai.nguyenduc` | `Hbcbt5RK` |
| Student | Nguyễn Đình Huy | `huy.nguyendinh` | `7heSLmx2` |

---

## 2. Roster thật (12T1 · 12T2 · 12T3 · 12T4)
- **132** tài khoản học sinh đã cấp (mỗi em 1 mật khẩu riêng, thuật toán `generateSecurePassword`).
- Đã tạo lớp `Toán 12T1` / `12T2` / `12T3` / `12T4` và xếp enrollment.
- File bàn giao **local** (không commit):
  - `scripts/out/roster-credentials-2026-11-16.csv`
  - `scripts/out/roster-credentials-2026-11-16.md`
- Script tái chạy: `node scripts/provision-roster-2026.mjs` (chỉ dùng khi cấp mới — sẽ lỗi trùng nếu chạy lại).

### Ghi chú làm sạch tên
- Bỏ `(dd/m)` khỏi họ tên hiển thị.
- Hai em **Nguyễn Mai Phương** (12T4): username `phuong.nguyenmai0712` / `phuong.nguyenmai2204`.
- Trùng username tự thêm số (`hieu.nguyenminh1`, …).

---

## 📌 Đăng nhập
`/login` → username + mật khẩu → HS vào `/portal` (xem Record bài giảng).
