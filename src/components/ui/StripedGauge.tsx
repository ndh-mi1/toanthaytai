import React from "react";

interface StripedGaugeProps {
  label: string;
  percentage: number;
  subtext?: string;
  variant?: "lime" | "orange";
  className?: string;
}

export const StripedGauge: React.FC<StripedGaugeProps> = ({
  label,
  percentage,
  subtext,
  variant = "lime",
  className = "",
}) => {
  const clamped = Math.min(100, Math.max(0, percentage));

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs uppercase tracking-wider text-ink-secondary">
          {label}
        </span>
        <span className="font-display font-extrabold text-lg text-ink">
          {clamped}%
        </span>
      </div>

      <div className="w-full bg-paper-cream border border-ink rounded-pill h-4 p-0.5 overflow-hidden">
        <div
          className={`h-full rounded-pill transition-all duration-300 ${
            variant === "lime" ? "bg-striped-lime" : "bg-striped-orange"
          }`}
          style={{ width: `${clamped}%` }}
        />
      </div>

      {subtext && (
        <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
          <span>{subtext}</span>
          <span className="text-accent-orange font-bold">● LIVE</span>
        </div>
      )}
    </div>
  );
};
