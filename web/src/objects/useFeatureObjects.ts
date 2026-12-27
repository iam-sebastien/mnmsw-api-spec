import { useEffect, useState } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { slowConnection, useReducedMotion, webglAvailable } from "@/hooks/useMotion";

/** The width from which a row has room for an object beside its words (below it the ledger stacks, and has none). */
export const OBJECT_QUERY = "(min-width: 701px)";

/**
 * Whether the ledger's rows get a small turning object, and the hand-off to the code that draws them. The objects need a graphics
 * context, so there are none on a phone, on a slow connection, with Save-Data on, or where the browser cannot draw them; the
 * ledger is a complete page without them. The drawing code (and three, if no other section has fetched it) is loaded only
 * when they are wanted, and is put away when the page is left or the browser takes the graphics context.
 */
export function useFeatureObjects() {
  const wide = useMediaQuery(OBJECT_QUERY);
  const reduced = useReducedMotion();
  const [capable] = useState(() => !slowConnection() && webglAvailable());
  const [lost, setLost] = useState(false);
  const [list, setList] = useState<HTMLUListElement | null>(null);
  const on = capable && wide && !lost;

  useEffect(() => {
    if (!on || !list) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;
    import("./stage")
      .then(({ mountStage }) => {
        if (cancelled) return;
        try {
          dispose = mountStage(list, { reduced, onLost: () => setLost(true) });
        } catch {
          setLost(true);
        }
      })
      .catch(() => {
        if (!cancelled) setLost(true);
      });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [on, list, reduced]);

  return { on, listRef: setList };
}
