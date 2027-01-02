import { describe, expect, it } from "vitest";
import mainPy from "../../app/main.py?raw";
import { ALLOWED_HOSTS, privateNames, reduceStatus, savedRoutes, spaRoutes, type SavedStatus } from "../scripts/snapshot-lib";

const GOOD = {
  status: "healthy",
  checked_at: "2026-12-19T12:00:00Z",
  applications: [{ name: "app-01", project: "platform", namespace: "ns-01", sync: "Synced", health: "Healthy", auto: true }],
};

const copy = (text: string) => {
  const result = reduceStatus(text);
  if (!("copy" in result)) throw new Error(`expected a copy, got: ${result.problems.join("; ")}`);
  return result.copy;
};
const problems = (text: string) => {
  const result = reduceStatus(text);
  return "problems" in result ? result.problems : [];
};

describe("saved copy build: which addresses get a page", () => {
  it("reads the server's own list of browser routes", () => {
    const routes = spaRoutes(mainPy);

    expect(routes.length).toBeGreaterThan(15);
    expect(routes).toEqual(expect.arrayContaining(["/skills", "/environment"]));
    expect(routes.every((route) => route.startsWith("/"))).toBe(true);
  });

  it("leaves out the private dashboard and its older address, and nothing else", () => {
    const all = spaRoutes(mainPy);
    const saved = savedRoutes(mainPy);

    expect(saved).not.toContain("/dashboard");
    expect(saved).not.toContain("/ops");
    expect(all.filter((route) => !saved.includes(route)).sort()).toEqual(["/dashboard", "/ops"]);
  });

  it("finds nothing, rather than guessing, in a file that is not the server", () => {
    expect(spaRoutes("print('hello')")).toEqual([]);
  });
});

describe("saved copy build: names that must not reach a public host", () => {
  it("lets the one host the public bundle names on purpose through, and not the four services, whose addresses the server sends", () => {
    expect([...ALLOWED_HOSTS]).toEqual(["keycloak.lab.internal"]);
    expect(privateNames([...ALLOWED_HOSTS].map((host) => `https://${host}/`).join(" "))).toEqual([]);
    for (const service of ["argocd", "jenkins", "grafana", "homepage"]) expect(privateNames(`https://${service}.lab.internal/`)).toEqual([`${service}.lab.internal`]);
  });

  it("finds any other lab host, a tailnet host, a node address and an in-cluster service name", () => {
    const text = "see https://example-service.lab.internal/ and node-3.tail1234.ts.net or 10.10.250.250 and platform-lab-api.app-dev.svc plus db.ns.svc.cluster.local";

    expect(privateNames(text)).toEqual([
      "10.10.250.250", "db.ns.svc.cluster.local", "example-service.lab.internal", "node-3.tail1234.ts.net", "platform-lab-api.app-dev.svc",
    ]);
  });

  it("does not mistake ordinary words and files for them", () => {
    expect(privateNames("logo.svg, a 10.5 percent rise, 10.1.2.3, version 1.10.10 and the word advisory")).toEqual([]);
  });
});

describe("saved copy build: what goes into status.json", () => {
  it("keeps the approved fields and nothing the feed did not promise", () => {
    const saved = copy(JSON.stringify({
      ...GOOD,
      nodes: [{ name: "node-secret" }],
      applications: [{ ...GOOD.applications[0], repo: "https://example.invalid/private.git", extra: 1 }],
    }));

    expect(saved).toEqual<SavedStatus>(GOOD as SavedStatus);
    expect(JSON.stringify(saved)).not.toMatch(/node-secret|private\.git|extra/);
  });

  it("drops an application whose name is not a Kubernetes name, and falls back to Unknown for a state it does not know", () => {
    const saved = copy(JSON.stringify({
      ...GOOD,
      applications: [
        GOOD.applications[0],
        { ...GOOD.applications[0], name: "Not A Name" },
        { ...GOOD.applications[0], name: "app-02", sync: "Syncing", health: "Great", auto: "yes" },
        "app-03",
      ],
    }));

    expect(saved.applications.map((app) => app.name)).toEqual(["app-01", "app-02"]);
    expect(saved.applications[1]).toMatchObject({ sync: "Unknown", health: "Unknown", auto: false });
  });

  it("refuses a file that is not a feed copy, and says why", () => {
    expect(problems("not json")).toEqual(["the file is not JSON"]);
    expect(problems("[]")).toEqual(["the file is not a JSON object"]);
    expect(problems(JSON.stringify({ ...GOOD, status: "unavailable" })).join(" ")).toMatch(/healthy.*degraded/);
    expect(problems(JSON.stringify({ ...GOOD, checked_at: "yesterday" })).join(" ")).toMatch(/checked_at/);
    expect(problems(JSON.stringify({ ...GOOD, applications: [] })).join(" ")).toMatch(/applications/);
    expect(problems(JSON.stringify({ ...GOOD, applications: [{ name: "BAD" }] }))).toEqual(["no application in the file has a usable name"]);
  });

  it("refuses a file with a private name anywhere in it, even in a field it would have dropped", () => {
    const leaky = JSON.stringify({ ...GOOD, note: "from node-3.tail1234.ts.net at 10.10.250.250" });
    expect(problems(leaky).join(" ")).toMatch(/10\.10\.250\.250.*node-3\.tail1234\.ts\.net/);

    const host = JSON.stringify({ ...GOOD, note: "https://argocd.lab.internal/applications" });
    expect(problems(host).join(" ")).toMatch(/lab host name/);
  });
});
