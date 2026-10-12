import type { Metadata, Viewport } from "next";
import "@/styles/fonts.css";
import "./globals.css";
import "katex/dist/katex.min.css";

export const metadata: Metadata = {
  title: "Lớp Toán Thầy Tài · Xuất phát sớm – dẫn đầu",
  description:
    "Xuất phát sớm – nắm chắc lợi thế để dẫn đầu. Toán 10 · 11 · 12, chuyên sâu HSA (ĐGNL). Đồng Sậy - Đan Phượng. Hotline/Zalo 096 122 36 80.",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/logo.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/logo.svg", type: "image/svg+xml" }],
    shortcut: "/icon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Lớp Toán Thầy Tài",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#f7f6f2",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className="scroll-smooth">
      <body className="min-h-screen bg-paper text-ink font-sans antialiased selection:bg-veil selection:text-ink">
        {children}
      </body>
    </html>
  );
}
