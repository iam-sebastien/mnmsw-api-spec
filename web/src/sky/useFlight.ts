import { useLayoutEffect, useRef } from "react";
import { createEaser } from "./ease";
import { EYE, FADED, flightLook } from "./flight";
import { setSky } from "./store";

/** Where the stage's layers of words are told apart from the rest of the page. */
export const LAYER = { hero: "hero", beyond: "beyond", cue: "cue" } as const;

function place(layer: HTMLElement | null, opacity: number, shift: number, depth: number, axis: "x" | "y") {
  if (!layer) return;
  layer.style.opacity = opacity.toFixed(3);
  // `perspective()` is in the transform itself, so no ancestor takes on a containing block or a stacking context for it.
  const move = axis === "x" ? `${shift.toFixed(1)}px, 0` : `0, ${shift.toFixed(1)}px`;
  layer.style.transform = `perspective(${EYE}px) translate3d(${move}, ${depth.toFixed(1)}px)`;
  // Once a layer has faded out it leaves the tab order and the reading order, so nothing invisible can take focus.
  layer.style.visibility = opacity < FADED ? "hidden" : "visible";
}

/**
 * Turns scrolling through the stage into the flight. On every scroll it reads where the stage is (one measurement), tells
 * the sky how far the camera has gone, and moves the layers of words (and the hint to scroll) directly. No React state changes and no custom
 * property is written (an inherited one would restyle every element under it on every scroll), so a scroll never
 * re-renders the page.
 *
 * With a mouse or trackpad the stage's position is eased (sky/ease.ts) before anything is drawn from it, so a wheel's steps
 * become one glide and everything on the stage (the camera, the words, the header's switch) stays in step with the others.
 * The page itself still scrolls natively. On a touch screen, which has its own momentum, the position is used as it comes.
 *
 * `html[data-flight]` is what the stylesheet keys on: "wall" while the header is bare ink on the cabin wall, "bar" once it
 * is the site's own bar (sky/flight.css). Returns the ref to put on the stage.
 */
export function useFlight(enabled: boolean) {
  const stage = useRef<HTMLDivElement>(null);

  // Layout effect, so the first paint already has the bare header instead of a dark bar that then fades.
  useLayoutEffect(() => {
    const element = stage.current;
    if (!enabled || !element) return;
    const root = document.documentElement;
    const hero = element.querySelector<HTMLElement>(`[data-layer="${LAYER.hero}"]`);
    const beyond = element.querySelector<HTMLElement>(`[data-layer="${LAYER.beyond}"]`);
    const cue = element.querySelector<HTMLElement>(`[data-layer="${LAYER.cue}"]`);
    const header = document.querySelector<HTMLElement>(".site-header");

    // The sticky header takes room above the page; the stage is drawn up under it, so the pinned screen is exactly the
    // window's height at the top and the flight starts with the first scroll.
    const tuck = () => {
      element.style.marginTop = `-${header?.offsetHeight ?? 0}px`;
    };

    let height = 0;
    let viewport = 0;

    /** Draws the flight with the stage's top at `top`: the eased position, not necessarily where the page is. */
    const draw = (top: number) => {
      const look = flightLook(top, height, viewport);
      setSky({ progress: look.progress, dim: look.dim, drift: look.drift });
      place(hero, look.hero, look.heroShift, look.heroDepth, "x");
      place(beyond, look.beyond, look.beyondShift, look.beyondDepth, "y");
      place(cue, look.cue, 0, 0, "y");
      const mode = look.bar ? "bar" : "wall";
      if (root.dataset.flight !== mode) root.dataset.flight = mode;
    };
    // A pixel of the stage is a thousandth of the flight: closer than that is not worth another frame of the shader.
    const easer = createEaser(draw, { epsilon: 1 });

    const update = (jump: boolean) => {
      const box = element.getBoundingClientRect();
      height = box.height;
      viewport = window.innerHeight;
      easer.to(box.top, jump);
    };
    const scroll = () => update(false);
    const resize = () => {
      tuck();
      update(true);
    };

    resize();
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", resize);
    return () => {
      easer.stop();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", resize);
      element.style.marginTop = "";
      delete root.dataset.flight;
      setSky({ progress: 1, dim: 1, drift: 0 });
    };
  }, [enabled]);

  return stage;
}
