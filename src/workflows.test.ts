// The repository's own workflows (.github/workflows, `router/.github/workflows` inside hubnx Agent's repository). A
// `run:` written on one line is a YAML plain value, which can't hold ": ": GitHub then can't read the file and
// fails a run on every push without saying where (2026-12-18: publish.yml's version check, `? 0 : 1`).
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const folder = path.join(import.meta.dirname, "..", ".github", "workflows");
const workflows = readdirSync(folder).filter((name) => name.endsWith(".yml")).map((name) => ({ name, text: readFileSync(path.join(folder, name), "utf8") }));

/** One-line values a YAML reader takes for something else: a plain value holding ": ", unquoted. */
function unreadableOneLiners(text: string): string[] {
  return text
    .split("\n")
    .map((line) => /^\s*(?:- )?[\w-]+:\s+(?![|>"'])(.*)$/.exec(line)?.[1] ?? "")
    // What follows " #" is a comment; the value before it can't hold ": ".
    .filter((value) => /: /.test(value.split(/\s#/)[0]!));
}

describe("the workflows", () => {
  it("are found: test and publish", () => expect(workflows.map((each) => each.name).sort()).toEqual(["publish.yml", "test.yml"]));

  it("write every one-line value so YAML reads it as written", () => {
    for (const { name, text } of workflows) expect(unreadableOneLiners(text), name).toEqual([]);
    expect(unreadableOneLiners(`        run: node -e 'x ? 0 : 1'`)).toHaveLength(1);
    expect(unreadableOneLiners(`      - uses: actions/checkout@abc # v7.0.1`)).toEqual([]);
  });

  it("publish a packed file by its path, never a name npm reads as GitHub's owner/repo (v0.1.2's run, 12-21)", () => {
    const publish = workflows.find((each) => each.name === "publish.yml")!.text;
    const targets = [...publish.matchAll(/npm publish (\S+)/g)].map((match) => match[1]!);
    expect(targets).toHaveLength(1);
    for (const target of targets) expect(target).toMatch(/^(\.{1,2}\/|\/)/);
  });
});
