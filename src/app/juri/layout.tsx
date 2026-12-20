import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Portal Juri",
  robots: { index: false, follow: false },
};

export default function JudgePortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
