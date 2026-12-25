import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { brand } from "@/config/brand";
import { bootScript } from "@/lib/boot-script";
import { Splash } from "@/components/Splash";
import { ResetLinkCatcher } from "@/components/ResetLinkCatcher";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: brand.appName,
  description: brand.description,
  applicationName: brand.appName,
  appleWebApp: { capable: true, title: brand.appName, statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The boot script sets data-theme and data-splash-seen before React loads,
    // so React is told not to warn about those two attributes.
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        <ResetLinkCatcher />
        <Splash />
        {children}
      </body>
    </html>
  );
}
