/**
 * Helpers cho Bàn điều khiển ca (Class Command Board)
 */

/** Chuẩn hóa chuỗi lịch (Thứ 7 / T7 / CN …) → tập mã ngày JS (0=CN … 6=T7) */
export function parseScheduleDayTokens(scheduleDay: string | null | undefined): number[] {
  if (!scheduleDay || !scheduleDay.trim()) return [];
  const raw = scheduleDay
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

  const days = new Set<number>();
  const push = (d: number) => days.add(d);

  // Chủ nhật
  if (/\b(chu\s*nhat|cn|sunday|sun)\b/.test(raw) || /\bcn\b/.test(raw)) {
    push(0);
  }

  // Thứ 2–7 và T2–T7
  const map: Record<string, number> = {
    "2": 1,
    "3": 2,
    "4": 3,
    "5": 4,
    "6": 5,
    "7": 6,
  };

  for (const [token, dow] of Object.entries(map)) {
    const re = new RegExp(`(?:thu|t)\\s*${token}\\b`);
    if (re.test(raw)) push(dow);
  }

  return Array.from(days);
}

export function isScheduleToday(scheduleDay: string | null | undefined, now = new Date()): boolean {
  const tokens = parseScheduleDayTokens(scheduleDay);
  if (tokens.length === 0) return false;
  return tokens.includes(now.getDay());
}

export function normalizeStudentCode(code: string | null | undefined): string | null {
  if (!code) return null;
  const trimmed = code.trim().toUpperCase().replace(/\s+/g, "");
  return trimmed || null;
}

/** Xuất CSV đơn giản (mã HS, họ tên) */
export function buildRosterCsv(
  className: string,
  students: { student_code?: string | null; full_name: string }[]
): string {
  const header = "Mã HS,Họ và tên";
  const rows = students.map((s) => {
    const code = (s.student_code || "").replace(/"/g, '""');
    const name = (s.full_name || "").replace(/"/g, '""');
    return `"${code}","${name}"`;
  });
  return `\uFEFF${header}\n${rows.join("\n")}\n# ${className}`;
}

export function downloadTextFile(filename: string, content: string, mime = "text/csv;charset=utf-8") {
  if (typeof window === "undefined") return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
