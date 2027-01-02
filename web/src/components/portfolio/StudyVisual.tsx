import type { CaseStudy } from "@/content/caseStudies";

/** Illustrative diagrams for the three case studies. */
export function StudyVisual({ id }: { id: CaseStudy["id"] }) {
  return (
    <svg className="study-visual" viewBox="0 0 360 174" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={"grid-" + id} width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#6e8389" opacity=".36" />
        </pattern>
        <linearGradient id={"wash-" + id} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#1b3037" />
          <stop offset="1" stopColor="#101820" />
        </linearGradient>
      </defs>
      <rect width="360" height="174" fill={"url(#grid-" + id + ")"} />
      {id === "platform" && (
        <g strokeWidth="1.4" strokeLinejoin="round">
          <path d="M48 126 177 151 308 108 181 85Z" fill="#142128" stroke="#476069" />
          {[0, 1, 2, 3].map((n) => (
            <g key={n} transform={"translate(" + (62 + n * 49) + " " + (66 - n * 4) + ")"}>
              <path d="M0 14 25 20 40 13 15 7Z" fill="#314c50" stroke="#86aaa6" />
              <path d="M0 14 25 20 25 58 0 52Z" fill="#192a30" stroke="#86aaa6" />
              <path d="M25 20 40 13 40 51 25 58Z" fill="#21373c" stroke="#668b89" />
              <path d="M5 24 19 27 M5 31 19 34 M5 38 19 41" stroke="#cbb58d" opacity=".8" />
            </g>
          ))}
          <path d="M61 137 174 159 299 117" fill="none" stroke="#cbb58d" opacity=".65" />
        </g>
      )}
      {id === "delivery" && (
        <g fill="none" strokeWidth="1.5" strokeLinejoin="round">
          <path d="M46 88H311" stroke="#86aaa6" strokeDasharray="4 4" />
          {[0, 1, 2].map((n) => (
            <g key={n} transform={"translate(" + (48 + n * 105) + " 58)"}>
              <path d="M0 15 27 1 54 15 27 29Z" fill="#314c50" stroke="#86aaa6" />
              <path d="M0 15 27 29 27 57 0 43Z" fill="#192a30" stroke="#86aaa6" />
              <path d="M27 29 54 15 54 43 27 57Z" fill="#21373c" stroke="#cbb58d" />
            </g>
          ))}
          <path d="m119 83 8 5-8 5m105-10 8 5-8 5" stroke="#cbb58d" />
          <path d="M74 125H286" stroke="#cbb58d" opacity=".45" />
        </g>
      )}
      {id === "observability" && (
        <g fill="none" strokeWidth="1.5">
          <rect x="41" y="35" width="278" height="106" rx="4" fill={"url(#wash-" + id + ")"} stroke="#476069" />
          <path d="M55 64H304 M55 91H304 M55 117H304 M103 48V130 M153 48V130 M203 48V130 M253 48V130" stroke="#476069" opacity=".55" />
          <path d="m55 106 22-9 20 5 21-22 20 7 23-25 21 11 24-13 20 7 21-21 20 7 37-15" stroke="#86aaa6" />
          <path d="m55 119 28-5 21 4 20-13 25 6 22-11 20 7 25-19 22 8 19-13 23 7 24-12" stroke="#cbb58d" />
        </g>
      )}
    </svg>
  );
}
