import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Vakta — Speak daily, improve daily",
  description:
    "Tactile daily speaking & coaching studio powered by Sarvam AI. Pick your coach, read aloud for your audience, and get instant spoken feedback.",
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('vakta_theme');
    var theme = saved === 'dark' || saved === 'light'
      ? saved
      : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'dark') document.documentElement.classList.add('dark');
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="paper-grain-bg min-h-screen antialiased selection:bg-[#E09F3E]/30 transition-colors duration-300">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
