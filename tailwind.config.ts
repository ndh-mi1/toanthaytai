import type { Config } from "tailwindcss";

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
          DEFAULT: "#F4F1EA",
          cream: "#FAF8F5",
          white: "#FFFFFF",
          muted: "#EAE6DC",
        },
        ink: {
          DEFAULT: "#111111",
          secondary: "#525250",
          muted: "#85837E",
          inverse: "#FAF8F5",
        },
        accent: {
          lime: "#D4FF00",
          orange: "#FA6705",
          lavender: "#C4B5FD",
        },
        border: {
          dark: "#111111",
          subtle: "#D6D1C4",
          dashed: "#85837E",
        },
        status: {
          live: "#FA6705",
          present: "#D4FF00",
          absent: "#111111",
          warning: "#FFB800",
        },
      },
      fontFamily: {
        display: ["var(--font-bricolage)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains)", "monospace"],
      },
      spacing: {
        bento: "14px",
      },
      borderRadius: {
        "card-lg": "24px",
        "card-md": "16px",
        "card-sm": "12px",
        pill: "9999px",
      },
      boxShadow: {
        "retro-offset": "2px 2px 0px #111111",
      },
    },
  },
  plugins: [],
};

export default config;
