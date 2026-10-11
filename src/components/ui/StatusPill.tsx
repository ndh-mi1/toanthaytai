import React from "react";

interface StatusPillProps {
  children: React.ReactNode;
  variant?: "live" | "lime" | "dark" | "paper" | "lavender" | "orange" | "neutral" | "success" | "warning" | "danger";
  className?: string;
}

export const StatusPill: React.FC<StatusPillProps> = ({
  children,
  variant = "lavender",
  className = "",
}) => {
  const variantClasses: Record<string, string> = {
    live: "bg-indigo text-white border-indigo",
    orange: "bg-indigo text-white border-indigo",
    lime: "bg-halo/20 text-indigo border-halo/40",
    success: "bg-success-soft text-success border-success/30",
    warning: "bg-warning-soft text-warning border-warning/30",
    danger: "bg-danger-soft text-danger border-danger/30",
    dark: "bg-ink text-paper border-ink",
    paper: "bg-veil text-ink border-border",
    neutral: "bg-veil text-ink border-border",
    lavender: "bg-veil text-indigo border-border",
  };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap px-3 py-1 rounded-pill text-[11px] font-mono font-bold border uppercase tracking-wider ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
};
