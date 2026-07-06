import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "颜值打分 · 择偶定位",
  description: "AI 颜值评分 + 择偶上下限定位",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-[#FDF9F3] antialiased">
        {children}
      </body>
    </html>
  );
}
