import { SERVICE_CARDS } from "./architecture";

/**
 * The walkthrough: screenshots of the Argo CD, Jenkins and Grafana consoles, for a visitor who has no login to them.
 *
 * It is dormant until there are screenshots. A step is shown only when its image file exists in src/walkthrough/, and while no
 * step has one the page does not exist (App.tsx answers "not found" for the address, and no menu or card links to it). To
 * turn it on, add an approved image under the name in `file` (WebP or PNG, captured at 1600 x 1000), fill in that step's
 * caption, alt text and date, and add "/walkthrough" to _SPA_ROUTES in app/main.py: a test fails until all four are done.
 * No image is taken or added without the owner's approval of that image.
 */
export const WALKTHROUGH_PATH = "/walkthrough";

export interface WalkthroughStep {
  /** The service's id in SERVICE_CARDS. It is also the anchor, /walkthrough#argocd, that the service's card can link to. */
  service: "argocd" | "jenkins" | "grafana";
  /** The image's file name in src/walkthrough/, without the extension. */
  file: string;
  /** What this screen shows, in a sentence, as the owner approved it with the image. Filled in with the image. */
  caption: string;
  /** What a visitor who cannot see the image needs to know about it. Filled in with the image. */
  alt: string;
  /** The day the screenshot was taken, YYYY-MM-DD. Filled in with the image. */
  taken: string;
}

/** The three screens planned, in the order they are shown. Their text stays empty until each image is approved. */
export const STEPS: readonly WalkthroughStep[] = [
  { service: "argocd", file: "argocd-applications", caption: "", alt: "", taken: "" },
  { service: "jenkins", file: "jenkins-pipeline", caption: "", alt: "", taken: "" },
  { service: "grafana", file: "grafana-dashboard", caption: "", alt: "", taken: "" },
];

/** The screenshots that exist, by file name without extension. Vite gives each its served address. */
const FOUND = import.meta.glob("../walkthrough/*.{webp,png}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
export const WALKTHROUGH_IMAGES: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(FOUND).map(([path, url]) => [/([^/]+)\.[a-z]+$/.exec(path)?.[1] ?? path, url]),
);

export interface ShownStep extends WalkthroughStep {
  src: string;
  name: string;
  sees: string;
}

/** The steps that have an image, in order, with the service's name and its one-line description from SERVICE_CARDS. */
export function walkthroughSteps(images: Readonly<Record<string, string>> = WALKTHROUGH_IMAGES): ShownStep[] {
  return STEPS.flatMap((step) => {
    const src = images[step.file];
    const card = SERVICE_CARDS.find((service) => service.id === step.service);
    return src && card ? [{ ...step, src, name: card.name, sees: card.sees }] : [];
  });
}

export function walkthroughReady(images: Readonly<Record<string, string>> = WALKTHROUGH_IMAGES): boolean {
  return walkthroughSteps(images).length > 0;
}
