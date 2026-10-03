import React from "react";

interface StatusPillProps {
  children: React.ReactNode;
  variant?: "live" | "lime" | "dark" | "paper" | "lavender" | "orange" | "neutral";
  className?: string;
}

export const StatusPill: React.FC<StatusPillProps> = ({
  children,
  variant = "lime",
  className = "",
}) => {
  const variantClasses: Record<string, string> = {
    live: "bg-accent-orange text-paper-cream border-ink",
    orange: "bg-accent-orange text-paper-cream border-ink",
    lime: "bg-accent-lime text-ink border-ink",
    dark: "bg-ink text-paper-cream border-ink",
    paper: "bg-paper-cream text-ink border-ink",
    neutral: "bg-paper-cream text-ink border-ink",
    lavender: "bg-accent-lavender text-ink border-ink",
  };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap px-3 py-1 rounded-pill text-[11px] font-mono font-bold border border-ink uppercase tracking-wider ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
};
