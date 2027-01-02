import { setMotionPaused, useMotionPaused } from "@/hooks/motionPreference";
import { useDeviceReducedMotion } from "@/hooks/useMotion";

/**
 * "Pause motion" / "Play motion", at the foot of every page: the way to stop what moves by itself for longer than five seconds (the stars, the
 * strip of book names, the typed word, the recorded run, the flowing lines), as the accessibility guidelines ask. The label says what pressing
 * the button does, like a video's play and pause, so it carries no second "pressed" state to contradict it. A device that already asks for
 * reduced motion has nothing left to pause, so the button is not shown there.
 */
export function MotionToggle() {
  const paused = useMotionPaused();
  const deviceStill = useDeviceReducedMotion();
  if (deviceStill) return null;
  return (
    <button type="button" className="motion-toggle" onClick={() => setMotionPaused(!paused)}>
      <svg className="motion-toggle__mark" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
        {paused ? <path d="M3 1.5 10.5 6 3 10.5Z" fill="currentColor" /> : <path d="M2.5 1.5h2.6v9H2.5ZM6.9 1.5h2.6v9H6.9Z" fill="currentColor" />}
      </svg>
      {paused ? "Play motion" : "Pause motion"}
    </button>
  );
}
