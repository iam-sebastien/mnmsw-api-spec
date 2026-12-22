/**
 * Public portfolio details. Everything here is published, so add only what is meant to be seen.
 * The owner chose to publish the email address and the LinkedIn profile on 2026-12-21; the phone number stays off the site.
 * `booking` stays empty until there is a scheduling link: the Get in touch block shows only what is filled in.
 */
export const PORTFOLIO_PROFILE = {
  name: "Sebastien",
  role: "Platform engineer",
  github: "https://github.com/iam-sebastien",
  linkedin: "https://www.linkedin.com/in/atemnkeng-sebastien-44900a25a",
  contactEmail: "atemnkengs@gmail.com",
  booking: "",
};

/** A mailto link to the published address, with a subject line the owner can filter on. */
export function mailtoHref(subject: string): string {
  return `mailto:${PORTFOLIO_PROFILE.contactEmail}?subject=${encodeURIComponent(subject)}`;
}
