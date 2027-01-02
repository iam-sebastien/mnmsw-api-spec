import { useMemo, type RefObject } from "react";
import { splitAnswer } from "@/study/answers";
import { levelLabel } from "@/study/books";
import { MermaidDiagram } from "@/study/MermaidDiagram";
import type { Layout } from "./layout";
import type { ReaderItem } from "./types";

/**
 * One page of the open spread. Both pages hold the whole question laid out in columns; the left shows column `column` and the right
 * the next one, so turning a page is sliding the strip by one column's width. A page past the last column is blank.
 */
export function PageSheet({ side, item, bookTitle, column, pageCount, pageStart, layout, flowRef, onDiagram, turning = false }: {
  side: "left" | "right";
  item: ReaderItem;
  bookTitle: string;
  column: number;
  pageCount: number;
  pageStart: number;
  layout: Layout;
  flowRef?: RefObject<HTMLDivElement | null>;
  onDiagram?: () => void;
  /** A copy carried on the turning leaf: drawn from the left edge of its face and left out of what a screen reader reads. */
  turning?: boolean;
}) {
  const blank = column >= pageCount;
  const { lead, rest } = useMemo(() => splitAnswer(item.html), [item.html]);
  const shown = item.companies.slice(0, 4);
  const extra = item.companies.length - shown.length + item.more;
  const size = item.title.length > 150 ? " rdr-question--longer" : item.title.length > 90 ? " rdr-question--long" : "";
  const stride = layout.winW + layout.gap;

  return (
    <section
      className={`rdr-page rdr-page--${side}`}
      aria-label={side === "left" && !turning ? "Question and answer" : undefined}
      aria-hidden={side === "right" || turning ? true : undefined}
      style={{ width: layout.pageW, height: layout.pageH, left: side === "right" && !turning ? layout.pageW : 0 }}
    >
      {blank ? (
        <div className="rdr-blank" aria-hidden="true" />
      ) : (
        <div className="rdr-sheet" style={{ padding: `${layout.padTop}px ${layout.padX}px 0` }}>
          <div className="rdr-window" style={{ width: layout.winW, height: layout.winH }}>
            <div className="rdr-layer">
              <div
                ref={flowRef}
                className="rdr-flow"
                style={{ width: layout.winW, height: layout.winH, columnWidth: `${layout.winW}px`, columnGap: `${layout.gap}px`, transform: `translateX(-${column * stride}px)` }}
              >
                <p className="rdr-eyebrow">Question {item.n}</p>
                <h2 className={`rdr-question${size}`}>{item.title}</h2>
                {item.level || shown.length > 0 ? (
                  <p className="rdr-asked">
                    {item.level ? <span className={`rdr-level rdr-level--${item.level}`}>{levelLabel(item.level)}</span> : null}
                    {shown.length > 0 ? <span>Asked at</span> : null}
                    {shown.map((company, at) => <span className="rdr-co" key={`${company}-${at}`}>{company}</span>)}
                    {extra > 0 ? <span className="rdr-co rdr-co--more">+{extra} more</span> : null}
                  </p>
                ) : null}
                {lead ? <div className="rdr-answer rdr-lead" dangerouslySetInnerHTML={{ __html: lead }} /> : null}
                {item.mmd ? (
                  <figure className="rdr-fig">
                    <MermaidDiagram code={item.mmd} label={`Diagram for: ${item.title}`} tone="book" onDrawn={onDiagram} />
                  </figure>
                ) : null}
                {rest ? <div className="rdr-answer rdr-rest" dangerouslySetInnerHTML={{ __html: rest }} /> : null}
              </div>
            </div>
          </div>
          <div className="rdr-foot" style={{ left: layout.padX, right: layout.padX, bottom: layout.footBottom }}>
            <span>{bookTitle} · Question {item.n}</span>
            <span>{pageStart + column + 1}</span>
          </div>
        </div>
      )}
    </section>
  );
}
