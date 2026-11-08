"use client";

import React from "react";
import { MicroLabel } from "@/components/ui/MicroLabel";

interface AdminSectionHeaderProps {
  label: string;
  title: string;
  description?: string;
  dotColor?: "orange" | "lime" | "indigo" | "halo" | "dark" | "gray";
  actions?: React.ReactNode;
}

/**
 * Banner hero thống nhất cho mọi tab Admin (Lớp, BTVN, Exam, Video…).
 */
export function AdminSectionHeader({
  label,
  title,
  description,
  dotColor = "orange",
  actions,
}: AdminSectionHeaderProps) {
  return (
    <div className="p-6 sm:p-8 rounded-card-lg bg-paper-white border border-border relative overflow-hidden">
      <div className="absolute top-0 right-0 w-36 h-36 bg-halo/15 rounded-full blur-2xl pointer-events-none" />
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
        <div className="space-y-2 min-w-0">
          <MicroLabel dotColor={dotColor}>{label}</MicroLabel>
          <h1 className="font-display font-black text-2xl sm:text-4xl text-ink tracking-tight">
            {title}
          </h1>
          {description ? (
            <p className="font-sans text-sm text-ink-secondary max-w-xl leading-relaxed">
              {description}
            </p>
          ) : null}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
        )}
      </div>
    </div>
  );
}
