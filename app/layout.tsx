import type { Metadata } from "next";
import { Analytics } from '@vercel/analytics/next';
import "./globals.css";

export const metadata: Metadata = {
  title: "Vakta — Speak daily, improve daily",
  description:
    "Tactile daily speaking & screen-recording studio powered by Sarvam AI. Practice explaining concepts, get instant acoustic + AI coaching.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="paper-grain-bg min-h-screen antialiased selection:bg-[#E09F3E]/30">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
