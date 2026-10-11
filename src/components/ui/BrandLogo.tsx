import React from "react";
import Link from "next/link";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  showText?: boolean;
  tagline?: string;
  href?: string;
  className?: string;
  textClassName?: string;
  interactive?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = "md",
  showText = false,
  tagline,
  href,
  className = "",
  textClassName = "",
  interactive = true,
}) => {
  const sizeMap = {
    sm: "w-8 h-8",
    md: "w-10 h-10",
    lg: "w-12 h-12",
    xl: "w-16 h-16",
  };

  const titleSizeMap = {
    sm: "text-base",
    md: "text-lg",
    lg: "text-xl sm:text-2xl",
    xl: "text-3xl",
  };

  const iconElement = (
    <div
      className={`${sizeMap[size]} relative shrink-0 rounded-[10px] bg-gradient-to-br from-indigo to-royal border border-ink/20 shadow-editorial flex items-center justify-center p-1.5 overflow-hidden ${
        interactive ? "transition-transform duration-200 group-hover:-rotate-3" : ""
      } ${className}`}
    >
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <path
          d="M 12 50 L 88 50 M 48 12 L 48 88"
          stroke="rgba(255, 255, 255, 0.22)"
          strokeWidth="2"
          strokeDasharray="4 4"
        />
        <path
          d="M 48 26 L 48 74"
          stroke="#FFFFFF"
          strokeWidth="11"
          strokeLinecap="round"
        />
        <path
          d="M 27 26 L 69 26 L 43 50 L 69 74 L 27 74"
          stroke="#FFFFFF"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx="73"
          cy="22"
          r="6.5"
          fill="#8B70F0"
          stroke="#19182C"
          strokeWidth="3"
        />
      </svg>
    </div>
  );

  const content = (
    <div className={`flex items-center gap-3 ${interactive ? "group" : ""}`}>
      {iconElement}
      {showText && (
        <div className={`min-w-0 ${textClassName}`}>
          <span
            className={`font-display font-black tracking-tight text-ink block leading-tight truncate ${titleSizeMap[size]} ${
              interactive ? "group-hover:text-indigo transition-colors" : ""
            }`}
          >
            Lớp Toán Thầy Tài
          </span>
          {tagline !== undefined ? (
            tagline ? (
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted block mt-0.5 truncate">
                {tagline}
              </span>
            ) : null
          ) : (
            <span className="font-mono text-[10px] uppercase tracking-wider text-muted block mt-0.5 truncate">
              Toán 10 · 11 · 12 · ĐGNL
            </span>
          )}
        </div>
      )}
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="inline-flex items-center min-w-0">
        {content}
      </Link>
    );
  }

  return content;
};

export default BrandLogo;
