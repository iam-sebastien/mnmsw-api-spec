import { readFileSync, readdirSync, statSync } from "node:fs";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Wordmark } from "@/brand/BrandLogo";

/** A browser's page translation would turn `kubectl get pods` and the name of the site into another language's words; translate="no" leaves them alone. */
describe("what a page translation must leave alone", () => {
  it("includes the wordmark", () => {
    const { container } = render(<Wordmark />);
    expect(container.querySelector(".wordmark")).toHaveAttribute("translate", "no");
  });

  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = `${dir}/${name}`;
      if (statSync(path).isDirectory()) return files(path);
      return /\.tsx$/.test(name) && !/\.test\.tsx$/.test(name) ? [path] : [];
    });

  it('includes every code, pre, kbd and samp element the pages write, each marked on the line that opens it', () => {
    const unmarked: string[] = [];
    let seen = 0;
    for (const path of files("src")) {
      readFileSync(path, "utf8").split("\n").forEach((line, at) => {
        if (!/<(pre|code|kbd|samp)[\s>]/.test(line)) return;
        seen += 1;
        if (!line.includes('translate="no"')) unmarked.push(`${path}:${at + 1}`);
      });
    }
    expect(seen).toBeGreaterThan(1);
    expect(unmarked).toEqual([]);
  });
});
