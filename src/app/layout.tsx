import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Playpen_Sans_Thai, Prompt } from "next/font/google";
import "./globals.css";

// Playful rounded Thai display font for zoo headings, badges, and buttons
const playpenThai = Playpen_Sans_Thai({
  variable: "--font-zoo",
  subsets: ["thai", "latin"],
  weight: ["500", "600", "700", "800"],
});

// Brand guideline fallback for DB Heavent (clean body text & forms)
const prompt = Prompt({
  variable: "--font-body",
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["500", "700"],
});

export const metadata: Metadata = {
  title: "Zoo Costume Award — บริษัท อิน โกลบ แลบบอราทอรี จำกัด",
  description: "ระบบโหวตการแต่งกายธีมสวนสัตว์ งานเลี้ยงปีใหม่ บริษัท อิน โกลบ แลบบอราทอรี จำกัด",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#E3F3FF",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="th"
      className={`${playpenThai.variable} ${prompt.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full overflow-x-hidden bg-[#EEF7FF] text-[#0B2A52] font-sans selection:bg-[#01428D]/15 selection:text-[#01428D]">
        {children}
      </body>
    </html>
  );
}
