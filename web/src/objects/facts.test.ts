import { describe, expect, it } from "vitest";
import { EVIDENCE } from "@/content/evidence";
import { tiles } from "@/night/content";
import { factsFor } from "./facts";

describe("what each small object is built from", () => {
  it("has an object for every page of evidence, read from the words the row prints", () => {
    for (const link of EVIDENCE) expect(factsFor(link.href), link.href).not.toBeNull();
  });

  it("reads the numbers from the row's own figure and caption", () => {
    const byHref = Object.fromEntries(tiles().map((tile) => [tile.href, tile]));
    expect(byHref["/kubernetes"]!.caption).toBe("3 control planes, 4 workers");
    expect(factsFor("/kubernetes")).toEqual({ kind: "wheel", controlPlanes: 3, workers: 4 });
    expect(byHref["/ci-cd"]!.figure).toBe("1 hour 46 minutes");
    expect(factsFor("/ci-cd")).toEqual({ kind: "stopwatch", hours: 1, minutes: 46 });
    expect(byHref["/devsecops"]!.figure).toBe("2 of 4 refused");
    expect(factsFor("/devsecops")).toEqual({ kind: "gate", refused: 2, total: 4 });
    expect(factsFor("/observability")).toEqual({ kind: "towers", signals: 3 });
    expect(factsFor("/live")).toEqual({ kind: "cluster" });
    expect(factsFor("/kubernetes/restore-drill")).toEqual({ kind: "drums" });
  });

  it("has nothing for a page that is not one of the six", () => {
    expect(factsFor("/about")).toBeNull();
    expect(factsFor("/nowhere")).toBeNull();
  });
});
