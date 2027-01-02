import { useEffect, useState } from "react";
import { fetchGated, remember } from "@/account/gated";

/**
 * The addresses of the Explore environment services, by the service's id. They are not in the page's script: the server sends them to a
 * signed-in visitor (/api/environment/services, app/environment_api.py), and the page links each service when they arrive. An address is
 * used only if it is a plain https address; anything else from the server is left out, and that service is shown without a link.
 */
export type ServiceLinks = Readonly<Record<string, string>>;

function plain(address: unknown): address is string {
  if (typeof address !== "string") return false;
  try {
    const url = new URL(address);
    return url.protocol === "https:" && url.hostname !== "" && url.username === "" && url.password === "";
  } catch {
    return false;
  }
}

export function loadServiceLinks(): Promise<ServiceLinks> {
  return remember("environment:services", async () => {
    const list = await fetchGated<{ id?: unknown; href?: unknown }[]>("/api/environment/services");
    const links: Record<string, string> = {};
    for (const item of Array.isArray(list) ? list : []) if (typeof item?.id === "string" && plain(item.href)) links[item.id] = item.href;
    return links;
  });
}

/** `links` is nothing while they are being fetched and when they could not be (`failed`); a fetch that the server refused for lack of a sign-in brings the wall back instead (gated.ts). */
export function useServiceLinks(wanted: boolean): { links: ServiceLinks | null; failed: boolean } {
  const [state, setState] = useState<{ links: ServiceLinks | null; failed: boolean }>({ links: null, failed: false });
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    loadServiceLinks().then(
      (links) => live && setState({ links, failed: false }),
      () => live && setState({ links: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [wanted]);
  return state;
}
