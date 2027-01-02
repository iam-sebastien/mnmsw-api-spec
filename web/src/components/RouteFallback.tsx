import type { ReactNode } from "react";

/**
 * What a page shows while its code is still on the way ("Loading…", "Opening <book>…"). It is a status message, and it marks itself
 * with `data-route-loading` so the foot of the page (styles/navigation.css) waits until the page has arrived: a footer drawn under a
 * one-line message sits near the top of the window and is pushed out of it when the page mounts, which is a layout shift
 * (measured at 0.67 on /study and /progress before this).
 */
export function RouteFallback({ children, className = "pf shell" }: { children: ReactNode; className?: string }) {
  return (
    <main className={className} role="status" data-route-loading="">
      {children}
    </main>
  );
}
