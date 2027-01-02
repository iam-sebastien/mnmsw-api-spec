import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
beforeEach(() => {
  vi.resetModules();
  document.body.innerHTML = '<div id="root"></div>';
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
});

describe("frontend entry point", () => {
  it("mounts the React application into the configured root", async () => {
    await import("./main");
    expect(await screen.findByRole("heading", { level: 1, name: "I run a seven-node Kubernetes platform with GitOps delivery." })).toBeInTheDocument();
  });

  it("fails visibly if the document has no application root", async () => {
    document.body.innerHTML = "";
    await expect(import("./main")).rejects.toThrow("React application root is missing");
  });
});
