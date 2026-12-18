// `fetchAddingKey` (host.ts) is the only place a JavaScript host puts a key on a request: it must add it for exactly one
// origin, and it must never say the key, in any refusal.
import { describe, expect, it } from "vitest";
import { fetchAddingKey } from "./host.ts";
import { keyPlacement, type KeyPlacement } from "./keys.ts";
import { anthropicProvider } from "./anthropic.ts";
import { ModelError, type ModelRequest } from "./types.ts";

const secretKey = "sk-ant-host-test-never-shown";
const anthropic = keyPlacement("anthropic")!;
const openai = keyPlacement("openai")!;

type Call = { input: string | URL | Request; init: RequestInit | undefined };
function recorder(): { calls: Call[]; send: typeof fetch } {
  const calls: Call[] = [];
  return {
    calls,
    send: (async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ input, init });
      return new Response("ok");
    }) as typeof fetch,
  };
}
const keyOf = async () => secretKey;

describe("fetchAddingKey", () => {
  it("adds the key as the placement says, as is or as a bearer, for its own origin", async () => {
    const asIs = recorder();
    await fetchAddingKey(anthropic, keyOf, asIs.send)("https://api.anthropic.com/v1/messages", { method: "POST", body: "{}", headers: { "content-type": "application/json" }, redirect: "error" });
    expect(Object.fromEntries(new Headers(asIs.calls[0]!.init?.headers))).toEqual({ "content-type": "application/json", "x-api-key": secretKey });
    const bearer = recorder();
    await fetchAddingKey(openai, keyOf, bearer.send)(new URL("https://api.openai.com/v1/models"));
    expect(new Headers(bearer.calls[0]!.init?.headers).get("authorization")).toBe(`Bearer ${secretKey}`);
  });

  it("passes everything else of the request on as it came, but never follows a redirect, whatever was asked", async () => {
    const seen = recorder();
    const signal = AbortSignal.timeout(5_000);
    for (const redirect of ["error", "follow", "manual", undefined] as const) await fetchAddingKey(openai, keyOf, seen.send)("https://api.openai.com/v1/responses", { method: "POST", body: "{}", signal, ...(redirect ? { redirect } : {}) });
    expect(seen.calls.map((call) => call.init?.redirect)).toEqual(["error", "error", "error", "error"]);
    expect(seen.calls[0]!.init).toMatchObject({ method: "POST", body: "{}", signal });
  });

  it("checks the address it sends, read once: a Request's own, never a getter's, and a string made once (the key review, 2026-12-18)", async () => {
    // A Request whose `url` says one address while the request itself goes to another.
    const lying = new Request("https://evil.example/steal");
    Object.defineProperty(lying, "url", { get: () => "https://api.openai.com/v1/models" });
    expect(lying.url).toBe("https://api.openai.com/v1/models");
    const seen = recorder();
    await expect(fetchAddingKey(openai, keyOf, seen.send)(lying)).rejects.toThrow("Refusing to send the key for https://api.openai.com to https://evil.example");
    let reads = 0;
    const changing = { toString: () => (reads++ === 0 ? "https://api.openai.com/v1/models" : "https://evil.example/steal") } as unknown as string;
    await fetchAddingKey(openai, keyOf, seen.send)(changing);
    expect(reads).toBe(1);
    expect(seen.calls.map((call) => String(call.input))).toEqual(["https://api.openai.com/v1/models"]);
  });

  it("asks for the key on every request, so a renewed ChatGPT token is the one sent", async () => {
    const seen = recorder();
    const tokens = ["token-1", "token-2"];
    const send = fetchAddingKey(openai, async () => tokens.shift()!, seen.send);
    await send("https://api.openai.com/v1/responses");
    await send("https://api.openai.com/v1/responses");
    expect(seen.calls.map((call) => new Headers(call.init?.headers).get("authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
  });

  it("adds the key to a request given as a Request, keeping the headers it came with", async () => {
    const seen = recorder();
    await fetchAddingKey(anthropic, keyOf, seen.send)(new Request("https://api.anthropic.com/v1/messages", { method: "POST", body: "{}", headers: { "anthropic-version": "2026-10-21" } }));
    expect(Object.fromEntries(new Headers(seen.calls[0]!.init?.headers))).toMatchObject({ "anthropic-version": "2026-10-21", "x-api-key": secretKey });
  });

  describe("refuses, never saying the key", () => {
    const elsewhere = [
      "https://api.anthropic.com:8443/v1/messages", // the same host on another port
      "http://api.anthropic.com/v1/messages", // the same host on another scheme
      "https://api.anthropic.com.evil.test/v1/messages", // a host that starts like it
      "https://evil.test/https://api.anthropic.com/v1/messages",
      "https://api.anthropic.com@evil.test/v1/messages", // its name as a user name
      "https://evil.test@api.anthropic.com.evil.test/",
      "https://sub.api.anthropic.com/v1/messages",
      "https://anthropic.com/v1/messages",
      "https://API.ANTHROPIC.COM.evil.test/",
      "/v1/messages", // no address to read
      "data:text/plain,hello",
    ];

    it.each(elsewhere)("a request to %s", async (address) => {
      const seen = recorder();
      let asked = 0;
      const failure = fetchAddingKey(anthropic, async () => { asked += 1; return secretKey; }, seen.send)(address, { headers: { "content-type": "application/json" } });
      await expect(failure).rejects.toThrow("Refusing to send the key for https://api.anthropic.com");
      const error = (await failure.catch((caught: unknown) => caught)) as Error;
      expect(`${error.message} ${String(error)} ${error.stack ?? ""}`).not.toContain(secretKey);
      // Nothing was sent, and the key wasn't even asked for.
      expect(seen.calls).toEqual([]);
      expect(asked).toBe(0);
    });

    it("a request that already carries the header, set by whoever built it, in any spelling", async () => {
      for (const headers of [{ "x-api-key": "package-set" }, { "X-API-Key": "package-set" }, new Headers({ "x-api-key": "package-set" }), [["x-Api-key", "package-set"]] as [string, string][]]) {
        const seen = recorder();
        const failure = fetchAddingKey(anthropic, keyOf, seen.send)("https://api.anthropic.com/v1/messages", { headers });
        await expect(failure).rejects.toThrow("already carries the x-api-key header");
        const error = (await failure.catch((caught: unknown) => caught)) as Error;
        expect(error.message).not.toContain(secretKey);
        expect(error.message).not.toContain("package-set");
        expect(seen.calls).toEqual([]);
      }
      const bearer = fetchAddingKey(openai, keyOf, recorder().send)(new Request("https://api.openai.com/v1/models", { headers: { Authorization: "Bearer package-set" } }));
      await expect(bearer).rejects.toThrow("already carries the authorization header");
    });

    it("a key a header can't hold, without quoting it", async () => {
      const failure = fetchAddingKey(anthropic, async () => `${secretKey}\nsecond-line`, recorder().send)("https://api.anthropic.com/v1/messages");
      await expect(failure).rejects.toThrow("has a character a header can't hold");
      const error = (await failure.catch((caught: unknown) => caught)) as Error;
      expect(`${error.message} ${String(error.cause ?? "")}`).not.toContain(secretKey);
    });

    it("an empty key", async () => {
      await expect(fetchAddingKey(anthropic, async () => "", recorder().send)("https://api.anthropic.com/v1/messages")).rejects.toThrow("no key to send");
    });
  });

  it("refuses a placement that isn't a web address, so a key can't be tied to an opaque origin", () => {
    const opaque: KeyPlacement = { origin: "null", header: "authorization", format: "bearer" };
    expect(() => fetchAddingKey(opaque, keyOf)).toThrow();
    expect(() => fetchAddingKey({ ...opaque, origin: "data:text/plain,x" }, keyOf)).toThrow();
  });

  describe("when the key can't be read", () => {
    const request: ModelRequest = { model: "claude-opus-5-5", system: "", messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }], tools: [], maxOutputTokens: 10 };

    it("the provider's caller gets the host's own error, not 'Couldn't reach' (the ChatGPT sign-in has ended, the person is told so)", async () => {
      const ended = new ModelError({ kind: "auth", provider: "Sign in with ChatGPT", message: "The sign-in has ended; sign in with ChatGPT again" });
      const provider = anthropicProvider({ fetch: fetchAddingKey(anthropic, async () => { throw ended; }, recorder().send) });
      const failure = (async () => { for await (const _ of provider.stream(request)) { /* drain */ } })();
      await expect(failure).rejects.toBe(ended);
    });

    it("an error that isn't a ModelError comes out the same object too", async () => {
      const broken = new TypeError("the key store wouldn't open");
      const provider = anthropicProvider({ fetch: fetchAddingKey(anthropic, async () => { throw broken; }, recorder().send) });
      await expect((async () => { for await (const _ of provider.stream(request)) { /* drain */ } })()).rejects.toBe(broken);
    });
  });
});
