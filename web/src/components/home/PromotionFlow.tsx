import { useEffect, useRef, useState } from "react";
import { ENVIRONMENTS, PROMOTION_STEPS } from "@/content/home";

/**
 * Dev, staging, prod and rollback as steps that scroll past a sticky illustration of where the digest is. The panel
 * repeats what the steps say, so it is hidden from assistive technology; on narrow screens it is not shown.
 */
export function PromotionFlow() {
  const [active, setActive] = useState(0);
  const steps = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
      }
    }, { rootMargin: "-45% 0px -45% 0px" });
    for (const step of steps.current) if (step) observer.observe(step);
    return () => observer.disconnect();
  }, []);

  const step = PROMOTION_STEPS[active];

  return (
    <section className="promotion" aria-labelledby="promotion-title">
      <div className="shell promotion__grid">
        <div className="promotion__intro">
          <h2 id="promotion-title">The same digest, promoted three times.</h2>
          <p>Nothing is rebuilt between environments. Each promotion is a pull request that changes one value: the image digest.</p>
        </div>
        <ol className="promotion__steps">
          {PROMOTION_STEPS.map((item, index) => (
            <li
              key={item.title}
              data-step={index}
              ref={(element) => { steps.current[index] = element; }}
              className={index === active ? "is-active" : undefined}
            >
              <p className="promotion__env">{item.env}</p>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
              <p className="promotion__gate"><span>Gate</span>{item.gate}</p>
            </li>
          ))}
        </ol>
        <figure className="promotion__panel" aria-hidden="true">
          <figcaption>Illustration: where the digest is at this step</figcaption>
          <ul>
            {ENVIRONMENTS.map((env, index) => (
              <li key={env} className={env === step.env ? "is-current" : undefined}>
                <span className="promotion__panel-env">{env}</span>
                <span key={`${active}-${env}`} className="promotion__panel-state">{step.panel[index]}</span>
              </li>
            ))}
          </ul>
        </figure>
      </div>
    </section>
  );
}
