import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { PublicHeaderGate } from "@/components/public-header-gate";
import { SiteHeader } from "@/components/site-header";
import { cn } from "@/lib/utils";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Pointku — Platform Penilaian Lomba Modular",
  description:
    "Platform penilaian lomba modular ala Odoo dengan model pay-per-event (à la carte).",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={cn("font-sans", plusJakartaSans.variable)}>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <PublicHeaderGate>
          <SiteHeader />
        </PublicHeaderGate>
        {children}
      </body>
    </html>
  );
}
