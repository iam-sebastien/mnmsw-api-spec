import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FLOWS, LANES, NODES } from "@/content/architecture";
import type { usePublicStatus } from "@/hooks/usePublicStatus";
import { ArchitecturePage } from "./ArchitecturePage";

type Status = ReturnType<typeof usePublicStatus>;

const OFF: Status = { status: "unavailable", checked_at: null, loading: false, stale: true };
const app = (name: string, sync: "Synced" | "OutOfSync", health: "Healthy" | "Degraded") => ({
  name, project: "platform", namespace: name, sync, health, auto: true,
});

afterEach(() => window.history.replaceState({}, "", "/"));

describe("ArchitecturePage", () => {
  it("draws every layer and every box once, as buttons a keyboard can reach", () => {
    render(<ArchitecturePage status={OFF} />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("The whole cluster, on one page.");
    const map = screen.getByRole("group", { name: "Cluster map" });
    for (const lane of LANES) expect(within(map).getByRole("heading", { level: 2, name: lane.title })).toBeInTheDocument();
    const boxes = within(map).getAllByRole("button");
    expect(boxes).toHaveLength(NODES.length);
    for (const box of boxes) expect(box).toHaveAttribute("aria-pressed", "false");
    expect(within(map).queryByText(/Underneath/)).not.toBeInTheDocument();
  });

  it("puts the machines and the network above the services map, and the map's own heading after it", () => {
    render(<ArchitecturePage status={OFF} />);

    const headings = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(headings.slice(0, 3)).toEqual(["Machines and network", "Who can do what", "What runs on it"]);
    expect(screen.getByText("×3")).toBeInTheDocument();
    expect(screen.getByText("×4")).toBeInTheDocument();
  });

  it("starts on the path of a commit, and the other paths are one press away", () => {
    render(<ArchitecturePage status={OFF} />);

    const details = screen.getByRole("complementary", { name: "Details" });
    expect(within(details).getByRole("heading", { level: 2, name: FLOWS[0]!.label })).toBeInTheDocument();
    expect(within(details).getAllByRole("listitem").length).toBe(FLOWS[0]!.edges.length);

    const chips = within(screen.getByRole("group", { name: "Follow a path" })).getAllByRole("button");
    expect(chips.map((chip) => chip.textContent)).toEqual(FLOWS.map((flow) => flow.label));
    expect(chips[0]).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(chips[3]!);
    expect(chips[3]).toHaveAttribute("aria-pressed", "true");
    expect(within(details).getByRole("heading", { level: 2, name: FLOWS[3]!.label })).toBeInTheDocument();
  });

  it("opens a box with what it does, what it talks to and where the claim comes from", () => {
    render(<ArchitecturePage status={OFF} />);
    const map = screen.getByRole("group", { name: "Cluster map" });
    const details = screen.getByRole("complementary", { name: "Details" });

    fireEvent.click(within(map).getByRole("button", { name: /^Kyverno/ }));
    expect(within(details).getByRole("heading", { level: 2, name: "Kyverno" })).toBeInTheDocument();
    expect(within(details).getByText(/refuses application images that lack a valid Cosign signature/)).toBeInTheDocument();
    expect(within(details).getByRole("link", { name: /Kyverno policies/ })).toHaveAttribute("href", expect.stringMatching(/^https:\/\/github\.com\/iam-sebastien\/mnmsw-k8s\//));
    expect(within(details).getByRole("link", { name: /What the cluster refused/ })).toHaveAttribute("href", "/devsecops/admission");
    expect(within(map).getByRole("button", { name: /^Kyverno/ })).toHaveAttribute("aria-pressed", "true");

    // The connections are buttons too, so the map can be walked without the mouse.
    fireEvent.click(within(details).getByRole("button", { name: "This site" }));
    expect(within(details).getByRole("heading", { level: 2, name: "This site" })).toBeInTheDocument();
  });

  it("closes a box's details back to the path text, and says what is showing", () => {
    render(<ArchitecturePage status={OFF} />);
    const details = screen.getByRole("complementary", { name: "Details" });
    expect(within(details).queryByRole("button", { name: "Close" })).not.toBeInTheDocument();

    fireEvent.click(within(screen.getByRole("group", { name: "Cluster map" })).getByRole("button", { name: /^Loki/ }));
    expect(screen.getByRole("status")).toHaveTextContent("Showing Loki.");
    fireEvent.click(within(details).getByRole("button", { name: "Close" }));
    expect(within(details).getByRole("heading", { level: 2, name: FLOWS[0]!.label })).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("states a box's limit where it has one", () => {
    render(<ArchitecturePage status={OFF} />);
    fireEvent.click(within(screen.getByRole("group", { name: "Cluster map" })).getByRole("button", { name: /^Vault/ }));
    expect(within(screen.getByRole("complementary", { name: "Details" })).getByText(/No workload reads from it yet/)).toBeInTheDocument();
  });

  it("opens the box or path an address points at", () => {
    window.history.replaceState({}, "", "/architecture#argocd");
    render(<ArchitecturePage status={OFF} />);
    expect(within(screen.getByRole("complementary", { name: "Details" })).getByRole("heading", { level: 2, name: "Argo CD" })).toBeInTheDocument();
  });

  it("shows a health dot only from the live feed, and says when there is no feed", () => {
    const { rerender } = render(<ArchitecturePage status={OFF} />);
    const map = screen.getByRole("group", { name: "Cluster map" });
    for (const box of within(map).getAllByRole("button")) expect(box).toHaveAttribute("data-tone", "none");
    expect(screen.getByText(/not available right now, so none are drawn/)).toBeInTheDocument();

    rerender(<ArchitecturePage status={{
      status: "degraded", checked_at: new Date().toISOString(), loading: false, stale: false,
      applications: [app("jenkins", "OutOfSync", "Healthy"), app("loki", "Synced", "Healthy")],
    }} />);
    expect(within(map).getByRole("button", { name: /^Jenkins/ })).toHaveAttribute("data-tone", "warn");
    expect(within(map).getByRole("button", { name: /^Loki/ })).toHaveAttribute("data-tone", "good");
    expect(within(map).getByRole("button", { name: /^Tempo/ })).toHaveAttribute("data-tone", "none");
    expect(screen.queryByText(/none are drawn/)).not.toBeInTheDocument();
  });

  it("ends by leading on to the environment, and links nothing private", () => {
    const { container } = render(<ArchitecturePage status={OFF} />);
    expect(screen.getByRole("link", { name: /Explore the environment/ })).toHaveAttribute("href", "/environment");
    expect(container.textContent).not.toMatch(/\.lab\.internal|\.ts\.net|10\.10\.\d/);
    for (const link of within(container).getAllByRole("link")) expect(link.getAttribute("href") ?? "").not.toMatch(/\.lab\.internal|\.ts\.net/);
  });
});
