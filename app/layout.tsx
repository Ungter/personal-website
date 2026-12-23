import type { Metadata, Viewport } from "next";
import { Libre_Caslon_Condensed } from "next/font/google";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const display = localFont({ src: "./fonts/ShaDisplay-Regular.woff2", variable: "--font-display", display: "swap" });
const text = Libre_Caslon_Condensed({ subsets: ["latin"], variable: "--font-text", display: "swap", adjustFontFallback: false });

export const metadata: Metadata = {
  title: "Qianhe (Ted) Sha",
  description: "Qianhe (Ted) Sha post-trains language models and builds DeFi protocols. Computer Science at Virginia Tech.",
};

export const viewport: Viewport = { themeColor: "#ECEAE6" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable}`}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
