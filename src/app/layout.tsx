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

const SITE_URL = "https://pointku.my.id";
const DEFAULT_TITLE = "Pointku — Aplikasi Penilaian Lomba Paskibra, LKBB & Turnamen";
const DEFAULT_DESCRIPTION =
  "Platform penilaian lomba modular untuk Paskibra/LKBB, sekolah, dan turnamen: rubrik & bobot kustom, pengurangan nilai/penalti terpisah, Live Leaderboard proyektor, Berita Acara A4 otomatis, dan bagan bracket sistem gugur.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: "%s | Pointku",
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: "Pointku",
  keywords: [
    "aplikasi penilaian lomba",
    "penilaian paskibra",
    "penilaian LKBB",
    "rubrik penilaian lomba",
    "live leaderboard lomba",
    "berita acara lomba otomatis",
    "bracket turnamen sistem gugur",
    "software juri lomba",
    "pengurangan nilai penalti lomba",
  ],
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/brand/icon-favicon.png", type: "image/png" },
    ],
    shortcut: "/brand/icon-favicon.png",
    apple: "/brand/icon-favicon.png",
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: SITE_URL,
    siteName: "Pointku",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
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
