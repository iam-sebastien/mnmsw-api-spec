import { Button } from "@/components/ui/button";
import type { Evidence } from "@/content/platform";

/** Links to the files and pages behind a claim: outside links open without a referrer, links to this site do not. */
export function EvidenceLinks({ items }: { items: Evidence[] }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1">
      {items.map((item) => (
        <Button asChild variant="link" key={item.href}>
          {item.href.startsWith("https://")
            ? <a href={item.href} rel="noreferrer">{item.label} <span aria-hidden="true">↗</span></a>
            : <a href={item.href}>{item.label} <span aria-hidden="true">→</span></a>}
        </Button>
      ))}
    </div>
  );
}
