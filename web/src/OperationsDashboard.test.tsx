import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OperationsDashboard } from "./OperationsDashboard";

const mocks = vi.hoisted(() => ({
  init: vi.fn(),
  updateToken: vi.fn(),
  fetchOidcConfig: vi.fn(),
  isOperationsHost: vi.fn(),
}));

vi.mock("keycloak-js", () => ({
  default: class MockKeycloak {
    token = "test-access-token-that-is-not-real";
    init = mocks.init;
    updateToken = mocks.updateToken;
  },
}));

vi.mock("./auth/config", () => ({
  fetchOidcConfig: mocks.fetchOidcConfig,
  isOperationsHost: mocks.isOperationsHost,
}));

vi.mock("./components/ClusterTopology", () => ({
  ClusterTopology: ({ nodes }: { nodes: Array<{ name: string }> }) => (
    <div data-testid="live-topology">Topology visualization {nodes.map((node) => node.name).join(", ")}</div>
  ),
}));

const overview = {
  checked_at: "2026-12-19T12:00:00Z",
  sources: { kubernetes: "healthy", argocd: "healthy", workloads: "healthy", prometheus: "healthy" },
  nodes: [{ name: "node-from-api", ready: true, version: "v1.34.13" }],
  applications: [{ name: "app-from-api", namespace: "app-dev", health: "Healthy", sync: "Synced", revision: "abc" }],
  workloads: [{ name: "web", namespace: "app-dev", desired: 1, ready: 1, available: 1, updated: 1 }],
  pods: [{ name: "web-pod", namespace: "app-dev", phase: "Running", restarts: 0 }],
  metrics: { cpu_cores: 0.5, memory_bytes: 4096 },
  integrations: { jenkins: "unavailable" },
  reviewer_links: [
    { id: "argocd", label: "Argo CD", href: "https://argocd.lab.internal/applications" },
    { id: "jenkins", label: "Jenkins", href: "https://jenkins.lab.internal/" },
    { id: "homepage", label: "Homepage", href: "https://homepage.lab.internal/" },
  ],
};

function response(payload: unknown, status = 200) {
  return { ok: status === 200, status, json: async () => payload };
}

beforeEach(() => {
  mocks.init.mockResolvedValue(true);
  mocks.updateToken.mockResolvedValue(true);
  mocks.fetchOidcConfig.mockResolvedValue({
    issuer: "https://keycloak.lab.internal/realms/homelab",
    clientId: "platform-lab",
  });
  mocks.isOperationsHost.mockReturnValue(true);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response(overview)));
});

afterEach(() => vi.unstubAllGlobals());

describe("private operations dashboard", () => {
  it("loads live API data after Keycloak authentication", async () => {
    render(<OperationsDashboard />);

    expect(await screen.findByText("app-from-api")).toBeInTheDocument();
    expect(screen.getByTestId("live-topology")).toHaveTextContent("node-from-api");
    expect(screen.getByText("web-pod")).toBeInTheDocument();
    expect(screen.getByText("0.5 cores")).toBeInTheDocument();
    expect(screen.getByTestId("live-topology")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open argo cd/i })).toHaveAttribute(
      "href",
      "https://argocd.lab.internal/applications",
    );
    expect(screen.getByRole("link", { name: /jenkins.*viewer access/i })).toHaveAttribute(
      "href",
      "https://jenkins.lab.internal/",
    );
    const homepageLink = screen.getByRole("link", { name: /open homepage/i });
    expect(homepageLink).toHaveAttribute("href", "https://homepage.lab.internal/");
    expect(homepageLink).toHaveAttribute("target", "_blank");
    expect(homepageLink).toHaveTextContent(/platform directory/i);
    expect(fetch).toHaveBeenCalledWith("/api/ops/overview", expect.objectContaining({ cache: "no-store" }));
  });

  it("on the public host points to Explore environment, by that page's own name, and shows no private data", () => {
    mocks.isOperationsHost.mockReturnValue(false);
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);

    render(<OperationsDashboard />);

    expect(screen.getByRole("link", { name: /Explore environment/ })).toHaveAttribute("href", "/environment");
    expect(screen.queryByText(/How reviewer access works/i)).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("does not fetch private data when Keycloak configuration is absent", async () => {
    mocks.fetchOidcConfig.mockResolvedValue(null);
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);

    render(<OperationsDashboard />);

    expect(await screen.findByText(/keycloak client configuration is not available/i)).toBeInTheDocument();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("renders forbidden and unauthorized responses without private details", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response({ error: "denied" }, 403)));
    const { unmount } = render(<OperationsDashboard />);
    expect(await screen.findByText(/does not have platform read-only access/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /open argo cd/i })).not.toBeInTheDocument();
    unmount();

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response({ error: "denied" }, 401)));
    render(<OperationsDashboard />);
    expect(await screen.findByText(/sign-in is required/i)).toBeInTheDocument();
  });

  it("fails closed when identity, network, or response data is unavailable", async () => {
    mocks.init.mockResolvedValue(false);
    const { unmount } = render(<OperationsDashboard />);
    expect(await screen.findByText(/sign-in is required/i)).toBeInTheDocument();
    unmount();

    mocks.init.mockResolvedValue(true);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    render(<OperationsDashboard />);
    expect(await screen.findByText(/identity or live cluster data is unavailable/i)).toBeInTheDocument();
  });
});
