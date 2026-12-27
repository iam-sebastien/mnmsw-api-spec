/** One quiet line at the foot of every page, under a dusk horizon: the sky at the top of the page, turned over. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer shell">
        <div className="footer-identity"><span>Platform Engineering Lab</span></div>
        <nav className="footer-links" aria-label="Secondary navigation">
          <a href="/about#contact">Get in touch</a>
          <a href="/environment">Explore environment</a>
          <a href="/interview">Interview Q&amp;A</a>
          <a href="https://github.com/iam-sebastien/mnmsw-api-spec" rel="noreferrer">Source <span aria-hidden="true">↗</span></a>
        </nav>
      </div>
    </footer>
  );
}
