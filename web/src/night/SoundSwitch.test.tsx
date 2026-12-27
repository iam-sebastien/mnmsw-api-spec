import { readFileSync } from "node:fs";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const audio = vi.hoisted(() => ({
  available: true,
  missing: false,
  created: 0,
  start: vi.fn<() => Promise<void>>(),
  stop: vi.fn(),
  dispose: vi.fn(),
}));
vi.mock("@/eagle/ambience", () => ({
  ambienceAvailable: () => audio.available,
  createAmbience: () => {
    audio.created += 1;
    return audio.missing ? null : { start: audio.start, stop: audio.stop, dispose: audio.dispose };
  },
}));

import { NavToolsContext } from "@/components/navTools";
import { SoundSwitch } from "./SoundSwitch";

beforeEach(() => {
  audio.available = true;
  audio.missing = false;
  audio.created = 0;
  audio.start = vi.fn(() => Promise.resolve());
  audio.stop = vi.fn();
  audio.dispose = vi.fn();
});

const button = () => screen.getByRole("button", { name: /sound/i });
const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
};

describe("the home page sound switch", () => {
  it("is off to begin with, and makes no audio until it is pressed", () => {
    render(<SoundSwitch />);
    expect(button().getAttribute("aria-pressed")).toBe("false");
    expect(audio.created).toBe(0);
    expect(audio.start).not.toHaveBeenCalled();
  });

  it("says in its name what it plays and how loud", () => {
    render(<SoundSwitch />);
    expect(button().textContent).toContain("ambient wind, quiet");
  });

  it("starts the wind when pressed and stops it when pressed again", async () => {
    render(<SoundSwitch />);
    await act(async () => void fireEvent.click(button()));
    expect(button().getAttribute("aria-pressed")).toBe("true");
    expect(audio.created).toBe(1);
    expect(audio.start).toHaveBeenCalledTimes(1);
    await act(async () => void fireEvent.click(button()));
    expect(button().getAttribute("aria-pressed")).toBe("false");
    expect(audio.stop).toHaveBeenCalledTimes(1);
    await act(async () => void fireEvent.click(button()));
    expect(audio.created).toBe(1);
  });

  it("goes back to off if the browser refuses to play, instead of claiming to", async () => {
    audio.start = vi.fn(() => Promise.reject(new Error("blocked")));
    render(<SoundSwitch />);
    await act(async () => void fireEvent.click(button()));
    expect(button().getAttribute("aria-pressed")).toBe("false");
  });

  it("stays off, rather than claim to play, when no audio engine can be made", async () => {
    audio.missing = true;
    render(<SoundSwitch />);
    await act(async () => void fireEvent.click(button()));
    expect(button().getAttribute("aria-pressed")).toBe("false");
  });

  it("hushes while the tab is hidden and comes back when it shows", async () => {
    render(<SoundSwitch />);
    await act(async () => void fireEvent.click(button()));
    setHidden(true);
    expect(audio.stop).toHaveBeenCalledTimes(1);
    setHidden(false);
    expect(audio.start).toHaveBeenCalledTimes(2);
  });

  it("puts the wind away when the page is left", async () => {
    const view = render(<SoundSwitch />);
    await act(async () => void fireEvent.click(button()));
    view.unmount();
    expect(audio.dispose).toHaveBeenCalledTimes(1);
  });

  it("is not offered where the browser cannot make sound", () => {
    audio.available = false;
    const { container } = render(<SoundSwitch />);
    expect(container.firstChild).toBeNull();
  });

  it("sits in the bar's own slot, with the other controls, when the page has a bar", () => {
    const slot = document.createElement("div");
    document.body.append(slot);
    const { container } = render(<NavToolsContext.Provider value={slot}><SoundSwitch /></NavToolsContext.Provider>);
    expect(slot).toContainElement(button());
    expect(container.querySelector("button")).toBeNull();
    slot.remove();
  });

  it("is never a fixed overlay: a corner of the page is always over something, and on a phone it covered the first button", () => {
    const sound = readFileSync("src/night/sound.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const home = readFileSync("src/night/home.css", "utf8");
    expect(sound).not.toMatch(/position:\s*(fixed|absolute)/);
    expect(home).not.toContain("night-sound");
  });
});
