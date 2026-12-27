import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeAudio } from "@/test/fakeAudio";
import { FADE_IN, FADE_OUT, LEVEL, ambienceAvailable, createAmbience } from "./ambience";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("where there is no Web Audio", () => {
  it("offers nothing", () => {
    expect(ambienceAvailable()).toBe(false);
    expect(createAmbience()).toBeNull();
  });
});

describe("the wind", () => {
  it("makes no audio context until it is asked to start: a page cannot begin sound by itself", () => {
    const audio = installFakeAudio();

    expect(ambienceAvailable()).toBe(true);
    createAmbience();

    expect(audio.contexts).toHaveLength(0);
  });

  it("starts quietly: resumes the audio clock, then fades the master level up to a low ceiling", async () => {
    const audio = installFakeAudio();
    const wind = createAmbience();

    await wind?.start();

    expect(audio.contexts).toHaveLength(1);
    expect(audio.contexts[0]?.resume).toHaveBeenCalledTimes(1);
    expect(audio.master()?.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(LEVEL, FADE_IN);
    // It begins from silence, not from a click.
    expect(audio.master()?.gain.value).toBe(0);
  });

  it("is a background level, and fades rather than cuts", () => {
    expect(LEVEL).toBeGreaterThan(0);
    expect(LEVEL).toBeLessThanOrEqual(0.2);
    expect(FADE_IN).toBeGreaterThanOrEqual(1);
    expect(FADE_OUT).toBeGreaterThanOrEqual(0.5);
  });

  it("builds the wind once, however many times it is started", async () => {
    const audio = installFakeAudio();
    const wind = createAmbience();

    await wind?.start();
    wind?.stop();
    await wind?.start();

    const [context] = audio.contexts;
    expect(audio.contexts).toHaveLength(1);
    expect(context?.sources).toHaveLength(1);
    expect(context?.sources[0]?.start).toHaveBeenCalledTimes(1);
    expect(context?.sources[0]?.loop).toBe(true);
    // Three slow movements, so it breathes: each lasts between ten and thirty seconds.
    expect(context?.oscillators).toHaveLength(3);
    for (const oscillator of context?.oscillators ?? []) {
      expect(1 / oscillator.frequency.value).toBeGreaterThan(10);
      expect(1 / oscillator.frequency.value).toBeLessThan(30);
    }
  });

  it("plays eight seconds of noise that stays within range", async () => {
    const audio = installFakeAudio();
    await createAmbience()?.start();

    const [samples] = audio.contexts[0]?.buffers ?? [];
    expect(samples?.length).toBe(48000 * 8);
    expect(samples?.some((sample) => sample !== 0)).toBe(true);
    expect(samples?.every((sample) => Math.abs(sample) <= 1)).toBe(true);
  });

  it("fades out, then stops the audio clock so a silent page costs nothing", async () => {
    const audio = installFakeAudio();
    const wind = createAmbience();
    await wind?.start();

    wind?.stop();
    expect(audio.master()?.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, FADE_OUT);
    expect(audio.contexts[0]?.suspend).not.toHaveBeenCalled();

    vi.advanceTimersByTime(FADE_OUT * 1000 + 200);
    expect(audio.contexts[0]?.suspend).toHaveBeenCalledTimes(1);
  });

  it("does not stop the clock if it is turned back on during the fade", async () => {
    const audio = installFakeAudio();
    const wind = createAmbience();
    await wind?.start();

    wind?.stop();
    vi.advanceTimersByTime(300);
    await wind?.start();
    vi.advanceTimersByTime(5000);

    expect(audio.contexts[0]?.suspend).not.toHaveBeenCalled();
    expect(audio.master()?.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(LEVEL, FADE_IN);
  });

  it("says so when the browser will not let this page make sound", async () => {
    installFakeAudio(() => Promise.reject(new DOMException("not allowed", "NotAllowedError")));

    await expect(createAmbience()?.start()).rejects.toThrow("not allowed");
  });

  it("lets go of everything when disposed", async () => {
    const audio = installFakeAudio();
    const wind = createAmbience();
    await wind?.start();

    wind?.dispose();

    const [context] = audio.contexts;
    expect(context?.sources[0]?.stop).toHaveBeenCalled();
    for (const oscillator of context?.oscillators ?? []) expect(oscillator.stop).toHaveBeenCalled();
    expect(context?.close).toHaveBeenCalledTimes(1);
  });

  it("does nothing if stopped before it ever started", () => {
    const audio = installFakeAudio();
    expect(() => createAmbience()?.stop()).not.toThrow();
    expect(audio.contexts).toHaveLength(0);
  });
});
