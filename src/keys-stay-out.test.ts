// The rule behind hubnx Router's keys (docs/decisions/model-package.md › Keys never reach the package's code), checked on
// the source itself: a provider takes only a `fetch`, and the one place that writes a key into a header is the host's
// (host.ts), told where by data (keys.ts). Sign in with ChatGPT's own sign-in (chatgpt-sign-in.ts, the Node entry) is
// OpenAI's token exchange and renewal, not a provider's key, and is the one file allowed to hold tokens.
import { describe, expect, it } from "vitest";
import { filesReachableFrom, importsIn, packageCode } from "./testing/source-text.ts";

const code = packageCode();

/** The text between the braces of `export type <name> = {`, balanced, for every exported type whose name matches. */
function exportedTypeBodies(text: string, named: RegExp): { name: string; body: string }[] {
  const found: { name: string; body: string }[] = [];
  for (const match of text.matchAll(/export (?:type|interface) (\w+)\s*=?\s*\{/g)) {
    if (!named.test(match[1]!)) continue;
    let depth = 1;
    let end = match.index + match[0].length;
    while (depth > 0 && end < text.length) {
      if (text[end] === "{") depth += 1;
      if (text[end] === "}") depth -= 1;
      end += 1;
    }
    found.push({ name: match[1]!, body: text.slice(match.index + match[0].length, end - 1) });
  }
  return found;
}

/** The names a body declares as its own fields, at its top level. */
function fieldNames(body: string): string[] {
  const names: string[] = [];
  let depth = 0;
  for (const line of body.split("\n")) {
    if (depth === 0) {
      const field = /^\s*(?:readonly\s+)?["']?([\w-]+)["']?\??\s*[:(]/.exec(line);
      if (field) names.push(field[1]!);
    }
    for (const character of line) {
      if (character === "{" || character === "(" || character === "[") depth += 1;
      if (character === "}" || character === ")" || character === "]") depth -= 1;
    }
  }
  return names;
}

const keyLike = /(api_?key|^key$|token|secret|credential|password|bearer|authorization)/i;

describe("no key enters the package's code", () => {
  const settingsTypes = code.flatMap(([file, text]) => exportedTypeBodies(text, /Settings$/).map((type) => ({ file, ...type })));

  it("reads the three provider settings types, so the check below can't pass by finding none", () => {
    expect(settingsTypes.map((type) => type.name).sort()).toEqual(["AnthropicSettings", "OpenAICompatibleSettings", "OpenAIResponsesSettings"]);
    expect(fieldNames(settingsTypes.find((type) => type.name === "OpenAICompatibleSettings")!.body)).toContain("baseUrl");
  });

  it("gives no provider settings type a field named like a key or a token", () => {
    for (const type of settingsTypes) expect(fieldNames(type.body).filter((name) => keyLike.test(name)), `${type.file}: ${type.name}`).toEqual([]);
  });

  // Every file, in any case and spelling, not a fixed list (the key review, 2026-12-18). Text in quotes is a label or an
  // address ("api_key" as a kind of credential, a key page's URL), not a name the code holds a value in. Sign in with
  // ChatGPT is OpenAI's token exchange: its file alone.
  it("names no key, token, credential, secret or password in any file but Sign in with ChatGPT's", () => {
    const named = /\b(?:api_?key|access_?token|refresh_?token|credentials?|secrets?|passwords?)\b/gi;
    // A template's own text goes too, but what it puts in with `${…}` is code and stays.
    const outsideQuotes = (text: string) => text.replace(/(["'])(?:\\.|(?!\1)[^\\\n])*\1/g, '""').replace(/`(?:\\.|[^`\\])*`/g, (template) => (template.match(/\$\{[^}]*\}/g) ?? []).join(" "));
    expect(outsideQuotes("const a = \"https://x.test/apikey\"; let apiKey; const b = `Bearer ${secret}`;").match(named)).toEqual(["apiKey", "secret"]);
    expect(code.length, "every file is read").toBeGreaterThan(30);
    for (const [file, text] of code.filter(([name]) => name !== "chatgpt-sign-in.ts")) expect(outsideQuotes(text).match(named) ?? [], file).toEqual([]);
  });

  it("writes no key header anywhere but in keys.ts, as data, and host.ts, as the one that adds it", () => {
    const names = "authorization|proxy-authorization|x-api-key|x-goog-api-key|api-key";
    const header = new RegExp(`["'\`](?:${names})["'\`]|\\b(?:${names})\\s*:|\\.authorization\\b`, "i");
    for (const [file, text] of code.filter(([name]) => name !== "host.ts" && name !== "keys.ts")) expect(text.match(header) ?? [], file).toEqual([]);
    // keys.ts only names them as the `header` of a placement.
    const named = code.find(([name]) => name === "keys.ts")![1].match(/["'`](?:authorization|x-api-key)["'`]/g) ?? [];
    expect(named.length).toBeGreaterThan(0);
    expect(code.find(([name]) => name === "keys.ts")![1].match(/header:\s*["'`](?:authorization|x-api-key)["'`]/g)).toHaveLength(named.length);
  });

  it("keeps the host entry from naming any header itself: it writes whichever the placement says", () => {
    expect(code.find(([name]) => name === "host.ts")![1]).not.toMatch(/["'`](?:authorization|x-api-key)["'`]/i);
  });

  // Connect OpenRouter's trade answers with a key: it is the host's, re-exported by host.ts and called by the Node entry.
  it("keeps every file that holds a key out of what the main entry reaches", () => {
    const reached = filesReachableFrom("index.ts");
    expect(reached.has("routes.ts"), "the walk follows imports").toBe(true);
    for (const holding of ["host.ts", "openrouter-key-trade.ts", "chatgpt-sign-in.ts", "connect-openrouter.ts"]) expect(reached.has(holding), holding).toBe(false);
    expect(filesReachableFrom("host.ts").has("openrouter-key-trade.ts")).toBe(true);
  });

  it("keeps host.ts out of the main entry, so code that holds a key stays apart from code that doesn't", () => {
    const entry = code.find(([name]) => name === "index.ts")![1];
    expect(entry).not.toMatch(/host\.ts/);
    for (const [file, text] of code.filter(([name]) => name !== "host.ts")) expect(importsIn(text).filter((specifier) => /(^|\/)host\.ts$/.test(specifier)), file).toEqual([]);
  });
});
