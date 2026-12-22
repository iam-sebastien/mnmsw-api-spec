import { mailtoHref, PORTFOLIO_PROFILE } from "@/content/profile";
import "@/styles/contact.css";

/** The one place the site says how to reach its owner. Each row appears only when its address is filled in (content/profile.ts). */
export function GetInTouch() {
  const { booking, linkedin, contactEmail } = PORTFOLIO_PROFILE;
  const rows = [
    booking ? { key: "call", label: "Call", text: "Book a time", href: booking, external: true } : null,
    contactEmail ? { key: "email", label: "Email", text: contactEmail, href: mailtoHref("Hello from your portfolio"), external: false } : null,
    linkedin ? { key: "linkedin", label: "LinkedIn", text: "Sebastien Atemnkeng", href: linkedin, external: true } : null,
  ].filter((row) => row !== null);
  if (rows.length === 0) return null;
  return (
    <section id="contact" className="contact" aria-labelledby="contact-title">
      <h2 id="contact-title">Get in touch</h2>
      <ul>
        {rows.map((row) => (
          <li key={row.key}>
            <a href={row.href} {...(row.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              <span>{row.label}</span>
              <strong>{row.text}</strong>
              {row.external && <span className="sr-only"> (opens in a new tab)</span>}
              <i aria-hidden="true">{row.external ? "↗" : "→"}</i>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
