import { useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NavToolsContext } from "@/components/navTools";
import { ambienceAvailable, createAmbience, type Ambience } from "@/eagle/ambience";
import "./sound.css";

function Speaker({ on }: { on: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      {on ? (
        <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      ) : (
        <path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      )}
    </svg>
  );
}

/**
 * A quiet wind under the home page, off until the visitor turns it on: a page that started sound by itself would be
 * closed by a recruiter with a meeting in the next tab. It is the same wind the site has always made in the browser (no
 * audio file to download), nothing audio is created until the first press, it hushes when the tab is hidden, and it
 * is not offered where the browser has no Web Audio. Leaving the home page puts it away.
 *
 * It is a small round button in the site's own bar (the place at the end of it, components/navTools.ts), not a pill floating
 * in a corner of the page: a corner always ends up over something (on a phone it sat on the first button, and a tap there
 * switched the sound on). Where there is no bar to put it in, it stays where it is rendered.
 */
export function SoundSwitch() {
  const [available] = useState(ambienceAvailable);
  const [on, setOn] = useState(false);
  const slot = useContext(NavToolsContext);
  const engine = useRef<Ambience | null>(null);

  useEffect(
    () => () => {
      engine.current?.dispose();
      engine.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!on) return;
    const follow = () => {
      if (document.hidden) engine.current?.stop();
      else engine.current?.start().catch(() => setOn(false));
    };
    document.addEventListener("visibilitychange", follow);
    return () => document.removeEventListener("visibilitychange", follow);
  }, [on]);

  if (!available) return null;

  const toggle = () => {
    if (on) {
      engine.current?.stop();
      setOn(false);
      return;
    }
    engine.current ??= createAmbience();
    if (!engine.current) return; // no audio engine could be made: stay off rather than claim to play
    setOn(true);
    // If the browser refuses, go back to off rather than show a button that claims to play.
    engine.current.start().catch(() => setOn(false));
  };

  const button = (
    <button type="button" className="nav-sound" aria-pressed={on} onClick={toggle}>
      <Speaker on={on} />
      <span className="sr-only">
        Sound <span>(ambient wind, quiet)</span>
      </span>
    </button>
  );
  return slot ? createPortal(button, slot) : button;
}
