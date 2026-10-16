"use client";

import { useEffect, useState } from "react";

/**
 * Ép re-render mỗi `intervalMs` khi `enabled` — dùng cho đồng hồ đếm ngược
 * (điểm danh, deadline…) vì Date.now() không tự kích React cập nhật UI.
 */
export function useNowTick(enabled: boolean, intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [enabled, intervalMs]);

  return now;
}
