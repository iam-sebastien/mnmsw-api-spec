import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "@/hooks/useMotion";
import { SolisHero } from "./SolisHero";

const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
const connectionDescriptor = Object.getOwnPropertyDescriptor(navigator, "connection");

/** jsdom has no matchMedia, which the site's motion hook reads as "reduce". Say which queries match. */
function visitor({ reduce = false, phone = false, connection }: {
  reduce?: boolean; phone?: boolean; connection?: { saveData?: boolean; effectiveType?: string };
}) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: (reduce && query.includes("prefers-reduced-motion")) || (phone && query === PHONE_QUERY),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  });
  if (connection) Object.defineProperty(navigator, "connection", { configurable: true, value: connection });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
}

afterEach(() => {
  vi.restoreAllMocks();
  if (matchMediaDescriptor) Object.defineProperty(window, "matchMedia", matchMediaDescriptor);
  else Reflect.deleteProperty(window, "matchMedia");
  if (connectionDescriptor) Object.defineProperty(navigator, "connection", connectionDescriptor);
  else Reflect.deleteProperty(navigator, "connection");
});

describe("Explore environment hero: the clip", () => {
  it("plays the clip in both codecs over the still on a desktop window", () => {
    visitor({});
    const { container } = render(<SolisHero />);

    const video = container.querySelector("video")!;
    expect(video).toBeInTheDocument();
    expect([...video.querySelectorAll("source")].map((source) => source.getAttribute("src"))).toEqual([
      "/assets/solis-clip.webm",
      "/assets/solis-clip.mp4",
    ]);
    expect(container.querySelector('img[src="/assets/solis-still.webp"]')).toBeInTheDocument();
  });

  it.each([
    ["a phone-width window", { phone: true }],
    ["Save-Data", { connection: { saveData: true, effectiveType: "4g" } }],
    ["a 3g connection", { connection: { saveData: false, effectiveType: "3g" } }],
    ["a visitor who asked for less motion", { reduce: true }],
  ])("downloads no clip on %s, and still shows the picture, the headline and the four services", (_name, options) => {
    visitor(options);
    const { container } = render(<SolisHero />);

    expect(container.querySelector("video")).toBeNull();
    expect(container.querySelector("source")).toBeNull();
    expect(container.querySelector('img[src="/assets/solis-still.webp"]')).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Explore the running platform." })).toBeInTheDocument();
    const services = screen.getByRole("list", { name: "Services you can open after signing in" });
    expect(within(services).getAllByRole("link")).toHaveLength(4);
  });
});
