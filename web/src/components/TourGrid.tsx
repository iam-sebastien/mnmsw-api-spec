import { TOURS, type Tour } from "@/content/hiring";

function isExternal(href: string): boolean {
  return href.startsWith("http");
}

export function TourGrid({ tours = TOURS }: { tours?: Tour[] }) {
  return (
    <div className="tour-grid">
      {tours.map((tour) => (
        <article key={tour.minutes} aria-labelledby={`tour-${tour.minutes}`}>
          <h3 id={`tour-${tour.minutes}`}>
            <span className="tour-minutes">{tour.minutes} minutes</span>
            <span className="tour-reader">{tour.reader}</span>
          </h3>
          <ol>
            {tour.stops.map((stop) => (
              <li key={stop.href}>
                <a href={stop.href} rel={isExternal(stop.href) ? "noreferrer" : undefined}>
                  {stop.label}
                  {isExternal(stop.href) && <span aria-hidden="true"> ↗</span>}
                </a>
              </li>
            ))}
          </ol>
        </article>
      ))}
    </div>
  );
}
