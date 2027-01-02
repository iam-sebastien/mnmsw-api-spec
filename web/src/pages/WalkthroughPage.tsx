import { mailtoHref } from "@/content/profile";
import { WALKTHROUGH_IMAGES, walkthroughSteps } from "@/content/walkthrough";
import { snapshotDate } from "@/snapshot";
import "@/styles/walkthrough.css";

/**
 * Inside the consoles: the Argo CD, Jenkins and Grafana screens, as screenshots, for a visitor who has no login to them.
 * Each service gets a heading and the one line the site already uses for it, then its screenshots. Only screenshots that exist
 * are shown (content/walkthrough.ts), each with the caption and date the owner approved with it. Every screenshot is captured at
 * 1600 x 1000 (content/walkthrough.ts), which is what width and height say, so the image has its shape before it has loaded.
 */
export function WalkthroughPage({ images = WALKTHROUGH_IMAGES }: { images?: Readonly<Record<string, string>> }) {
  const steps = walkthroughSteps(images);
  const services = [...new Set(steps.map((step) => step.service))];

  return (
    <main className="walkthrough shell">
      <p className="eyebrow">WALKTHROUGH</p>
      <h1>Inside the consoles.</h1>
      <p className="walkthrough-lede">
        The services behind the sign-in, as they look on the running platform. The live ones open only for an invited reviewer.
      </p>

      {services.map((service) => {
        const own = steps.filter((step) => step.service === service);
        const first = own[0]!;
        return (
          <section key={service} id={service} className="walkthrough-service" aria-labelledby={`${service}-title`}>
            <h2 id={`${service}-title`}>{first.name}</h2>
            <p className="walkthrough-sees">{first.sees}</p>
            {own.map((step) => (
              <figure key={step.file} className="walkthrough-figure">
                <div className="walkthrough-frame">
                  <img src={step.src} alt={step.alt} width={1600} height={1000} loading="lazy" decoding="async" />
                </div>
                <figcaption>
                  {step.caption} <span>Taken {snapshotDate(`${step.taken}T00:00:00Z`) ?? step.taken}.</span>
                </figcaption>
              </figure>
            ))}
          </section>
        );
      })}

      <p className="walkthrough-more">
        Want to see them live? <a className="text-link" href={mailtoHref("Access to the live environment")}>Ask for a temporary login</a>.
      </p>
    </main>
  );
}
