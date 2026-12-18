// The trade whose answer is a key (openrouter-key-trade.ts): what it sends, and that no failure ever says the code, the
// verifier or the key (docs/decisions/model-package.md › Connect OpenRouter).
import { describe, expect, it } from "vitest";
import { openRouterConnectAddress, openRouterKeyTrade } from "./openrouter-connect.ts";
import { tradeOpenRouterCode } from "./openrouter-key-trade.ts";
import { ModelError } from "./types.ts";

const code = "code-never-said";
const verifier = "verifier-never-said";

const answering = (response: () => Response) => {
  const sent: { url: string; init: RequestInit | undefined }[] = [];
  const send = (async (input: string | URL | Request, init?: RequestInit) => {
    sent.push({ url: String(input), init });
    return response();
  }) as typeof fetch;
  return { sent, send };
};

const failureOf = async (attempt: Promise<unknown>) => attempt.then(() => null, (error: unknown) => error as ModelError);

describe("tradeOpenRouterCode", () => {
  it("posts the code, the verifier and S256 as JSON to OpenRouter's trade, refusing redirects, and returns the key", async () => {
    const stand = answering(() => Response.json({ key: "sk-or-v1-abc", user_id: "u" }));
    await expect(tradeOpenRouterCode(code, verifier, { fetch: stand.send })).resolves.toBe("sk-or-v1-abc");
    expect(stand.sent).toHaveLength(1);
    expect(stand.sent[0]!.url).toBe("https://openrouter.ai/api/v1/auth/keys");
    expect(stand.sent[0]!.init).toMatchObject({ method: "POST", redirect: "error", headers: { "content-type": "application/json" } });
    expect(JSON.parse(String(stand.sent[0]!.init?.body))).toEqual({ code, code_verifier: verifier, code_challenge_method: "S256" });
  });

  it("says each failure in words the person can act on, never quoting the code, the verifier or a key", async () => {
    const cases: [string, typeof fetch, ModelError["kind"]][] = [
      ["expired or wrong verifier", answering(() => new Response("Invalid code or code_verifier", { status: 403 })).send, "auth"],
      ["OpenRouter down", answering(() => new Response("", { status: 502 })).send, "overloaded"],
      ["not reached", (async () => Promise.reject(new TypeError(`fetch failed for ${code}`))) as typeof fetch, "network"],
      ["not JSON", answering(() => new Response("<html>")).send, "malformed_response"],
      ["no key", answering(() => Response.json({ user_id: "u" })).send, "malformed_response"],
      ["a key a header can't hold", answering(() => Response.json({ key: "sk-or-v1 with a space" })).send, "malformed_response"],
    ];
    for (const [name, send, kind] of cases) {
      const failure = await failureOf(tradeOpenRouterCode(code, verifier, { fetch: send }));
      expect(failure, name).toBeInstanceOf(ModelError);
      expect(failure!.kind, name).toBe(kind);
      for (const secret of [code, verifier, "sk-or-v1"]) expect(failure!.message, name).not.toContain(secret);
    }
  });

  it("is cancelled with the wait it belongs to", async () => {
    const controller = new AbortController();
    controller.abort();
    const send = (async (_input: string | URL | Request, init?: RequestInit) => {
      init?.signal?.throwIfAborted();
      return Response.json({ key: "never" });
    }) as typeof fetch;
    expect(await failureOf(tradeOpenRouterCode(code, verifier, { fetch: send, signal: controller.signal }))).toMatchObject({ kind: "cancelled" });
  });
});

describe("the address and the trade as data", () => {
  it("builds OpenRouter's page address from what holds no secret", () => {
    const address = new URL(openRouterConnectAddress({ callbackUrl: "http://localhost:4567/openrouter", codeChallenge: "challenge", state: "state-1", keyLabel: "hubnx Agent" }));
    expect(address.origin + address.pathname).toBe("https://openrouter.ai/auth");
    expect(Object.fromEntries(address.searchParams)).toEqual({ callback_url: "http://localhost:4567/openrouter", code_challenge: "challenge", code_challenge_method: "S256", state: "state-1", key_label: "hubnx Agent" });
  });

  it("describes the trade so a host in another language makes the same one", () => {
    expect(openRouterKeyTrade).toEqual({ url: "https://openrouter.ai/api/v1/auth/keys", method: "POST", fields: { code: "code", verifier: "code_verifier", challengeMethod: "code_challenge_method" }, challengeMethod: "S256", keyField: "key" });
  });
});
