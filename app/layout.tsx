import type { Metadata } from "next";
import "./globals.css";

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
    <html lang="pt-BR" className="h-full antialiased">
      <body className="scanlines min-h-screen bg-bg text-neon font-mono">
        {children}
      </body>
    </html>
  );
}
