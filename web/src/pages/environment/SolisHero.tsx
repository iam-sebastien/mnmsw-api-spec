import { Fragment, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { SERVICE_CARDS } from "@/content/architecture";
import { mailtoHref } from "@/content/profile";
import { useLiteMedia, useReducedMotion } from "@/hooks/useMotion";
import { WALKTHROUGH_PATH, walkthroughSteps } from "@/content/walkthrough";
import { isSnapshot } from "@/snapshot";
import "@fontsource/instrument-serif/400-italic.css";
import "@/styles/solis.css";

/*
  The Explore environment hero, built from the "Solis" product-hero template: a clip that plays once and settles into its own
  final frame, a letter-by-letter headline, and a card in the corner. The ring is the template's picture and decoration
  only. Every word and figure is this site's own, taken from pages that already say it.
*/

/* The clip is 7.92 s. The still is its last frame, so it takes over a moment before the end and nothing visibly joins. */
const CLIP_S = 7.92;
const HANDOFF_AT = CLIP_S - 0.14;
/* The ring has resolved by here, so the copy arrives onto a readable frame rather than over the pour. */
const CUT_AT = 3.2;

/* The headline, with the gold italic phrase marked. "\n" is a line break. */
const HEADLINE: { text: string; em?: boolean }[] = [
  { text: "Explore \nthe \n" },
  { text: "running \nplatform", em: true },
  { text: "." },
];
const LABEL = HEADLINE.map((part) => part.text).join("").replace(/ ?\n/g, " ");
/* Letters animate one by one, but a word never breaks across lines: each word is its own unbreakable group. */
type Token = { kind: "break" } | { kind: "space" } | { kind: "word"; chars: { char: string; i: number; em: boolean }[] };
const TOKENS: Token[] = (() => {
  let i = 0;
  const out: Token[] = [];
  for (const part of HEADLINE) {
    for (const piece of part.text.split(/(\n| )/)) {
      if (piece === "") continue;
      if (piece === "\n") { out.push({ kind: "break" }); i++; }
      else if (piece === " ") { out.push({ kind: "space" }); i++; }
      else out.push({ kind: "word", chars: [...piece].map((char) => ({ char, i: i++, em: Boolean(part.em) })) });
    }
  }
  return out;
})();

/* The template's stagger: 39 ms through a word, longer at the breaks. */
const STAGGER = [0, 39, 78, 117, 156, 195, 234, 273, 312, 351, 429, 468, 507, 546, 585, 624, 663, 702, 741, 780, 819,
  858, 897, 936, 975, 1014, 1053, 1092, 1111, 1131, 1150, 1170, 1189, 1248, 1326];
const step = (index: number) => (STAGGER[index] ?? index * 39) / 1000;

const slow = { duration: 1.25, ease: [0.4, 0, 0.2, 1] as const };
const back = { duration: 0.4, ease: [0.68, -0.55, 0.27, 1.55] as const };

export function SolisHero() {
  const reduced = useReducedMotion();
  // In a saved copy (see snapshot.ts) the services are named but not linked: their addresses only work on the private network.
  const saved = isSnapshot();
  const withScreenshots = saved ? new Set(walkthroughSteps().map((step) => step.service)) : new Set<string>();
  // On a phone, with Save-Data on or on a slow connection the clip is left out: the still shows and the words arrive at once.
  const lite = useLiteMedia();
  const [clipCut, setCut] = useState(false);
  const [still, setStill] = useState(false);
  const video = useRef<HTMLVideoElement | null>(null);
  const cut = clipCut || lite;
  const shown = reduced || cut;

  useEffect(() => {
    if (reduced || lite) return;
    const clip = video.current;
    // A never-played video paints nothing; nudge it so the first frame is on screen if autoplay is refused.
    // Browsers return a promise that rejects when autoplay is refused; the test DOM returns nothing.
    const started = clip?.play() as Promise<void> | undefined;
    started?.catch(() => { if (clip) clip.currentTime = 0.01; });
    const a = setTimeout(() => setCut(true), CUT_AT * 1000);
    const b = setTimeout(() => setStill(true), HANDOFF_AT * 1000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [reduced, lite]);

  const rise = (delay: number, from: object) => ({
    initial: reduced ? false as const : { opacity: 0, ...from },
    animate: shown ? { opacity: 1, x: 0, y: 0 } : { opacity: 0, ...from },
    transition: { ...slow, delay: cut ? delay : 0 },
  });

  return (
    <section className="solis" aria-label="Explore environment">
      <div className="solis__scene" aria-hidden="true">
        <img className="solis__fill" src="/assets/solis-still.webp" alt="" />
        {!reduced && !lite && (
          <motion.video ref={video} className="solis__fill" autoPlay muted playsInline preload="auto"
            initial={{ opacity: 1 }} animate={{ opacity: still ? 0 : 1 }} transition={{ duration: 0.5, ease: "easeIn" }}>
            <source src="/assets/solis-clip.webm" type="video/webm" />
            <source src="/assets/solis-clip.mp4" type="video/mp4" />
          </motion.video>
        )}
        <div className="solis__vignette" />
        <div className="solis__scrim" />
        <div className="solis__grain" />
      </div>

      <div className="solis__ui">
        <motion.p className="solis__eyebrow" {...rise(0.1, { x: -24 })}>
          <span aria-hidden="true" />For recruiters &amp; hiring managers
        </motion.p>

        <h1 className="solis__h1" aria-label={LABEL}>
          <span aria-hidden="true">
            {TOKENS.map((token, n) => token.kind === "break" ? <br key={n} /> : token.kind === "space" ? <Fragment key={n}>{" "}</Fragment> : (
              <span key={n} className="solis__w">
                {token.chars.map(({ char, i, em }) => (
                  <motion.span key={i} className={em ? "solis__em" : undefined}
                    initial={reduced ? false : { opacity: 0, y: 42 }}
                    animate={shown ? { opacity: 1, y: 0 } : { opacity: 0, y: 42 }}
                    transition={{ ...back, delay: cut ? step(i) : 0 }}>
                    {char}
                  </motion.span>
                ))}
              </span>
            ))}
          </span>
        </h1>

        <motion.p className="solis__copy" {...rise(0.9, { y: 22 })}>
          {saved
            ? "Each is a real service on a private network, and opens only for an invited reviewer with a temporary Keycloak login. No login? "
            : "Each opens the real service and asks for the temporary Keycloak login you were sent, from a device on the invited tailnet. No login? "}
          <a href={mailtoHref("Access to the live environment")}>Ask for one</a>.
        </motion.p>

        <motion.ul className="solis__options" aria-label={saved ? "Services behind the sign-in" : "Services you can open after signing in"} {...rise(1.05, { y: 30 })}>
          {SERVICE_CARDS.map((service) => (
            <li key={service.id}>
              {saved ? (
                // A saved copy is hosted outside the private network, so these addresses lead nowhere from here. A service with
                // screenshots links to them instead (content/walkthrough.ts); the others are named, not linked.
                withScreenshots.has(service.id) ? (
                  <a href={`${WALKTHROUGH_PATH}#${service.id}`}>
                    <strong>{service.name}<span className="sr-only">: see the screenshots</span></strong>
                    <span aria-hidden="true">{service.tag}</span>
                  </a>
                ) : (
                  <div>
                    <strong>{service.name}</strong>
                    <span aria-hidden="true">{service.tag}</span>
                  </div>
                )
              ) : (
                <a href={service.href} target="_blank" rel="noopener noreferrer">
                  <strong>{service.name}<span className="sr-only"> (opens in a new tab)</span></strong>
                  <span aria-hidden="true">{service.tag}</span>
                  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true">
                    <path d="M2 11L11 2M11 2H4.5M11 2v6.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </motion.ul>
      </div>
    </section>
  );
}
