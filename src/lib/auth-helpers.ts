/**
 * Helper xử lý định dạng tài khoản & sinh mật khẩu tự động
 * Tuân thủ quy chuẩn Lớp Toán Thầy Tài
 */

export function removeVietnameseTones(str: string): string {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .trim();
}

/**
 * Sinh username cơ sở dạng [ten].[hodem]
 * Ví dụ: "Nguyễn Đình Huy" -> "huy.nguyendinh"
 */
export function generateBaseUsername(fullName: string): string {
  const clean = removeVietnameseTones(fullName);
  const words = clean.split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  if (words.length === 1) return words[0];

  const ten = words[words.length - 1];
  const hoDem = words.slice(0, -1).join("");
  return `${ten}.${hoDem}`;
}

/**
 * Giải quyết trùng tên tài khoản:
 * Nếu "huy.nguyendinh" đã tồn tại -> đổi thành "huy.nguyendinh1"
 * Nếu "huy.nguyendinh1" đã tồn tại -> "huy.nguyendinh2"...
 */
export function resolveUniqueUsername(baseUsername: string, existingUsernames: string[]): string {
  if (!baseUsername) return "";
  const set = new Set(existingUsernames.map((u) => u.toLowerCase()));

  // Nếu chưa có ai dùng tên này, dùng luôn
  if (!set.has(baseUsername.toLowerCase())) {
    return baseUsername;
  }

  // Nếu đã trùng, tìm số tiếp theo (1, 2, 3...)
  let counter = 1;
  while (set.has(`${baseUsername}${counter}`.toLowerCase())) {
    counter++;
  }
  return `${baseUsername}${counter}`;
}

/**
 * Sinh mật khẩu ngẫu nhiên 7-8 ký tự theo Phương án 1 (Chống gõ nhầm):
 * Bảng ký tự loại bỏ các ký tự gây nhầm lẫn (bỏ 0/O, bỏ 1/l/I).
 * Đảm bảo luôn có ít nhất 1 chữ hoa, 1 chữ thường và 1 số.
 */
export function generateSecurePassword(length = 8): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // 24 ký tự (bỏ I, O)
  const lower = "abcdefghijkmnpqrstuvwxyz"; // 24 ký tự (bỏ l, o)
  const digits = "23456789";                 // 8 số (bỏ 0, 1)
  const all = upper + lower + digits;

  // Bắt buộc 1 hoa, 1 thường, 1 số
  const chars = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
  ];

  // Các ký tự còn lại
  for (let i = 3; i < length; i++) {
    chars.push(all[Math.floor(Math.random() * all.length)]);
  }

  // Xáo trộn ngẫu nhiên (Fisher-Yates shuffle)
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}

/**
 * Ánh xạ tên đăng nhập sang email nội bộ cho Supabase Auth (chạy ngầm phía sau, người dùng không nhìn thấy)
 */
export const INTERNAL_AUTH_DOMAIN = "lophoc.internal";

export function usernameToInternalEmail(username: string): string {
  const clean = username.trim().toLowerCase();
  if (clean.includes("@")) {
    return clean;
  }
  return `${clean}@${INTERNAL_AUTH_DOMAIN}`;
}

export function internalEmailToUsername(email: string): string {
  if (!email) return "";
  if (email.endsWith(`@${INTERNAL_AUTH_DOMAIN}`)) {
    return email.replace(`@${INTERNAL_AUTH_DOMAIN}`, "");
  }
  return email;
}
