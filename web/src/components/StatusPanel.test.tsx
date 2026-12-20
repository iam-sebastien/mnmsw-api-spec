import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusPanel } from "./StatusPanel";

describe("StatusPanel", () => {
  it("labels a live healthy response and its checked time", () => {
    render(<StatusPanel status="healthy" checkedAt="2026-12-19T12:00:00Z" stale={false} />);

    expect(screen.getByRole("status")).toHaveTextContent("Healthy");
    expect(screen.getByText(/checked/i)).toBeInTheDocument();
  });

  it("does not present stale data as live", () => {
    render(<StatusPanel status="healthy" checkedAt="2026-12-19T12:00:00Z" stale />);

    expect(screen.getByRole("status")).toHaveTextContent("Stale");
    expect(screen.getByRole("status")).toHaveTextContent("Healthy");
  });

  it("renders an explicit unavailable state without a green status", () => {
    render(<StatusPanel status="unavailable" checkedAt={null} stale />);

    expect(screen.getByRole("status")).toHaveTextContent("Unavailable");
    expect(screen.getByText(/no live status/i)).toBeInTheDocument();
  });
});
