/** The reader's small drawn icons: one-colour strokes that take the colour of the text they sit in, hidden from screen readers (the button names them). */
const base = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  focusable: false,
} as const;

export const CloseIcon = () => (
  <svg {...base}><path d="M6 6l12 12M18 6L6 18" /></svg>
);

export const ListIcon = () => (
  <svg {...base}><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></svg>
);

export const SoundIcon = ({ on }: { on: boolean }) => (
  <svg {...base}>
    <path d="M11 5L6.5 9H3.5v6h3L11 19V5z" />
    {on ? <path d="M15.5 8.5a5 5 0 010 7M18.2 5.8a9 9 0 010 12.4" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
  </svg>
);

export const ExpandIcon = ({ on }: { on: boolean }) => (
  <svg {...base}>
    {on ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
  </svg>
);

export const ChevronIcon = ({ dir }: { dir: "left" | "right" }) => (
  <svg {...base}><path d={dir === "left" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} /></svg>
);

/** A sheet with a turned corner: the file itself, opened in the browser's own viewer. */
export const FileIcon = () => (
  <svg {...base}><path d="M6 3h8l4 4v14H6zM14 3v4h4" /></svg>
);

/** A page curling over: the settings for how pages turn. */
export const TurnIcon = () => (
  <svg {...base}><path d="M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4zM15 4v5h4" /></svg>
);
