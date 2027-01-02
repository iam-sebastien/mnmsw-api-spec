import { BRAND } from "@/brand/brand";
import { BrandMark, Wordmark } from "@/brand/BrandLogo";
import { MotionToggle } from "./MotionToggle";

const PAGES = [
  ["/skills", "Skills"],
  ["/about", "About"],
  ["/interview", "Platform Q&A"],
  ["/study", "Interview Q&A"],
  ["/progress", "Your progress"],
  ["/books", "Books"],
] as const;

/**
 * The foot of every page: who this is, then the same ways in as the bar, in two columns. Nothing here is new; each link is a
 * page the bar or the home page already reaches.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-grid shell">
        <div className="footer-identity">
          <p className="footer-name"><BrandMark className="footer-mark" /><Wordmark /></p>
          <p className="footer-line">{BRAND.tagline}.</p>
          <p className="footer-by">{BRAND.authorLine}</p>
        </div>
        <nav className="footer-nav" aria-label="Secondary navigation">
          <div className="footer-col footer-col--pages">
            <h2>Pages</h2>
            <ul>
              {PAGES.map(([href, label]) => <li key={href}><a href={href}>{label}</a></li>)}
            </ul>
          </div>
          <div className="footer-col">
            <h2>Contact</h2>
            <ul>
              <li><a href="/about#contact">Get in touch</a></li>
              <li><a href="/environment">Explore environment</a></li>
              <li><a href="https://github.com/iam-sebastien/mnmsw-api-spec" rel="noreferrer">Source <span aria-hidden="true">↗</span></a></li>
            </ul>
          </div>
        </nav>
      </div>
      <div className="footer-base shell">
        <MotionToggle />
      </div>
    </footer>
  );
}
