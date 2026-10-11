import React from "react";

interface StripedGaugeProps {
  label: string;
  percentage: number;
  subtext?: string;
  variant?: "lime" | "orange" | "indigo" | "royal";
  className?: string;
}

export const StripedGauge: React.FC<StripedGaugeProps> = ({
  label,
  percentage,
  subtext,
  variant = "indigo",
  className = "",
}) => {
  const clamped = Math.min(100, Math.max(0, percentage));
  const stripeClass =
    variant === "orange" || variant === "royal"
      ? "bg-striped-royal"
      : "bg-striped-indigo";

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs uppercase tracking-wider text-muted">
          {label}
        </span>
        <span className="font-display font-extrabold text-lg text-ink tabular-nums">
          {clamped}%
        </span>
      </div>

      <div className="w-full bg-veil border border-border rounded-pill h-3 p-0.5 overflow-hidden">
        <div
          className={`h-full rounded-pill transition-all duration-300 ${stripeClass}`}
          style={{ width: `${clamped}%` }}
        />
      </div>

      {subtext && (
        <div className="flex items-center justify-between text-[11px] font-mono text-muted">
          <span>{subtext}</span>
          <span className="text-indigo font-bold">● LIVE</span>
        </div>
      )}
    </div>
  );
};
