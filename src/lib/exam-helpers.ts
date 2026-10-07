/**
 * Helper Kiểm tra trên lớp (Tuần 6 — ADR-04)
 */

/** Gia hạn độ trễ mạng khi nộp bài (ms) */
export const EXAM_NETWORK_GRACE_MS = 30_000;

export function getExamCountdown(deadlineAtIso: string): {
  remainingMs: number;
  isExpired: boolean;
  displayText: string;
} {
  const remainingMs = new Date(deadlineAtIso).getTime() - Date.now();
  if (remainingMs <= 0) {
    return { remainingMs: 0, isExpired: true, displayText: "00:00" };
  }

  const totalSec = Math.floor(remainingMs / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");

  return {
    remainingMs,
    isExpired: false,
    displayText: h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`,
  };
}

export function isWithinExamSubmitWindow(deadlineAtIso: string, nowMs = Date.now()): boolean {
  return nowMs <= new Date(deadlineAtIso).getTime() + EXAM_NETWORK_GRACE_MS;
}

export function answersToArray(raw: unknown): any[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object" && Array.isArray((raw as any).answers)) {
    return (raw as any).answers;
  }
  if (raw && typeof raw === "object") {
    return Object.values(raw as Record<string, unknown>).filter(
      (v) => v && typeof v === "object" && "question_id" in (v as object)
    );
  }
  return [];
}
