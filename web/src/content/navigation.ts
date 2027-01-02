/**
 * Five ways in, Home first (the brand mark at the left of the bar goes there too). Skills is the tools each kind of work on the home page uses, each linked to the books that teach it (/skills). Interview Q&A is the question books, the reader and the visitor's own files (/study, and the book pages under it); Books, next to it, is the visitor's own cheatsheets, pictures and PDFs on shelves, with the notebook they write in on a shelf of its own (/books).
 * Every other page is reached from one of these, from the footer's Pages column, or from the page before it.
 * About and the contact block on it ("Get in touch") are not in the bar, at the owner's word; the footer's Pages column and the home page's closing section still link them.
 */
export const NAVIGATION = [
  ["/", "Home"],
  ["/skills", "Skills"],
  ["/study", "Interview Q&A"],
  ["/books", "Books"],
  ["/environment", "Explore environment"],
] as const;
