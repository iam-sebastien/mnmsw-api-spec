import { useLayoutEffect, useRef, useState } from "react";
import type { PageLayout } from "./layout";
import type { PageSource } from "./pageSource";
import "@/styles/books-reader.css";

/** The size a page is drawn at for a page of this width: stepped, so a window being resized does not draw every page again at each pixel. */
export function drawSize(pageW: number, ratio: number) {
  const width = Math.max(32, Math.ceil(pageW / 32) * 32);
  return { width, height: Math.round(width / ratio) };
}

/**
 * One page of a pictured book (a PDF's page or a picture), on the reader's paper: the page is drawn to a canvas of its own from the
 * source's cache, so the turning leaf can carry a copy of it while the open book shows the same page underneath. A page past the last
 * is blank paper. A turning copy is for the eye only, left out of what a screen reader reads.
 */
export function PictureSheet({ side, number, pages, label, source, layout, turning = false }: {
  side: "left" | "right";
  /** The page's number, from 1. */
  number: number;
  pages: number;
  /** What a screen reader says for the page, such as "Kubernetes Complete Notes, page 3 of 13". */
  label: string;
  source: PageSource;
  layout: PageLayout;
  turning?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState<{ number: number; failed: boolean } | null>(null);
  const blank = number > pages;
  const { width, height } = drawSize(layout.pageW, source.ratio);

  // Painted before the screen is, so a page that is already drawn never shows the one it replaced.
  useLayoutEffect(() => {
    const target = canvas.current;
    if (blank || !target) return;
    let live = true;
    const paint = (page: HTMLCanvasElement) => {
      if (!live) return;
      const context = target.getContext("2d");
      if (!context) return;
      if (target.width !== page.width || target.height !== page.height) {
        target.width = page.width;
        target.height = page.height;
      }
      context.drawImage(page, 0, 0);
      setDone({ number, failed: false });
    };
    const have = source.peek(number, width, height);
    if (have) paint(have);
    else source.render(number, width, height).then(paint, () => live && setDone({ number, failed: true }));
    return () => {
      live = false;
    };
  }, [blank, number, source, width, height]);

  const state = done?.number === number ? done : null;
  const waiting = state === null && source.peek(number, width, height) === undefined;
  return (
    <section
      className={`rdr-page rdr-page--${side}`}
      aria-label={side === "left" && !turning ? label : undefined}
      aria-hidden={side === "right" || turning ? true : undefined}
      style={{ width: layout.pageW, height: layout.pageH, left: side === "right" && !turning ? layout.pageW : 0 }}
    >
      {blank ? (
        <div className="rdr-blank" aria-hidden="true" />
      ) : (
        <>
          <canvas ref={canvas} className="rdr-picture" role={side === "left" && !turning ? "img" : undefined} aria-label={side === "left" && !turning ? label : undefined} />
          <i className="rdr-picture__shade" aria-hidden="true" />
          {waiting ? <span className="rdr-picture__note" role={turning ? undefined : "status"}>Drawing the page…</span> : null}
          {state?.failed ? <span className="rdr-picture__note" role={turning ? undefined : "alert"}>This page could not be drawn.</span> : null}
        </>
      )}
    </section>
  );
}
