// What the source-reading tests share: the package's own files, and a file's text without its comments, so a word in a
// comment names nothing.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const sourceFolder = path.resolve(import.meta.dirname, "..");

/**
 * A file's text without its comments, read as TypeScript is: a `//` or `/*` inside a string, a template or a regular
 * expression is not a comment, so text after one is still read (the key review, 2026-12-18: `"a//b"` earlier on a line
 * hid the rest of it). Each comment becomes a space, and its line breaks stay, so line numbers don't move.
 */
export function withoutComments(text: string): string {
  let out = "";
  let at = 0;
  // A `/` starts a regular expression where a value is expected: at the start, or after an operator or a keyword.
  const regexMayStart = () => /(?:^|[(,=:[!&|?{};+\-*%<>~^]|\breturn|\btypeof|\bcase|\bdo|\belse|\bin|\bof)\s*$/.test(out.slice(-40));
  while (at < text.length) {
    const here = text[at]!;
    const next = text[at + 1];
    if (here === "/" && next === "/") {
      const end = text.indexOf("\n", at);
      at = end === -1 ? text.length : end;
      out += " ";
    } else if (here === "/" && next === "*") {
      const end = text.indexOf("*/", at + 2);
      const comment = text.slice(at, end === -1 ? text.length : end + 2);
      out += ` ${comment.replace(/[^\n]/g, "")}`;
      at += comment.length;
    } else if (here === '"' || here === "'" || here === "`") {
      // To its closing quote; a plain string ends at a line break too, so a stray quote can't swallow the file.
      let end = at + 1;
      while (end < text.length && text[end] !== here && !(here !== "`" && text[end] === "\n")) end += text[end] === "\\" ? 2 : 1;
      out += text.slice(at, end + 1);
      at = end + 1;
    } else if (here === "/" && regexMayStart()) {
      let end = at + 1;
      let inClass = false;
      while (end < text.length && text[end] !== "\n" && (inClass || text[end] !== "/")) {
        if (text[end] === "\\") end += 1;
        else if (text[end] === "[") inClass = true;
        else if (text[end] === "]") inClass = false;
        end += 1;
      }
      out += text.slice(at, end + 1);
      at = end + 1;
    } else {
      out += here;
      at += 1;
    }
  }
  return out;
}

/**
 * The package's own code, as [path from src/, text without comments]: every folder (a file in a subfolder is read as
 * well, the key review, 2026-12-18), no tests, and nothing from `testing/`.
 */
export function packageCode(): [string, string][] {
  return (readdirSync(sourceFolder, { recursive: true }) as string[])
    .map((name) => name.split(path.sep).join("/"))
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts") && !name.startsWith("testing/"))
    .sort()
    .map((name) => [name, withoutComments(readFileSync(path.join(sourceFolder, name), "utf8"))]);
}

/** What `importsIn` gives for an `import(…)` whose address is worked out as it runs: no test can follow it. */
export const computedImport = "<computed>";

/**
 * Every module a file names: `import … from`, `export … from`, `import "…"` and `import("…")`, with or without spaces
 * around the address (`from"./host.ts"`), in any quotes. An `import(…)` whose address isn't one plain string is
 * `computedImport`.
 */
export function importsIn(text: string): string[] {
  const code = withoutComments(text);
  const found = [...code.matchAll(/\b(?:import|export)\s*(?:type\s+)?(?:[^'"`;()]*?\bfrom\s*)?(["'`])([^"'`$]+)\1/g)].map((match) => match[2]!);
  const dynamic = [...code.matchAll(/\bimport\s*\(\s*([^)]*?)\s*[,)]/g)].map((match) => /^(["'`])([^"'`$]+)\1$/.exec(match[1]!)?.[2] ?? computedImport);
  return [...found, ...dynamic];
}

/** Every package file an entry reaches through relative imports, itself included, by name (`host.ts`). */
export function filesReachableFrom(entry: string): Set<string> {
  const seen = new Set<string>();
  const visit = (file: string) => {
    const name = path.relative(sourceFolder, file);
    if (seen.has(name)) return;
    seen.add(name);
    if (!existsSync(file)) throw new Error(`${name} is imported but isn't there`);
    for (const specifier of importsIn(readFileSync(file, "utf8"))) {
      if (specifier === computedImport) throw new Error(`${name} imports an address worked out as it runs, which no check can follow`);
      if (specifier.startsWith(".")) visit(path.resolve(path.dirname(file), specifier));
    }
  };
  visit(path.join(sourceFolder, entry));
  return seen;
}
