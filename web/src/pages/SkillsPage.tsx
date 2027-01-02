import { Next } from "@/components/page/parts";
import { BOOKS_PATH } from "@/content/books";
import { workSkills, type SkillEntry } from "@/content/skills";
import "@/styles/pages.css";
import "@/styles/skills.css";

/**
 * One skill, a named tool, as a card of the grid, built like the cards of the reference's Skills page: a letter on a tile, a small
 * mono label ("Tool"), a pill at the right (how many books on this site teach it, or "No book yet"), the name in mono, a sentence on
 * what it is for, and at the foot what the reference puts a button there for: here, the links to the books, folded away under "Books" so that
 * a tool with six books is not six rows taller than its neighbours (opening one grows only that card).
 */
function SkillCard({ skill }: { skill: SkillEntry }) {
  const count = skill.books.length;
  return (
    <li className="sk-card">
      <div className="sk-top">
        <span className="sk-mono" aria-hidden="true">{skill.name.charAt(0).toUpperCase()}</span>
        <span className="sk-tag" aria-hidden="true">Tool</span>
        <span className={count ? "sk-lvl" : "sk-lvl sk-lvl--none"}>{count ? `${count} ${count === 1 ? "book" : "books"}` : "No book yet"}</span>
      </div>
      <h3>{skill.name}</h3>
      <p className="sk-meta">{skill.what}</p>
      {count > 0 && (
        <details className="sk-fold">
          <summary>Books</summary>
          <ul className="sk-books" aria-label={`Books for ${skill.name}`}>
            {skill.books.map((book) => <li key={book.id}><a href={book.href}>{book.title}</a></li>)}
          </ul>
        </details>
      )}
    </li>
  );
}

/**
 * Skills (/skills): one section for each kind of work the home page names, in the order it types them, with the tools that work
 * uses (Jenkins, Terraform, Argo CD and so on) as a grid of cards built like the reference's Skills page (its small title and one line under it, the same card), each with links to the books on the Books page that teach it (content/skills.ts).
 * A section is two columns on a wide screen: the kind of work and what it means stay in view on the left while its cards scroll on the right, so a long page
 * never loses track of which group it is in; on a narrower one the heading sits over the cards.
 * A tool several kinds of work use appears in each of their sections; its books are the same wherever it appears.
 */
export function SkillsPage() {
  const work = workSkills();
  return (
    <main className="pf shell skills-page">
      <header className="sk-head">
        <h1>Skills</h1>
        <p className="sk-lede">The work named on the home page is done with these tools. Each one links to the books on this site that teach it.</p>
      </header>

      <nav className="sk-jump" aria-label="Kinds of work">
        {work.map((entry) => <a key={entry.slug} href={`#skills-${entry.slug}`}>{entry.word}</a>)}
      </nav>

      {work.map((entry) => (
        <section key={entry.slug} id={`skills-${entry.slug}`} className="sk-section" aria-labelledby={`skills-${entry.slug}-title`}>
          <div className="sk-side">
            <h2 id={`skills-${entry.slug}-title`} className="sk-group">{entry.word} <span>· {entry.skills.length}</span></h2>
            <p className="sk-about">{entry.about}</p>
          </div>
          <ul className="sk-grid">{entry.skills.map((skill) => <SkillCard key={skill.name} skill={skill} />)}</ul>
        </section>
      ))}

      <Next href={BOOKS_PATH} label="Open the Books section" />
    </main>
  );
}
