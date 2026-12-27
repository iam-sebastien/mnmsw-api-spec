import { vi } from "vitest";

/*
  A stand-in for Web Audio, for tests: it builds nothing and plays nothing, and records what the page asked of it.
  jsdom has no audio at all, so without this the sound button could not be shown, let alone pressed.
*/

class FakeParam {
  value = 0;
  setValueAtTime = vi.fn();
  cancelScheduledValues = vi.fn();
  linearRampToValueAtTime = vi.fn();
}

class FakeNode {
  connect = vi.fn(<T>(next: T): T => next);
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeFilter extends FakeNode {
  type = "";
  frequency = new FakeParam();
  Q = new FakeParam();
}

class FakeSource extends FakeNode {
  buffer: unknown = null;
  loop = false;
  start = vi.fn();
  stop = vi.fn();
}

class FakeOscillator extends FakeNode {
  frequency = new FakeParam();
  start = vi.fn();
  stop = vi.fn();
}

export class FakeContext {
  sampleRate = 48000;
  currentTime = 0;
  destination = {};
  gains: FakeGain[] = [];
  sources: FakeSource[] = [];
  oscillators: FakeOscillator[] = [];
  filters: FakeFilter[] = [];
  buffers: Float32Array[] = [];
  resume: ReturnType<typeof vi.fn>;
  suspend = vi.fn(() => Promise.resolve());
  close = vi.fn(() => Promise.resolve());

  constructor(resume: () => Promise<void>) {
    this.resume = vi.fn(resume);
  }

  createBuffer(_channels: number, length: number) {
    const samples = new Float32Array(length);
    this.buffers.push(samples);
    return { getChannelData: () => samples, length };
  }
  createBufferSource() {
    const node = new FakeSource();
    this.sources.push(node);
    return node;
  }
  createBiquadFilter() {
    const node = new FakeFilter();
    this.filters.push(node);
    return node;
  }
  createGain() {
    const node = new FakeGain();
    this.gains.push(node);
    return node;
  }
  createOscillator() {
    const node = new FakeOscillator();
    this.oscillators.push(node);
    return node;
  }
}

/** Put a fake `AudioContext` on the window. `resume` decides whether the browser lets the page make sound. */
export function installFakeAudio(resume: () => Promise<void> = () => Promise.resolve()) {
  const contexts: FakeContext[] = [];
  vi.stubGlobal(
    "AudioContext",
    class {
      constructor() {
        const context = new FakeContext(resume);
        contexts.push(context);
        return context;
      }
    },
  );
  return {
    contexts,
    /** The master gain, the first the wind makes. */
    master: () => contexts[0]?.gains[0],
  };
}
