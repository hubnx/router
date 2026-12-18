// The main entry runs in a browser (docs/decisions/model-package.md › Entries): it and every file it reaches may use only
// web-standard APIs, and so may the host entry (src/host.ts). This follows every static import from src/index.ts and
// src/host.ts and fails on any that names Node, so a
// `node:http` slipped into a provider fails here, naming the file, and not in someone's browser. What needs Node is in
// the entry `./node` (src/node.ts), which this test doesn't follow.
import { existsSync, readFileSync } from "node:fs";
import { builtinModules } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { computedImport, importsIn, sourceFolder, withoutComments } from "./testing/source-text.ts";

/** Node's built-ins by their bare names (`fs`, `fs/promises`, `child_process`…), which `node:` is optional for. */
const bareBuiltins = new Set(builtinModules);

const isNodeBuiltin = (specifier: string) => specifier.startsWith("node:") || bareBuiltins.has(specifier);

/** Each import of Node in the files `entry` reaches, as "file imports specifier". */
function nodeImportsReachableFrom(entry: string): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const visit = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    if (!existsSync(file)) throw new Error(`${path.relative(sourceFolder, file)} is imported but isn't there`);
    for (const specifier of importsIn(readFileSync(file, "utf8"))) {
      if (isNodeBuiltin(specifier)) problems.push(`${path.relative(sourceFolder, file)} imports ${specifier}`);
      else if (specifier.startsWith(".")) visit(path.resolve(path.dirname(file), specifier));
    }
  };
  visit(entry);
  return problems;
}

describe("the main entry is for a browser", () => {
  it("imports nothing from Node, in any file it reaches", () => {
    expect(nodeImportsReachableFrom(path.join(sourceFolder, "index.ts"))).toEqual([]);
  });

  // The host entry adds a key to a request; a Tauri or browser host runs it as it is, so it is held to the same rule.
  it("keeps the host entry free of Node too", () => {
    expect(nodeImportsReachableFrom(path.join(sourceFolder, "host.ts"))).toEqual([]);
  });

  it("finds each way of naming Node, so the check above can't pass by missing one", () => {
    const sample = `
      // import { x } from "node:fake-in-a-comment";
      import { createServer, type Server } from "node:http";
      import {
        randomUUID,
      } from "crypto";
      import type { Stats } from "fs/promises";
      import "node:os";
      export * from "node:url";
      export { readFile } from "node:fs/promises";
      const later = await import("child_process");
      import { fine } from "./fine.ts";
      const url = "https://example.com/not-a-comment"; import{tight}from"node:net";
      const glob = "src/*.ts"; export*from'node:dns';
      const quoted = await import(\`node:zlib\`);
      /* a */ const worked = await import(name);
    `;
    expect(importsIn(sample)).toEqual(["node:http", "crypto", "fs/promises", "node:os", "node:url", "node:fs/promises", "./fine.ts", "node:net", "node:dns", "child_process", "node:zlib", computedImport]);
    expect(importsIn(sample).filter(isNodeBuiltin)).toEqual(["node:http", "crypto", "fs/promises", "node:os", "node:url", "node:fs/promises", "node:net", "node:dns", "child_process", "node:zlib"]);
  });

  it("reads a comment as TypeScript does: not inside a string, a template or a regular expression (the key review, 2026-12-18)", () => {
    const sample = 'const a = "a//b"; headers.set("authorization", key);\nconst g = "src/*"; const h = "x-api-key"; /* real */ const r = /\\/\\//;\nconst t = `//${"x"}`; // gone\n';
    const read = withoutComments(sample);
    expect(read).toContain('headers.set("authorization", key)');
    expect(read).toContain('const h = "x-api-key"');
    expect(read).toContain("const r = /\\/\\//;");
    expect(read).not.toContain("real");
    expect(read).not.toContain("gone");
    expect(read.split("\n")).toHaveLength(sample.split("\n").length);
  });
});
