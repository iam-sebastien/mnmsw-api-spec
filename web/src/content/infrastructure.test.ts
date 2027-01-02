import { describe, expect, it } from "vitest";
import { FOUNDATION } from "./architecture";
import {
  CLUSTER_NOTE, CLUSTER_ROLES, INFRA_NOTE, ROLE_ROWS, ROLE_RULE, STACK, STACK_SOURCES, STACK_UNDOCUMENTED,
} from "./infrastructure";

const everyString = [
  ...STACK.flatMap((layer) => [layer.title, layer.kicker, ...layer.boxes.flatMap((box) => [box.title, box.line])]),
  ...CLUSTER_ROLES.flatMap((role) => [role.title, role.line]),
  CLUSTER_NOTE, ROLE_RULE, INFRA_NOTE, STACK_UNDOCUMENTED,
  ...ROLE_ROWS.flatMap((row) => [row.group, row.role, row.where]),
  ...STACK_SOURCES.map((source) => source.label),
];

describe("infrastructure content", () => {
  it("runs from the visitor's device down to the hardware, in six layers", () => {
    expect(STACK.map((layer) => layer.id)).toEqual(["outside", "ways", "front", "cluster", "virtual", "hardware"]);
  });

  it("keeps every box to a title and one short line", () => {
    for (const box of STACK.flatMap((layer) => layer.boxes)) {
      expect(box.title.length).toBeGreaterThan(0);
      expect(box.line.length).toBeLessThanOrEqual(120);
    }
  });

  it("draws the same cluster the services map stands on", () => {
    expect(CLUSTER_ROLES.map((role) => role.count)).toEqual([FOUNDATION.controlPlanes, FOUNDATION.workers]);
    expect(STACK.find((layer) => layer.id === "cluster")!.kicker).toMatch(/^seven nodes/);
  });

  it("shows the HAProxy pair as virtual machines on the one host, and says that is the owner's word", () => {
    const front = STACK.find((layer) => layer.id === "front")!.boxes[0]!;
    const virtual = STACK.find((layer) => layer.id === "virtual")!.boxes[0]!;

    expect(front.line).toMatch(/virtual machine/);
    expect(virtual.line).toMatch(/seven nodes and both API front-door machines as virtual machines/);
    expect(STACK_UNDOCUMENTED).toMatch(/owner's word/);
  });

  it("names the server's model once, at the bottom, and says where that comes from", () => {
    const hardware = STACK.find((layer) => layer.id === "hardware")!;

    expect(hardware.boxes.map((box) => box.title)).toEqual(["Dell PowerEdge R740"]);
    expect(hardware.boxes[0]!.line).toMatch(/both front-door machines/);
    expect(STACK.filter((layer) => layer.id !== "hardware").flatMap((layer) => layer.boxes).map((box) => box.title + box.line).join(" "))
      .not.toMatch(/dell|poweredge|r740/i);
    expect(STACK_UNDOCUMENTED).toMatch(/server model are not in the public repositories/);
    expect(STACK_UNDOCUMENTED).toMatch(/Dell PowerEdge R740, is the owner's word/);
  });

  it("carries the repository's six role bindings, with the four groups", () => {
    expect(ROLE_ROWS).toHaveLength(6);
    expect(new Set(ROLE_ROWS.map((row) => row.group))).toEqual(new Set(["platform-admins", "readonly", "sre", "developers"]));
    expect(ROLE_ROWS.filter((row) => row.role === "cluster-admin")).toEqual([
      { group: "platform-admins", role: "cluster-admin", where: "The whole cluster" },
    ]);
  });

  it("names no node, address, tailnet or private host, and gives no hardware specs", () => {
    for (const text of everyString) {
      expect(text).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
      expect(text).not.toMatch(/\.ts\.net|\.lab\.internal|\.svc\b/);
      expect(text).not.toMatch(/\bk8s-(cp|wrk)\d|\btaila\w+/i);
      expect(text).not.toMatch(/xeon|\bcpus?\b|\bram\b|\d\s?(gb|tb|ghz)\b/i);
    }
  });

  it("links only to the public repositories", () => {
    for (const source of STACK_SOURCES) expect(source.href).toMatch(/^https:\/\/github\.com\/iam-sebastien\/mnmsw-k8s\//);
  });
});
