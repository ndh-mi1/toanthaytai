import type { Config } from "tailwindcss";

/**
 * Design tokens — Premium Editorial (xem .agent/DESIGN.md).
 * Alias accent-orange / accent-lime giữ tên class cũ → map sang indigo / halo
 * để migrate UI hàng loạt mà không gãy className trên toàn repo.
 */
const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: "#FAF9FC",
          cream: "#EEE9FA",
          white: "#FFFFFF",
          muted: "#E4E0ED",
        },
        ink: {
          DEFAULT: "#19182C",
          secondary: "#77738B",
          muted: "#77738B",
          inverse: "#FAF9FC",
        },
        indigo: {
          DEFAULT: "#4826B8",
          soft: "#EEE9FA",
          hover: "#2F167D",
        },
        royal: "#2F167D",
        halo: "#8B70F0",
        veil: "#EEE9FA",
        muted: "#77738B",
        accent: {
          // Alias cũ → token mới (CTA / brand)
          lime: "#8B70F0",
          orange: "#4826B8",
          "orange-hover": "#2F167D",
          lavender: "#EEE9FA",
        },
        border: {
          DEFAULT: "#E4E0ED",
          dark: "#19182C",
          subtle: "#E4E0ED",
          dashed: "#77738B",
        },
        status: {
          live: "#4826B8",
          present: "#1F7A4D",
          absent: "#19182C",
          warning: "#B86A00",
          danger: "#C0392B",
          success: "#1F7A4D",
        },
        success: {
          DEFAULT: "#1F7A4D",
          soft: "#E6F5EE",
        },
        warning: {
          DEFAULT: "#B86A00",
          soft: "#FFF4E5",
        },
        danger: {
          DEFAULT: "#C0392B",
          soft: "#FDECEA",
        },
      },
      fontFamily: {
        display: [
          "var(--font-bricolage)",
          "Segoe UI",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        sans: [
          "var(--font-inter)",
          "Segoe UI",
          "system-ui",
          "sans-serif",
        ],
        mono: [
          "var(--font-jetbrains)",
          "ui-monospace",
          "Cascadia Code",
          "Consolas",
          "monospace",
        ],
      },
      spacing: {
        bento: "14px",
      },
      borderRadius: {
        "card-lg": "16px",
        "card-md": "10px",
        "card-sm": "6px",
        pill: "9999px",
      },
      boxShadow: {
        "retro-offset": "0 8px 24px rgb(25 24 44 / 8%)",
        editorial: "0 1px 2px rgb(25 24 44 / 6%)",
        "editorial-md": "0 8px 24px rgb(25 24 44 / 8%)",
      },
    },
  },
  plugins: [],
};

export default config;
