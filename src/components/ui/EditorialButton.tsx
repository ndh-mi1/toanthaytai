import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface EditorialButtonProps {
  children: React.ReactNode;
  href?: string;
  onClick?: () => void;
  variant?: "primary" | "dark" | "outline";
  className?: string;
  showArrow?: boolean;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
}

export const EditorialButton: React.FC<EditorialButtonProps> = ({
  children,
  href,
  onClick,
  variant = "primary",
  className = "",
  showArrow = true,
  type = "button",
  disabled = false,
}) => {
  const baseClasses = `group inline-flex items-center justify-between gap-3 font-sans font-semibold text-sm pl-5 pr-2 py-2 rounded-pill border border-ink transition-all duration-150 ${
    disabled ? "opacity-60 cursor-not-allowed pointer-events-none" : "active:scale-[0.98]"
  }`;

  const variantStyles = {
    primary: {
      container: "bg-accent-lime hover:bg-[#c6f000] text-ink",
      arrowCircle: "bg-ink text-accent-lime",
    },
    dark: {
      container: "bg-ink hover:bg-[#222222] text-paper-cream",
      arrowCircle: "bg-accent-lime text-ink",
    },
    outline: {
      container: "bg-paper-white hover:bg-paper-cream text-ink",
      arrowCircle: "bg-ink text-paper-white",
    },
  };

  const style = variantStyles[variant];

  const content = (
    <>
      <span className="leading-none whitespace-nowrap">{children}</span>
      {showArrow && (
        <span
          className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform duration-150 group-hover:translate-x-0.5 shrink-0 ${style.arrowCircle}`}
        >
          <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
        </span>
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={`${baseClasses} ${style.container} ${className}`}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseClasses} ${style.container} ${className}`}
    >
      {content}
    </button>
  );
};
