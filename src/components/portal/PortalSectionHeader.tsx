"use client";

import React from "react";
import { MicroLabel } from "@/components/ui/MicroLabel";

interface PortalSectionHeaderProps {
  label?: string;
  title: string;
  description?: string;
  dotColor?: "orange" | "lime" | "indigo" | "halo" | "dark" | "gray";
  actions?: React.ReactNode;
}

/** Banner section nhẹ cho cổng học sinh (mirror AdminSectionHeader). */
export function PortalSectionHeader({
  label,
  title,
  description,
  dotColor = "indigo",
  actions,
}: PortalSectionHeaderProps) {
  return (
    <div className="p-5 sm:p-6 rounded-card-lg bg-paper-white border border-border relative overflow-hidden mb-4">
      <div className="absolute top-0 right-0 w-28 h-28 bg-halo/15 rounded-full blur-2xl pointer-events-none" />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
        <div className="space-y-1.5 min-w-0">
          {label ? <MicroLabel dotColor={dotColor}>{label}</MicroLabel> : null}
          <h2 className="font-display font-black text-xl sm:text-2xl md:text-3xl text-ink tracking-tight">
            {title}
          </h2>
          {description && (
            <p className="font-sans text-sm text-ink-secondary max-w-xl leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
        )}
      </div>
    </div>
  );
}
