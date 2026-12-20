import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ArchitectureExplorer } from "./ArchitectureExplorer";

describe("public architecture explorer", () => {
  it("explains the actual architecture and labels it as a reference, not live inventory", () => {
    render(<ArchitectureExplorer />);

    expect(screen.getByRole("heading", { name: "Trace the platform." })).toBeInTheDocument();
    expect(screen.getByText(/architecture reference, not a live resource inventory/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "GitHub Actions validation" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Jenkins release pipeline" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kubernetes runtime" })).toBeInTheDocument();
  });

  it("reveals a selected component's role and public source evidence", () => {
    render(<ArchitectureExplorer />);

    fireEvent.click(screen.getByRole("button", { name: "Jenkins release pipeline" }));

    expect(screen.getByRole("heading", { name: "Jenkins release pipeline", level: 3 })).toBeInTheDocument();
    expect(screen.getByText(/controlled release build/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view sanitized CI\/CD boundary/i })).toHaveAttribute(
      "href",
      "/assets/ci-to-cd-boundary.svg",
    );
  });

  it("keeps internal addresses and live resource identifiers out of the public map", () => {
    const { container } = render(<ArchitectureExplorer />);
    const text = container.textContent ?? "";

    expect(text).not.toMatch(/(?:\d{1,3}\.){3}\d{1,3}|\.svc(?:\.cluster\.local)?|\.ts\.net|k8s-(?:cp|wrk)\d+/i);
    expect(text).not.toMatch(/\b(?:Healthy|Synced|Ready)\b/);
  });

  it("keeps component selection available in the reduced-motion and no-WebGL fallback", () => {
    render(<ArchitectureExplorer />);

    const button = screen.getByRole("button", { name: "Prometheus observability" });
    fireEvent.click(button);

    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "Prometheus observability", level: 3 })).toBeInTheDocument();
    expect(screen.getByText(/public pages receive only an aggregate status/i)).toBeInTheDocument();
  });
});
