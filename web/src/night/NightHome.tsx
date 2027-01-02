import { Fragment, type CSSProperties } from "react";
import { BrandMark, Wordmark } from "@/brand/BrandLogo";
import { FooterGlobe } from "@/globe/FooterGlobe";
import { SoundSwitch } from "./SoundSwitch";
import { useReducedMotion } from "@/hooks/useMotion";
import { CLOSING, EXPLORE, HERO_LINES, HERO_SUMMARY, HERO_WORDS, TAGLINE, WINDOW_TITLE, topics } from "./content";
import { RunReel } from "./RunReel";
import { TypedWord } from "./TypedWord";
import "./home.css";
import "./scrub.css";

/** Which line of the headline this is, for the stagger of its arrival (home.css). */
const lineIndex = (index: number) => ({ "--line": index }) as CSSProperties;

/**
 * The home page, on the navy every page stands on, laid out as the owner's landing page is: the mark and name, one line of what
 * this is, the headline, one paragraph and the two ways on, centred and still. Under it is a window in which the recorded run plays
 * by itself (night/RunReel.tsx), then a strip of the interview books' names, then the way in for a
 * recruiter, with the globe, and last a block on reading the books in the browser. The live status strip and the window of sky were
 * taken off at the owner's word, and so was the run's own page: the window is where the run is shown.
 */
/** A hyphenated word is kept whole, so that a phone does not end a line on "7-" and start the next with "node". The text is unchanged. */
const whole = (line: string) => line.split(/(\S+-\S+)/).map((part, at) => (at % 2 === 1 ? <span key={at} className="night-whole">{part}</span> : part));

export function NightHome() {
  const still = useReducedMotion();
  return (
    <main className="night-home">
      <section className="night-hero shell" aria-labelledby="night-title">
        <p className="night-logo" aria-hidden="true"><BrandMark className="night-logo__mark" /><Wordmark className="night-logo__word" /></p>
        <p className="night-eyebrow">{TAGLINE}</p>
        <h1 id="night-title" className="night-title">
          <span className="night-line" style={lineIndex(0)}>{whole(HERO_LINES[0])}</span>{" "}
          <span className="night-line" style={lineIndex(1)}>{whole(HERO_LINES[1])}</span>{" "}
          <span className="night-line" style={lineIndex(2)}>{HERO_LINES[2]} <TypedWord words={HERO_WORDS} still={still} /></span>
        </h1>
        <p className="night-summary">{HERO_SUMMARY}</p>
        <div className="night-actions">
          <a className="button button-primary" href={EXPLORE.href}>{EXPLORE.label}</a>
        </div>
      </section>

      <section className="night-demo shell" aria-label="A recorded run of the platform">
        <p className="night-eyebrow">See a run in action</p>
        <div className="night-window">
          <div className="night-window__bar" aria-hidden="true">
            <i /><i /><i />
            <span className="night-window__title">{WINDOW_TITLE}</span>
          </div>
          <RunReel />
        </div>
      </section>

      <div className="night-marquee" aria-hidden="true">
        <div className="night-marquee__track">
          {[0, 1].map((copy) => (
            <Fragment key={copy}>
              {topics().map((name) => <span key={name}><b>$</b>{name}</span>)}
            </Fragment>
          ))}
        </div>
      </div>

      <section className="night-close shell" aria-labelledby="night-close-title">
        <h2 id="night-close-title">{CLOSING.title}</h2>
        <p>{CLOSING.body}</p>
        <div className="night-actions">
          <a className="button button-primary" href={EXPLORE.href}>{EXPLORE.label}</a>
          <a className="button button-quiet" href="/about#contact">Get in touch</a>
        </div>
        <FooterGlobe />
      </section>

      <SoundSwitch />
    </main>
  );
}
