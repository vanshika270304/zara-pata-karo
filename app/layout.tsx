import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Hanken_Grotesk } from "next/font/google";
import "./globals.css";

const latin = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-latin" });
const hindi = Anek_Devanagari({ subsets: ["devanagari"], variable: "--font-hindi" });

export const metadata: Metadata = {
  title: "Zara Pata Karo",
  description: "Number save hai. Ab sawaal bhi save karo. AI call karke ek saaf jawab laata hai.",
  robots: { index: false },
  appleWebApp: { capable: true, title: "Pata Karo" },
};
export const viewport: Viewport = { themeColor: "#F4F6F5", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi-Latn" className={`${latin.variable} ${hindi.variable}`}>
      <body>{children}</body>
    </html>
  );
}
