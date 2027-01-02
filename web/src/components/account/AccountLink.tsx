import { useState, type MouseEvent, type ReactNode } from "react";
import { SIGN_IN_PATH, SIGN_UP_PATH, accountHref } from "@/account/links";
import { nextOfLink, startAccountPage, warmProvider, type Way } from "@/account/start";
import { go } from "@/library/navigate";

interface Props {
  way: Way;
  className?: string;
  /** For the link's own page: "page" on /signin and /signup. */
  current?: "page";
  children: ReactNode;
}

/**
 * A link to /signin or /signup that, with a plain click, goes straight to the provider's page: no site page in between and no second
 * button to press. Everything else (a new tab, a modified click, a browser with no script, a provider that could not be reached) uses the
 * link's own address, which is the site's page that does the same and says what is wrong when it cannot. The link says it is busy for
 * the moment the provider takes to be asked.
 */
export function AccountLink({ way, className, current, children }: Props) {
  const [busy, setBusy] = useState(false);
  const href = accountHref(way === "signin" ? SIGN_IN_PATH : SIGN_UP_PATH);

  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    void startAccountPage(way, nextOfLink(href)).then((started) => {
      if (!started) {
        setBusy(false);
        go(href);
      }
    });
  };

  return (
    <a className={className} href={href} aria-current={current} aria-busy={busy || undefined} onClick={open}
      onPointerEnter={warmProvider} onFocus={warmProvider} onTouchStart={warmProvider}>
      {children}
    </a>
  );
}
