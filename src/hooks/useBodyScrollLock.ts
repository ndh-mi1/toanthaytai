"use client";

import { useEffect } from "react";

/** Khóa cuộn body khi modal/overlay mở. */
export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous || "unset";
    };
  }, [locked]);
}
