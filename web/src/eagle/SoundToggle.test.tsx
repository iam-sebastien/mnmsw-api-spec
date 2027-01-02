import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeAudio } from "@/test/fakeAudio";
import { FADE_OUT, LEVEL } from "./ambience";
import { SoundToggle } from "./SoundToggle";

const hiddenDescriptor = Object.getOwnPropertyDescriptor(Document.prototype, "hidden");

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  if (hiddenDescriptor) Object.defineProperty(Document.prototype, "hidden", hiddenDescriptor);
});

/** Press and let the promise the press starts settle. */
async function press(button: HTMLElement) {
  await act(async () => {
    fireEvent.click(button);
  });
}

describe("the sound button", () => {
  it("is not offered where the browser has no Web Audio", () => {
    const { container } = render(<SoundToggle />);
    expect(container).toBeEmptyDOMElement();
  });

  it("starts off, as a toggle button that says so, and makes no sound or audio context until pressed", () => {
    const audio = installFakeAudio();
    render(<SoundToggle />);

    const button = screen.getByRole("button", { name: /^Sound/ });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).toHaveAccessibleName("Sound (ambient wind, quiet)");
    expect(audio.contexts).toHaveLength(0);
  });

  it("turns the wind on when pressed, and off when pressed again", async () => {
    const audio = installFakeAudio();
    render(<SoundToggle />);
    const button = screen.getByRole("button", { name: /^Sound/ });

    await press(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(audio.contexts).toHaveLength(1);
    expect(audio.master()?.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(LEVEL, expect.any(Number));

    await press(button);
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(audio.master()?.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, FADE_OUT);
  });

  it("goes back to off, rather than claim to be playing, if the browser refuses", async () => {
    installFakeAudio(() => Promise.reject(new DOMException("not allowed", "NotAllowedError")));
    render(<SoundToggle />);
    const button = screen.getByRole("button", { name: /^Sound/ });

    await press(button);

    expect(button).toHaveAttribute("aria-pressed", "false");
  });

  it("hushes while the tab is hidden and comes back when it is shown, but only if it was on", async () => {
    const audio = installFakeAudio();
    render(<SoundToggle />);
    const hide = (hidden: boolean) =>
      act(async () => {
        Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
        document.dispatchEvent(new Event("visibilitychange"));
      });

    // Off: hiding the tab does nothing at all.
    await hide(true);
    await hide(false);
    expect(audio.contexts).toHaveLength(0);

    await press(screen.getByRole("button", { name: /^Sound/ }));
    await hide(true);
    expect(audio.master()?.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, FADE_OUT);

    await hide(false);
    expect(audio.master()?.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(LEVEL, expect.any(Number));
    expect(screen.getByRole("button", { name: /^Sound/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("lets go of the audio when the page goes", async () => {
    const audio = installFakeAudio();
    const { unmount } = render(<SoundToggle />);
    await press(screen.getByRole("button", { name: /^Sound/ }));

    unmount();

    expect(audio.contexts[0]?.close).toHaveBeenCalledTimes(1);
  });

  it("can be reached and pressed from the keyboard: it is a real button", async () => {
    installFakeAudio();
    render(<SoundToggle />);
    const button = screen.getByRole("button", { name: /^Sound/ });

    button.focus();
    expect(button).toHaveFocus();
    expect(button.tagName).toBe("BUTTON");
    expect(button).toHaveAttribute("type", "button");
  });
});
