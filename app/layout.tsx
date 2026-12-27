import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "よりあい | オフ会会計",
  description: "会費・立替精算・Eチケットをひとつに。",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="antialiased">{children}</body>
    </html>
  );
}
