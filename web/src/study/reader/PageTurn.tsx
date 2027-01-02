import type { CSSProperties, ReactNode } from "react";
import { BOOK_ICONS } from "@/study/icons";
import type { PageLayout } from "./layout";
import "@/styles/study-reader-turn.css";

/** How long a page takes to turn, and the cover to open, in ms. The reader clears the leaf a moment after. */
export const TURN_MS = 780;
export const OPEN_MS = 1150;

/**
 * A page turning, drawn over the open book. The book under it is already on the new pages; the leaf carries the old ones away, or
 * brings the new ones in, so what the reader sees is a real leaf with a front and a back:
 *
 *   forward, two pages   the old right page lifts and swings over the spine; its back is the new left page
 *   backward, two pages  the old left page lifts and swings to the right; its back is the new right page
 *   forward, one page    the old page swings off to the left, edge-on, and the new one is under it
 *   backward, one page   the new page swings in from the left over the old one
 *
 * `under` is the old page on the side the leaf lands on, kept in place until the leaf covers it. Everything here is for the eye only
 * (aria-hidden), and nothing in it takes a click.
 */
export function PageTurn({ dir, twoPage, open = false, layout, front, back, under }: {
  dir: 1 | -1;
  twoPage: boolean;
  open?: boolean;
  layout: PageLayout;
  front: ReactNode;
  back?: ReactNode;
  under?: ReactNode;
}) {
  const forward = dir === 1;
  const mode = forward ? "next" : twoPage ? "prev" : "in";
  const landing = twoPage && !forward ? layout.pageW : 0;
  const half = { width: layout.pageW, height: layout.pageH } satisfies CSSProperties;

  return (
    <div className="rdr-turns" aria-hidden="true" style={{ perspective: `${Math.round(layout.pageW * 5)}px`, "--turn-ms": `${open ? OPEN_MS : TURN_MS}ms` } as CSSProperties}>
      {under ? <div className="rdr-under" style={{ ...half, left: landing }}>{under}</div> : null}
      {twoPage ? <i className={`rdr-cast rdr-cast--${mode}`} style={{ ...half, left: landing }} /> : null}
      <div className={`rdr-leaf rdr-leaf--${mode}`} style={{ ...half, left: twoPage && forward ? layout.pageW : 0 }}>
        <div className="rdr-leaf__face rdr-leaf__front">{front}<i className="rdr-leaf__shade" /></div>
        {back ? <div className="rdr-leaf__face rdr-leaf__back">{back}<i className="rdr-leaf__shade" /></div> : null}
      </div>
    </div>
  );
}

/** The book's front cover, as it is on the shelf (the logo, the series, the title, the count), on the leaf that opens first. */
export function BookCover({ slug, title, count }: { slug: string; title: string; count: number }) {
  return (
    <div className="rdr-cover">
      <span className="rdr-cover__series">Interview Q&amp;A</span>
      <img className="rdr-cover__icon" src={BOOK_ICONS[slug]} alt="" width={44} height={44} />
      <span className="rdr-cover__title">{title}</span>
      <span className="rdr-cover__rule" />
      <span className="rdr-cover__count">{count.toLocaleString("en-US")} questions</span>
    </div>
  );
}
