import { useState } from "react";
import { LabIllustration } from "@/components/explore/LabIllustration";
import { LayerCarousel } from "@/components/home/LayerCarousel";
import { PORTFOLIO_PROFILE } from "@/content/profile";
import { TextureButton } from "@/components/ui/texture-button";
import "@/styles/portfolio-home.css";

export function PortfolioIntro() {
  return (
    <section className="portfolio-intro shell" aria-labelledby="portfolio-intro-title">
      <div className="portfolio-intro__copy">
        <p className="portfolio-intro__role">{PORTFOLIO_PROFILE.role}</p>
        <h1 id="portfolio-intro-title">{PORTFOLIO_PROFILE.name}<span>.</span></h1>
        <p className="portfolio-intro__lede">
          I build and operate a seven-node Kubernetes platform on Proxmox, with GitOps delivery and observability.
          Explore the decisions, results and source behind the lab.
        </p>
        <div className="portfolio-intro__actions">
          <TextureButton asChild><a href="#selected-work">View selected work <span aria-hidden="true">↓</span></a></TextureButton>
          <a className="button button-quiet" href="#contact">Discuss a role <span aria-hidden="true">→</span></a>
        </div>
        <dl className="portfolio-intro__facts">
          <div><dt>Cluster nodes</dt><dd>7</dd></div>
          <div><dt>Control planes</dt><dd>3</dd></div>
          <div><dt>Workers</dt><dd>4</dd></div>
        </dl>
      </div>
      <figure className="portfolio-intro__figure">
        <div className="portfolio-intro__figure-head"><span>Lab architecture</span><span>Illustration</span></div>
        <LabIllustration decorative />
        <figcaption>
          <span>Proxmox · Kubernetes · Argo CD</span>
          <a href="/explore">Explore the lab <span aria-hidden="true">→</span></a>
        </figcaption>
      </figure>
    </section>
  );
}

/** The 3D scene starts only after a visitor opens this view. */
export function PlatformLayers({ reducedMotion }: { reducedMotion: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="platform-layers" aria-labelledby="platform-layers-summary" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary id="platform-layers-summary" className="shell" aria-label="Explore the platform layers" aria-describedby="platform-layers-description">
        <span><strong>Explore the platform layers</strong><small id="platform-layers-description">Turn the interactive orbit to inspect each layer.</small></span>
        <span className="platform-layers__toggle" aria-hidden="true" />
      </summary>
      {open && <LayerCarousel reducedMotion={reducedMotion} embedded />}
    </details>
  );
}
