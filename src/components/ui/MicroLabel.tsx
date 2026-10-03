import React from "react";

interface MicroLabelProps {
  children: React.ReactNode;
  className?: string;
  dotColor?: "orange" | "lime" | "dark" | "gray";
}

export const MicroLabel: React.FC<MicroLabelProps> = ({
  children,
  className = "",
  dotColor = "gray",
}) => {
  const dotColorClasses = {
    orange: "text-accent-orange",
    lime: "text-accent-lime",
    dark: "text-ink",
    gray: "text-ink-muted",
  };

  return (
    <p
      className={`font-mono text-[11px] uppercase tracking-widest text-ink-secondary inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}
    >
      <span className={`${dotColorClasses[dotColor]} shrink-0`}>●</span>
      <span className="truncate">{children}</span>
    </p>
  );
};
