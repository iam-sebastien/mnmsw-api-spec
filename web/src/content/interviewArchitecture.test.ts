import { describe, expect, it } from "vitest";
import { EDGES, FLOWS, NODES, nodeById } from "./architecture";
import { CLUSTER_NOTE, CLUSTER_ROLES, ROLE_ROWS, ROLE_RULE, STACK_SOURCES, STACK_UNDOCUMENTED } from "./infrastructure";
import { questionsFor } from "./interview";

const BOOK = questionsFor("architecture");
const byId = (id: string) => {
  const found = BOOK.find((question) => question.id === id);
  if (!found) throw new Error(`No question ${id}`);
  return found;
};

describe("the architecture book", () => {
  it("asks about every part on the map, once, in the map's order", () => {
    const parts = BOOK.filter((question) => NODES.some((node) => question.id === `architecture-${node.id}`));

    expect(parts.map((question) => question.id)).toEqual(NODES.map((node) => `architecture-${node.id}`));
    expect(NODES).toHaveLength(30);
  });

  it("answers each part with its name and the map's own sentence, and carries the limit, files and page the map gives it", () => {
    for (const node of NODES) {
      const question = byId(`architecture-${node.id}`);

      expect(question.answer, node.id).toEqual([`${node.label}: ${node.what}`]);
      expect(question.limit, node.id).toBe(node.scope);
      expect(question.sources, node.id).toEqual(node.evidence);
      expect(question.follow, node.id).toEqual(node.follow ?? { label: "The architecture map", href: "/architecture" });
    }
  });

  it("states the limits the map states: Vault is not read by any workload, the mesh stops at the demo, the bucket shares the host", () => {
    expect(byId("architecture-vault").limit).toBe("No workload reads from it yet.");
    expect(byId("architecture-mesh-demo").limit).toBe("The application namespaces are not meshed yet.");
    expect(byId("architecture-seaweedfs").limit).toMatch(/same physical host/);
    expect(BOOK.filter((question) => question.limit)).toHaveLength(NODES.filter((node) => node.scope).length);
  });

  it("answers each of the four paths with its own sentence, then every step as the map labels it", () => {
    for (const flow of FLOWS) {
      const question = byId(`architecture-path-${flow.id}`);
      const [blurb, steps] = question.answer;

      expect(question.answer, flow.id).toHaveLength(2);
      expect(blurb, flow.id).toBe(flow.blurb);
      for (const id of flow.edges) {
        const edge = EDGES.find((candidate) => candidate.id === id)!;
        expect(steps, `${flow.id}: ${id}`).toContain(`${nodeById(edge.from).label} to ${nodeById(edge.to).label} (${edge.label})`);
      }
      expect(steps.endsWith("."), flow.id).toBe(true);
      expect(steps.split("; "), flow.id).toHaveLength(flow.edges.length);
    }
    expect(FLOWS.map((flow) => flow.id)).toEqual(["delivery", "access", "signals", "recovery"]);
  });

  it("answers who can do what with the repository's own rule and each row of its table", () => {
    const question = byId("architecture-access-roles");

    expect(question.answer[0]).toBe(ROLE_RULE);
    expect(question.answer.slice(1)).toHaveLength(ROLE_ROWS.length);
    for (const row of ROLE_ROWS) expect(question.answer).toContain(`${row.group}: ${row.role}. Where: ${row.where}.`);
    expect(question.sources).toEqual(STACK_SOURCES.filter((source) => source.label === "docs/rbac.md"));
    expect(question.sources).toHaveLength(1);
  });

  it("answers what the nodes do with the counts and lines the map gives, and what the public repositories leave out in the page's words", () => {
    const nodes = byId("architecture-nodes");
    for (const role of CLUSTER_ROLES) expect(nodes.answer).toContain(`${role.title}: ${role.count}. ${role.line}`);
    expect(nodes.answer.at(-1)).toBe(CLUSTER_NOTE);
    expect(nodes.sources).toEqual(STACK_SOURCES.filter((source) => source.label === "Bootstrap with kubeadm"));
    expect(nodes.sources).toHaveLength(1);

    expect(byId("architecture-undocumented").answer).toEqual([STACK_UNDOCUMENTED]);
    expect(STACK_UNDOCUMENTED).toMatch(/owner's word/);
  });

  it("says nothing the map does not: no answer is longer than the map's own text for it", () => {
    for (const node of NODES) {
      const answer = byId(`architecture-${node.id}`).answer.join(" ");

      expect(answer.length, node.id).toBe(node.label.length + 2 + node.what.length);
    }
  });
});
