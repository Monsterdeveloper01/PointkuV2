"use client";

import { usePathname } from "next/navigation";

const PUBLIC_EVENT_SUBROUTES = ["/leaderboard", "/bracket/view"];

/** Hides the public top navbar on panitia sidebar routes and dedicated judge portal routes. */
export function PublicHeaderGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (
    pathname === "/juri" ||
    pathname.startsWith("/juri/") ||
    pathname === "/tiket" ||
    pathname.startsWith("/tiket/") ||
    pathname === "/pk-ops-9f4k2m7q" ||
    pathname.startsWith("/pk-ops-9f4k2m7q/")
  ) {
    return null;
  }

  const isEventDetail = /^\/events\/(?!new(?:\/|$))[^/]+/.test(pathname);
  const isPublicLeaderboard =
    isEventDetail &&
    PUBLIC_EVENT_SUBROUTES.some((suffix) => pathname.endsWith(suffix));

  if (isEventDetail && !isPublicLeaderboard) {
    return null;
  }

  return <>{children}</>;
}
