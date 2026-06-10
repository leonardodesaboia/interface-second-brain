import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";
import "./globals.css";

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "JARVIS // Second Brain",
  description: "Interface visual e inteligente para o vault Obsidian",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${jetbrains.variable} h-full antialiased`}>
      <body className="scanlines min-h-screen bg-bg text-neon font-mono">
        {children}
      </body>
    </html>
  );
}
