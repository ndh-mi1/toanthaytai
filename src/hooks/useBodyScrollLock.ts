"use client";

import { useEffect } from "react";

/** Đếm khóa lồng nhau — tránh để overflow:hidden sau khi đóng modal. */
let lockCount = 0;

/** Khóa cuộn body khi modal/overlay mở. */
export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;

    lockCount += 1;
    if (lockCount === 1) {
      document.body.style.overflow = "hidden";
    }

    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        document.body.style.overflow = "";
      }
    };
  }, [locked]);
}
