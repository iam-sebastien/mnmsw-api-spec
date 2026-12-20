import { describe, expect, it } from "vitest";
import {
  ADMISSION_LAYERS, ADMISSION_REQUESTS, ADMISSION_SECTIONS, ADMISSION_SOURCES,
} from "./admission";
import { RUN_DIGEST, RUN_PATH } from "./run";

const PUBLIC_REPOSITORY = /^https:\/\/github\.com\/iam-sebastien\/(mnmsw-api-spec|mnmsw-k8s)\//;

describe("the admission requests", () => {
  it("records two refusals, one clean admission and one admission with warnings", () => {
    expect(ADMISSION_REQUESTS.map((request) => request.verdict)).toEqual([
      "Refused", "Admitted", "Refused", "Admitted, with warnings",
    ]);
    const warned = ADMISSION_REQUESTS.find((request) => request.verdict === "Admitted, with warnings");
    expect(warned?.answer.filter((line) => line.startsWith("Warning:"))).toHaveLength(5);
    const clean = ADMISSION_REQUESTS.find((request) => request.verdict === "Admitted");
    expect(clean?.answer.join(" ")).not.toMatch(/Warning|denied|forbidden/i);
  });

  it("quotes a denial for every refusal, and the policy that gave it", () => {
    for (const request of ADMISSION_REQUESTS.filter((item) => item.verdict === "Refused")) {
      expect(request.answer.join(" "), request.id).toMatch(/denied the request|is forbidden/);
    }
    const production = ADMISSION_REQUESTS.find((request) => request.namespace === "app-prod");
    expect(production?.answer.join(" ")).toContain("verify-mnmsw-api-spec-qa-attestation");
    expect(production?.answer.join(" ")).toContain("Found: 0, Expected 1");
  });

  it("sends production and dev the same image: the one the run page follows", () => {
    const signed = ADMISSION_REQUESTS.filter((request) => request.id !== "public-latest");
    for (const request of signed) expect(request.sent[0], request.id).toContain(RUN_DIGEST.slice(0, 19));
    expect(ADMISSION_REQUESTS[0].evidence.map((item) => item.href)).toContain(RUN_PATH);
  });

  it("hides the private registry and the webhook's internal name", () => {
    const text = ADMISSION_REQUESTS.flatMap((request) => [...request.sent, ...request.answer]).join("\n");
    expect(text).not.toMatch(/lab\.internal|\.svc\b|\/private\/|\/Users\//);
    expect(text).toContain("<private registry>");
  });

  it("gives every request its own anchor and links only public sources or this site", () => {
    const ids = ADMISSION_REQUESTS.map((request) => request.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(ADMISSION_SECTIONS as readonly string[]).not.toContain(id);
    const links = [...ADMISSION_REQUESTS.flatMap((request) => request.evidence), ...ADMISSION_SOURCES];
    for (const item of links) {
      if (item.href.startsWith("/")) expect(item.href).toBe(RUN_PATH);
      else expect(item.href).toMatch(PUBLIC_REPOSITORY);
    }
  });

  it("lists exactly three checks that deny", () => {
    expect(ADMISSION_LAYERS.filter((layer) => layer.action === "Deny").map((layer) => layer.check)).toEqual([
      "Pod Security, baseline", "Pipeline signature", "Signed QA attestation",
    ]);
  });
});
