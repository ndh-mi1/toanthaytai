import React from "react";

interface MicroLabelProps {
  children: React.ReactNode;
  className?: string;
  dotColor?: "orange" | "lime" | "dark" | "gray" | "indigo" | "halo";
}

export const MicroLabel: React.FC<MicroLabelProps> = ({
  children,
  className = "",
  dotColor = "gray",
}) => {
  const dotColorClasses = {
    orange: "text-indigo",
    indigo: "text-indigo",
    lime: "text-halo",
    halo: "text-halo",
    dark: "text-ink",
    gray: "text-muted",
  };

  return (
    <p
      className={`font-mono text-[11px] uppercase tracking-[0.12em] text-muted inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}
    >
      <span className={`${dotColorClasses[dotColor]} shrink-0`} aria-hidden>
        ●
      </span>
      <span className="truncate">{children}</span>
    </p>
  );
};
