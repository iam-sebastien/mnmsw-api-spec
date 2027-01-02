import { describe, expect, it } from "vitest";
import {
  BACKUP_MANIFEST, COMPARISONS, DRILL_FACTS, DRILL_SECTIONS, DRILL_SOURCES, DRILL_STEPS, LESSONS, RESTORE_MANIFEST,
} from "./drill";

const PUBLIC_REPOSITORY = /^https:\/\/github\.com\/iam-sebastien\/mnmsw-k8s\//;

describe("the restore drill", () => {
  it("tells the steps in time order, each under its own anchor", () => {
    const times = DRILL_STEPS.map((step) => step.time.padEnd(8, ":00"));
    expect([...times].sort()).toEqual(times);
    const ids = DRILL_STEPS.map((step) => step.id);
    expect(new Set([...ids, ...DRILL_SECTIONS]).size).toBe(ids.length + DRILL_SECTIONS.length);
  });

  it("restores into a scratch namespace, without the objects that would compete with dev", () => {
    expect(RESTORE_MANIFEST).toContain("app-dev: restore-drill");
    for (const kind of ["ingresses.networking.k8s.io", "certificates.cert-manager.io", "pods", "replicasets.apps"]) {
      expect(RESTORE_MANIFEST).toContain(`- ${kind}`);
    }
    expect(RESTORE_MANIFEST).toContain("restorePVs: false");
    expect(BACKUP_MANIFEST).toContain('excludedResources: ["secrets"');
    expect(BACKUP_MANIFEST).toContain("snapshotVolumes: false");
    expect(DRILL_FACTS.find((fact) => fact.label === "Pods started")?.value).toBe("0");
  });

  it("has one finding per lesson, and states the rest as identical or expected", () => {
    const findings = COMPARISONS.filter((item) => item.outcome === "Finding");
    expect(findings.map((item) => item.object)).toEqual(["SealedSecret (registry pull)", "Namespace"]);
    expect(LESSONS).toHaveLength(findings.length);
    expect(COMPARISONS.filter((item) => item.outcome === "Expected difference")).toHaveLength(1);
  });

  it("links only to the public GitOps repository", () => {
    for (const source of DRILL_SOURCES) expect(source.href).toMatch(PUBLIC_REPOSITORY);
  });
});
