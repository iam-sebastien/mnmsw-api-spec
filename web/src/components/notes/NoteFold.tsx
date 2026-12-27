import type { Block, Note } from "@/content/notes";

/** A note's answer as the text it is: paragraphs keep their line breaks, code keeps its indentation. Nothing is drawn as markup. */
export function NoteAnswer({ blocks }: { blocks: Block[] }) {
  return (
    <div className="qa-answer">
      {blocks.length === 0 ? <p className="notes-none">No answer written yet.</p> : null}
      {blocks.map((block, index) => (block.kind === "code" ? <pre key={index} className="notes-code"><code>{block.text}</code></pre> : <p key={index} className="notes-text">{block.text}</p>))}
    </div>
  );
}

/** A note as a question that opens onto its answer; in the flat list, `book` says which book it is from. */
export function NoteFold({ note, open, book }: { note: Note; open: boolean | undefined; book?: string }) {
  return (
    <li>
      <details className="qa-item" open={open}>
        <summary>
          <span className="notes-q">{note.question}</span>
          {book ? <span className="qa-tag">{book}</span> : null}
        </summary>
        <NoteAnswer blocks={note.answer} />
      </details>
    </li>
  );
}
