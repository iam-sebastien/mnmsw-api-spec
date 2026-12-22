/** Any address the site does not serve. */
export function NotFoundPage() {
  return (
    <main className="page shell">
      <p className="eyebrow">NOT FOUND</p>
      <h1>This route is not part of the lab.</h1>
      <a className="text-link" href="/">Return home ↗</a>
    </main>
  );
}
