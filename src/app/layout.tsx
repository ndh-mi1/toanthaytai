import type { Metadata } from "next";
import { Bricolage_Grotesque, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import "katex/dist/katex.min.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin", "vietnamese"],
  variable: "--font-bricolage",
  display: "swap",
  weight: ["700", "800"],
});

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
  weight: ["400", "500", "600"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  variable: "--font-jetbrains",
  display: "swap",
  weight: ["500", "700"],
});

export const metadata: Metadata = {
  title: "Lớp Toán Thầy Tài · Xuất phát sớm – dẫn đầu",
  description:
    "Xuất phát sớm – nắm chắc lợi thế để dẫn đầu. Toán 10 · 11 · 12, chuyên sâu HSA (ĐGNL). Đồng Sậy - Đan Phượng. Hotline/Zalo 096 122 36 80.",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/logo.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/logo.svg", type: "image/svg+xml" },
    ],
    shortcut: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${bricolage.variable} ${inter.variable} ${jetbrainsMono.variable} scroll-smooth`}
    >
      {/* inter.className gắn trực tiếp để tránh localhost fallback system-ui khi CSS var lỗi cache */}
      <body
        className={`${inter.className} min-h-screen bg-paper text-ink font-sans antialiased selection:bg-veil selection:text-ink`}
      >
        {children}
      </body>
    </html>
  );
}
