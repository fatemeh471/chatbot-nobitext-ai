import type { Metadata } from "next";
import { Vazirmatn } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const vazirmatn = Vazirmatn({
  variable: "--font-vazirmatn",
  subsets: ["arabic", "latin"],
});

export const metadata: Metadata = {
  title: "دستیار نوبیتکس",
  description: "پرسش از بازار و قوانین نوبیتکس، با داده زنده و حافظه",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`${vazirmatn.variable} h-full antialiased`}
    >
      <body
        className="flex min-h-full flex-col font-sans"
        style={{ fontFamily: "var(--font-vazirmatn), Tahoma, sans-serif" }}
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
