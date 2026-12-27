/*
  A quiet wind, made in the browser as it plays: no audio file to download, license or serve, and nothing for the
  Content-Security-Policy to object to.

  Noise run through three filters is most of what wind is. A low band is the body of it, a middle band swells and fades
  as the gusts, and a thin high band is the air. Three slow oscillators move the filters, so it breathes instead of
  hissing: the cycles are 11 to 27 seconds long, and they do not line up with each other, so the pattern does not
  repeat in any way an ear picks out.
*/

const NOISE_SECONDS = 8;
/**
 * The master level at full. Measured in a browser with an analyser on the output: 0.5 gave about -26 dB RMS, a bed you
 * notice; this gives about -38 dB, which sits under a voice or a keyboard and is there only when the room is quiet.
 */
export const LEVEL = 0.12;
export const FADE_IN = 2.5;
export const FADE_OUT = 1.2;

type ContextConstructor = typeof AudioContext;

function contextConstructor(): ContextConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  return window.AudioContext ?? (window as Window & { webkitAudioContext?: ContextConstructor }).webkitAudioContext;
}

/** Whether this browser can make sound at all. */
export const ambienceAvailable = () => contextConstructor() !== undefined;

/** Pink noise (equal energy per octave, the way wind sounds), by Paul Kellet's filter: eight seconds, played in a loop. */
function pinkNoise(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, Math.round(context.sampleRate * NOISE_SECONDS), context.sampleRate);
  const samples = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    samples[index] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return buffer;
}

function filter(context: AudioContext, type: BiquadFilterType, frequency: number, q = 0.7): BiquadFilterNode {
  const node = context.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  return node;
}

function gain(context: AudioContext, value: number): GainNode {
  const node = context.createGain();
  node.gain.value = value;
  return node;
}

/** Moves `target` up and down around where it sits, `depth` either way, once every `1 / rate` seconds. */
function sweep(context: AudioContext, rate: number, depth: number, target: AudioParam): OscillatorNode {
  const oscillator = context.createOscillator();
  oscillator.frequency.value = rate;
  const amount = gain(context, depth);
  oscillator.connect(amount).connect(target);
  oscillator.start();
  return oscillator;
}

function build(context: AudioContext) {
  const master = gain(context, 0);
  master.connect(context.destination);

  const source = context.createBufferSource();
  source.buffer = pinkNoise(context);
  source.loop = true;

  const body = filter(context, "bandpass", 320, 0.7);
  const gust = filter(context, "bandpass", 880, 1.1);
  const air = filter(context, "highpass", 3200);
  const gusts = gain(context, 0.5);

  source.connect(body).connect(gain(context, 1)).connect(master);
  source.connect(gust).connect(gusts).connect(master);
  source.connect(air).connect(gain(context, 0.04)).connect(master);
  source.start();

  const oscillators = [sweep(context, 0.037, 130, body.frequency), sweep(context, 0.09, 0.35, gusts.gain), sweep(context, 0.052, 260, gust.frequency)];

  return {
    master,
    stop() {
      for (const node of [source, ...oscillators]) {
        try {
          node.stop();
        } catch {
          // Already stopped.
        }
      }
    },
  };
}

export interface Ambience {
  /** Fade the wind in. Rejects if the browser will not let this page make sound yet. */
  start(): Promise<void>;
  /** Fade it out, then stop the audio clock so a silent page costs nothing. */
  stop(): void;
  /** Let go of everything. */
  dispose(): void;
}

/**
 * Null where there is no Web Audio. Nothing is created until `start`, which must run from a click or a key press:
 * browsers do not let a page begin sound on its own, and this one does not try.
 */
export function createAmbience(): Ambience | null {
  const Context = contextConstructor();
  if (!Context) return null;

  let context: AudioContext | null = null;
  let graph: ReturnType<typeof build> | null = null;
  let suspend: ReturnType<typeof setTimeout> | undefined;

  const ramp = (level: number, seconds: number) => {
    if (!context || !graph) return;
    const now = context.currentTime;
    graph.master.gain.cancelScheduledValues(now);
    graph.master.gain.setValueAtTime(graph.master.gain.value, now);
    graph.master.gain.linearRampToValueAtTime(level, now + seconds);
  };

  return {
    async start() {
      clearTimeout(suspend);
      context ??= new Context({ latencyHint: "playback" });
      graph ??= build(context);
      await context.resume();
      ramp(LEVEL, FADE_IN);
    },
    stop() {
      if (!context || !graph) return;
      ramp(0, FADE_OUT);
      const quiet = context;
      suspend = setTimeout(() => void quiet.suspend(), FADE_OUT * 1000 + 100);
    },
    dispose() {
      clearTimeout(suspend);
      graph?.stop();
      void context?.close();
      context = null;
      graph = null;
    },
  };
}
