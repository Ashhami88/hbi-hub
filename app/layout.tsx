import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "HBI Hub", description: "One hub for pros, owners, tenants and agents" };
export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />
      </head>
      <body>{children}</body>
    </html>
  );
}
