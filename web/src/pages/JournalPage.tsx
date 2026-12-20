import Markdown, { type Components } from "react-markdown";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { JOURNAL_ENTRIES, type JournalEntry } from "@/content/journal";

const markdownComponents: Components = {
  a: ({ href, children }) => (
    <a className="text-link" href={href} rel={href?.startsWith("http") ? "noreferrer" : undefined}>{children}</a>
  ),
};

function formatDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export function JournalPage({ entries = JOURNAL_ENTRIES }: { entries?: JournalEntry[] }) {
  return (
    <main className="page shell">
      <section className="page-hero">
        <div>
          <p className="eyebrow">FIELD NOTES / JOURNAL</p>
          <h1>Engineering is a record of choices.</h1>
          <p className="page-lede">
            Short write-ups of real changes to this lab: what broke, what was decided and why. Each one links to the
            pull request it came from.
          </p>
        </div>
      </section>

      <nav aria-label="Journal entries" className="mb-16 grid grid-cols-1 gap-3 md:grid-cols-3">
        {entries.map((entry) => (
          <Card key={entry.slug} className="justify-between">
            <CardHeader>
              <Badge variant="outline"><time dateTime={entry.date}>{formatDate(entry.date)}</time></Badge>
              <CardTitle className="text-xl">
                <a href={`#${entry.slug}`} className="hover:text-primary">{entry.title}</a>
              </CardTitle>
              <CardDescription>{entry.summary}</CardDescription>
            </CardHeader>
            <CardFooter>
              {entry.tags.map((tag) => <Badge key={tag}>{tag}</Badge>)}
            </CardFooter>
          </Card>
        ))}
      </nav>

      {entries.map((entry) => (
        <article id={entry.slug} key={entry.slug} className="journal-entry scroll-mt-28 border-t border-border py-12">
          <header className="mb-6 max-w-3xl">
            <p className="eyebrow"><time dateTime={entry.date}>{formatDate(entry.date)}</time></p>
            <h2 className="m-0 font-serif text-4xl leading-tight tracking-tight">{entry.title}</h2>
          </header>
          <div className="journal-prose max-w-3xl text-[15px] leading-relaxed">
            <Markdown components={markdownComponents}>{entry.body}</Markdown>
          </div>
        </article>
      ))}
    </main>
  );
}
