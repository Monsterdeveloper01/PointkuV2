import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pilih Modul",
  robots: { index: false, follow: false },
};

export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
