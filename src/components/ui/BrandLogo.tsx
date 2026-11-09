import React from "react";
import Link from "next/link";
import Image from "next/image";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  /** Giữ prop để tương thích — logo mới đã có chữ sẵn */
  showText?: boolean;
  tagline?: string;
  href?: string;
  className?: string;
  textClassName?: string;
  interactive?: boolean;
}

const SIZE = {
  sm: { box: "h-9 w-9 sm:h-10 sm:w-10", px: 40 },
  md: { box: "h-11 w-11 sm:h-12 sm:w-12", px: 48 },
  lg: { box: "h-14 w-14 sm:h-16 sm:w-16", px: 64 },
  xl: { box: "h-20 w-20 sm:h-24 sm:w-24", px: 96 },
} as const;

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = "md",
  showText = false,
  tagline,
  href,
  className = "",
  textClassName = "",
  interactive = true,
}) => {
  const s = SIZE[size];

  const iconElement = (
    <div
      className={`${s.box} relative shrink-0 overflow-hidden rounded-[10px] bg-paper-white border border-border shadow-editorial ${
        interactive
          ? "transition-transform duration-200 group-hover:-rotate-3"
          : ""
      } ${className}`}
    >
      <Image
        src="/logo.jpg"
        alt="Lớp Toán Thầy Tài"
        width={s.px}
        height={s.px}
        className="h-full w-full object-contain"
        priority={size === "lg" || size === "xl"}
      />
    </div>
  );

  const content = (
    <div className={`flex items-center gap-3 ${interactive ? "group" : ""}`}>
      {iconElement}
      {showText && (
        <div className={`min-w-0 ${textClassName}`}>
          <span
            className={`font-display font-black tracking-tight text-ink block leading-tight truncate ${
              size === "sm"
                ? "text-base"
                : size === "md"
                  ? "text-lg"
                  : size === "lg"
                    ? "text-xl sm:text-2xl"
                    : "text-3xl"
            } ${
              interactive
                ? "group-hover:text-indigo transition-colors"
                : ""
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
