import { describe, expect, it } from "vitest";
import { mailtoHref, PORTFOLIO_PROFILE } from "./profile";

describe("PORTFOLIO_PROFILE", () => {
  it("publishes a valid email address and a LinkedIn profile, and a booking link only when it is real", () => {
    expect(PORTFOLIO_PROFILE.contactEmail).toMatch(/^[^\s@]+@[^\s@]+\.[^\s@]+$/);
    expect(PORTFOLIO_PROFILE.linkedin).toMatch(/^https:\/\/www\.linkedin\.com\/in\/[a-z0-9-]+$/);
    expect(PORTFOLIO_PROFILE.booking === "" || /^https:\/\/[^\s]+$/.test(PORTFOLIO_PROFILE.booking)).toBe(true);
  });

  it("never carries a phone number", () => {
    for (const value of Object.values(PORTFOLIO_PROFILE)) expect(value).not.toMatch(/\+?\d[\d\s().-]{8,}\d/);
  });

  it("builds a mailto link with an encoded subject", () => {
    expect(mailtoHref("Access to the live environment"))
      .toBe(`mailto:${PORTFOLIO_PROFILE.contactEmail}?subject=Access%20to%20the%20live%20environment`);
  });
});
