import { useEffect, useState } from "react";

/**
 * A question's diagram, drawn in the browser from its Mermaid text. The library is large, so it is only fetched when a page has
 * a diagram to draw; it draws into one shared scratch element, so the diagrams are drawn one at a time; and a finished drawing
 * is kept, so turning back to a page does not draw it again.
 */
const drawings = new Map<string, string>();
let queue: Promise<unknown> = Promise.resolve();
let configured: Tone | null = null;
let sequence = 0;

/** "site" is the list pages' drawing, in the site's colours; "book" is the reader's, in the book's green on black paper. */
export type Tone = "site" | "book";

// Hex, because the library cannot read CSS variables. Site: --bg-raised, --ink, --accent. Book: the reader's paper, ink and accent.
const TONES: Record<Tone, { node: string; ink: string; line: string; font: string; face: string }> = {
  site: { node: "#111d33", ink: "#eef3fb", line: "#3fd68b", font: '"Instrument Sans Variable", ui-sans-serif, system-ui, sans-serif', face: "" },
  book: { node: "#0c1512", ink: "#f2f6f5", line: "#4ade80", font: "Inter, ui-sans-serif, system-ui, sans-serif", face: "400 16px Inter" },
};

function draw(code: string, tone: Tone): Promise<string> {
  const key = `${tone}\n${code}`;
  const kept = drawings.get(key);
  if (kept) return Promise.resolve(kept);
  const job = queue.then(async () => {
    const again = drawings.get(key);
    if (again) return again;
    const mermaid = (await import("mermaid")).default;
    const face = TONES[tone].face;
    if (face && document.fonts?.load) await document.fonts.load(face).catch(() => undefined);
    if (configured !== tone) {
      const colours = TONES[tone];
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "dark",
        fontFamily: colours.font,
        themeVariables: {
          fontSize: "16px",
          primaryColor: colours.node,
          primaryTextColor: colours.ink,
          primaryBorderColor: colours.line,
          lineColor: colours.line,
          secondaryColor: colours.node,
          tertiaryColor: colours.node,
        },
        flowchart: { htmlLabels: true, curve: "basis" },
      });
      configured = tone;
    }
    sequence += 1;
    const { svg } = await mermaid.render(`study-diagram-${sequence}`, code);
    drawings.set(key, svg);
    return svg;
  });
  queue = job.catch(() => undefined);
  return job;
}

export function MermaidDiagram({ code, label, tone = "site", onDrawn }: { code: string; label: string; tone?: Tone; onDrawn?: () => void }) {
  const [drawn, setDrawn] = useState<{ code: string; svg?: string; failed?: boolean } | null>(null);

  useEffect(() => {
    // The tests have no drawing surface for the library; they check that the page asks for a diagram, not what it looks like.
    if (import.meta.env.MODE === "test") {
      onDrawn?.();
      return;
    }
    let live = true;
    draw(code, tone).then(
      (svg) => {
        if (live) {
          setDrawn({ code, svg });
          onDrawn?.();
        }
      },
      () => {
        if (live) {
          setDrawn({ code, failed: true });
          onDrawn?.();
        }
      },
    );
    return () => {
      live = false;
    };
  }, [code, tone, onDrawn]);

  const now = drawn?.code === code ? drawn : null;
  if (now?.failed) {
    return (
      <div role="group" aria-label={label}>
        <pre translate="no" className="study-diagram study-diagram--failed">{code}</pre>
      </div>
    );
  }
  if (!now?.svg) return <div className="study-diagram study-diagram--loading" role="img" aria-label={label}>Drawing the diagram…</div>;
  return <div className="study-diagram" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: now.svg }} />;
}
