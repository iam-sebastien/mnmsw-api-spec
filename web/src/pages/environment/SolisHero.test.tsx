import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { endGatedServer, stubGatedServer } from "@/test/gatedServer";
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
}

beforeEach(() => {
  stubGatedServer(); // a signed-in visitor, and the server that sends the services' addresses to one
});

afterEach(() => {
  endGatedServer();
  if (matchMediaDescriptor) Object.defineProperty(window, "matchMedia", matchMediaDescriptor);
  else Reflect.deleteProperty(window, "matchMedia");
  if (connectionDescriptor) Object.defineProperty(navigator, "connection", connectionDescriptor);
  else Reflect.deleteProperty(navigator, "connection");
});

describe("Explore environment hero: the background", () => {
  it.each([
    ["a desktop window", {}],
    ["a phone-width window", { phone: true }],
    ["Save-Data", { connection: { saveData: true, effectiveType: "4g" } }],
    ["a 3g connection", { connection: { saveData: false, effectiveType: "3g" } }],
    ["a visitor who asked for less motion", { reduce: true }],
  ])("has none of its own on %s, so the site's background shows, and the headline and the four services are there", async (_name, options) => {
    visitor(options);
    const { container } = render(<SolisHero />);

    expect(container.querySelector("img, video, source, canvas, picture")).toBeNull();
    expect(container.querySelector(".solis__scene, .solis__fill, .solis__vignette, .solis__scrim, .solis__grain")).toBeNull();
    expect(container.innerHTML).not.toMatch(/solis-(clip|still)|\.webp|\.mp4|\.webm/);
    expect(screen.getByRole("heading", { level: 1, name: "Explore the running platform." })).toBeInTheDocument();
    const services = screen.getByRole("list", { name: "Services you can open after signing in" });
    expect(await within(services).findAllByRole("link")).toHaveLength(4);
  });
});

describe("Explore environment hero: nothing on it moves", () => {
  it.each([
    ["a desktop window", {}],
    ["a visitor who asked for less motion", { reduce: true }],
  ])("sets the headline, the eyebrow, the copy and the cards in place from the first frame on %s", async (_name, options) => {
    visitor(options);
    const { container } = render(<SolisHero />);
    const ui = container.querySelector(".solis__ui")!;
    await within(screen.getByRole("list", { name: "Services you can open after signing in" })).findAllByRole("link");

    // An entrance animation leaves its start state (opacity 0, an offset) as an inline style; plain markup leaves none.
    expect(container.querySelectorAll("[style]")).toHaveLength(0);
    // The headline is whole words, not one element per letter, and reads the same as its label.
    const headline = container.querySelector(".solis__h1")!;
    expect([...headline.querySelectorAll(".solis__em")].map((word) => word.textContent)).toEqual(["running", "platform"]);
    expect(headline.querySelectorAll("br")).toHaveLength(1);
    expect(headline.textContent?.replace(/\s+/g, " ").trim()).toBe("Explore the running platform.");
    expect(ui.querySelector(".solis__eyebrow")).toHaveTextContent("For recruiters & hiring managers");
    expect(ui.querySelector(".solis__copy a")).toHaveTextContent("Ask for one");
  });
});
