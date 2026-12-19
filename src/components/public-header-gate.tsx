"use client";

import { usePathname } from "next/navigation";

const PUBLIC_EVENT_SUBROUTES = ["/leaderboard", "/bracket/view"];

/** Hides the public top navbar on authenticated panitia sidebar routes. */
export function PublicHeaderGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isEventDetail = /^\/events\/(?!new(?:\/|$))[^/]+/.test(pathname);
  const isPublicLeaderboard =
    isEventDetail &&
    PUBLIC_EVENT_SUBROUTES.some((suffix) => pathname.endsWith(suffix));

  if (isEventDetail && !isPublicLeaderboard) {
    return null;
  }

  return <>{children}</>;
}
