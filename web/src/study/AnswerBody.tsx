import { useMemo } from "react";
import { splitAnswer, type Answer } from "./answers";
import { MermaidDiagram } from "./MermaidDiagram";

/** An answer in a list: its takeaway, then the diagram when it has one, then the explanation. The HTML is our own data (answers.ts). */
export function AnswerBody({ answer, title }: { answer: Answer; title: string }) {
  const { lead, rest } = useMemo(() => splitAnswer(answer.html), [answer.html]);
  return (
    <div className="study-answer">
      {lead ? <div className="study-answer__lead" dangerouslySetInnerHTML={{ __html: lead }} /> : null}
      {answer.mmd ? (
        <figure className="study-figure">
          <MermaidDiagram code={answer.mmd} label={`Diagram for: ${title}`} />
        </figure>
      ) : null}
      {rest ? <div className="study-answer__text" dangerouslySetInnerHTML={{ __html: rest }} /> : null}
    </div>
  );
}
