import { describe, expect, it } from "vitest";
import type { PublicApplication } from "@/api/status";
import { INVENTORY_NOTES, INVENTORY_SOURCES, noteFor } from "./inventory";
import { RUN_PATH, RUN_SECTIONS } from "./run";

const PUBLIC_REPOSITORY = /^https:\/\/github\.com\/iam-sebastien\/(mnmsw-api-spec|mnmsw-k8s)\//;

function application(overrides: Partial<PublicApplication>): PublicApplication {
  return { name: "app", project: "platform", namespace: "app", sync: "Synced", health: "Healthy", auto: true, ...overrides };
}

describe("inventory notes", () => {
  it("shows a note only while its application is in the state it explains", () => {
    expect(noteFor(application({ name: "mnmsw-api-spec-prod", health: "Degraded" }))?.link?.href).toBe(`${RUN_PATH}#production`);
    expect(noteFor(application({ name: "mnmsw-api-spec-prod", health: "Healthy" }))).toBeUndefined();
    expect(noteFor(application({ name: "vault", health: "Degraded" }))).toBeUndefined();
  });

  it("links notes to sections that exist and sources to the public repositories", () => {
    for (const note of INVENTORY_NOTES) {
      const [path, anchor] = (note.link?.href ?? "").split("#");
      expect(path).toBe(RUN_PATH);
      expect(RUN_SECTIONS as readonly string[]).toContain(anchor);
    }
    for (const source of INVENTORY_SOURCES) expect(source.href).toMatch(PUBLIC_REPOSITORY);
  });
});
