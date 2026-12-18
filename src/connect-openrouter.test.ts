// Connect OpenRouter end to end on this computer, against a stand-in for OpenRouter's trade (docs/decisions/model-package.md
// › Connect OpenRouter › The listener's rules): the address the browser opens, the return on both loopback addresses, what
// ends the wait and what doesn't, and the trade made with the verifier that matches the challenge.
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { connectOpenRouter, type ConnectPages } from "./connect-openrouter.ts";
import { openRouterCallbackPath, openRouterKeyTrade } from "./openrouter-connect.ts";
import { rawStatus } from "./testing/raw-request.ts";
import { ModelError } from "./types.ts";

const pages: ConnectPages = { title: "Test app", connected: "Connected: go back.", refused: "Not connected.", notConnected: "Nothing connected here." };
const madeKey = "sk-or-v1-made-for-this-test";

type Opened = { readonly callback: URL; readonly state: string; readonly challenge: string; readonly address: URL };
type Traded = { readonly url: string; readonly body: Record<string, string>; readonly redirect: RequestInit["redirect"] };

/** A run of `connectOpenRouter` whose browser is this test: `opened` resolves with what it would have opened. */
function run(options: { readonly timeoutMs?: number; readonly signal?: AbortSignal; readonly trade?: (traded: Traded) => Response } = {}) {
  const trades: Traded[] = [];
  let opened!: (value: Opened) => void;
  const openedAt = new Promise<Opened>((resolve) => (opened = resolve));
  const result = connectOpenRouter({
    keyLabel: "Test app",
    pages,
    openBrowser: async (url) => {
      const address = new URL(url);
      opened({ address, callback: new URL(address.searchParams.get("callback_url")!), state: address.searchParams.get("state")!, challenge: address.searchParams.get("code_challenge")! });
    },
    fetch: (async (input: string | URL | Request, init?: RequestInit) => {
      const traded = { url: String(input), body: JSON.parse(String(init?.body)) as Record<string, string>, redirect: init?.redirect };
      trades.push(traded);
      return options.trade?.(traded) ?? Response.json({ key: madeKey, user_id: "user_test" });
    }) as typeof fetch,
    ...(options.timeoutMs ? { timeoutMs: options.timeoutMs } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });
  result.catch(() => undefined);
  return { result, opened: openedAt, trades };
}

const visit = async (url: URL | string) => {
  const response = await fetch(url, { redirect: "manual" });
  return { status: response.status, text: await response.text() };
};

const backTo = (opened: Opened, query: Record<string, string>, host = "127.0.0.1") => {
  const url = new URL(`http://${host}:${opened.callback.port}${openRouterCallbackPath}`);
  for (const [name, value] of Object.entries(query)) url.searchParams.set(name, value);
  return url;
};

const pending: Promise<unknown>[] = [];
afterEach(async () => {
  await Promise.allSettled(pending.splice(0));
});

describe("connectOpenRouter", () => {
  it("opens OpenRouter's page with a localhost callback, an S256 challenge, a state and the app's name, and never the verifier", async () => {
    const connecting = run();
    pending.push(connecting.result);
    const opened = await connecting.opened;
    expect(opened.address.origin + opened.address.pathname).toBe("https://openrouter.ai/auth");
    expect(opened.callback.hostname).toBe("localhost");
    expect(opened.callback.pathname).toBe(openRouterCallbackPath);
    expect(opened.address.searchParams.get("code_challenge_method")).toBe("S256");
    expect(opened.address.searchParams.get("key_label")).toBe("Test app");
    expect(opened.state.length).toBeGreaterThanOrEqual(20);
    expect([...opened.address.searchParams.keys()].sort()).toEqual(["callback_url", "code_challenge", "code_challenge_method", "key_label", "state"]);
    await visit(backTo(opened, { state: opened.state, code: "code-1" }));
    await expect(connecting.result).resolves.toBe(madeKey);
  });

  it("trades the code with the verifier whose SHA-256 is the challenge, refusing redirects, and returns the key", async () => {
    const connecting = run();
    const opened = await connecting.opened;
    const back = await visit(backTo(opened, { state: opened.state, code: "the-code" }));
    expect(back).toEqual({ status: 200, text: expect.stringContaining(pages.connected) });
    await expect(connecting.result).resolves.toBe(madeKey);
    expect(connecting.trades).toHaveLength(1);
    const [trade] = connecting.trades;
    expect(trade!.url).toBe(openRouterKeyTrade.url);
    expect(trade!.redirect).toBe("error");
    expect(trade!.body.code).toBe("the-code");
    expect(trade!.body.code_challenge_method).toBe("S256");
    expect(createHash("sha256").update(trade!.body.code_verifier!).digest("base64url")).toBe(opened.challenge);
  });

  it("listens on ::1 too, on the same port, since a browser may try localhost there first", async () => {
    const connecting = run();
    const opened = await connecting.opened;
    let viaIpv6: { status: number; text: string } | null = null;
    try {
      viaIpv6 = await visit(backTo(opened, { state: opened.state, code: "code-6" }, "[::1]"));
    } catch {
      // This computer has no IPv6: the listener is on 127.0.0.1 alone, as it should be.
      await visit(backTo(opened, { state: opened.state, code: "code-6" }));
    }
    await expect(connecting.result).resolves.toBe(madeKey);
    if (viaIpv6) expect(viaIpv6.status).toBe(200);
  });

  it("answers anything else with a 404 and goes on waiting: another path, an unreadable address, no state, another attempt's state", async () => {
    const connecting = run();
    const opened = await connecting.opened;
    const port = opened.callback.port;
    expect((await visit(`http://127.0.0.1:${port}/favicon.ico`)).status).toBe(404);
    // Addresses `new URL` can't read, or reads as another host: once a throw that ended the whole process (the key
    // review, 2026-12-18).
    expect(await rawStatus(Number(port), "//")).toBe(404);
    expect(await rawStatus(Number(port), `//x${openRouterCallbackPath}?code=stolen`)).toBe(404);
    expect((await visit(`http://127.0.0.1:${port}/other?state=${opened.state}&code=stolen`)).status).toBe(404);
    // A refusal looks like this: OpenRouter leaves the state off. It says where to go on, and ends nothing.
    expect(await visit(backTo(opened, { code: "no-state" }))).toEqual({ status: 404, text: expect.stringContaining(pages.notConnected) });
    expect((await visit(backTo(opened, { state: "another-attempt", code: "theirs" }))).status).toBe(404);
    expect(connecting.trades).toHaveLength(0);
    await visit(backTo(opened, { state: opened.state, code: "ours" }));
    await expect(connecting.result).resolves.toBe(madeKey);
    expect(connecting.trades.map((trade) => trade.body.code)).toEqual(["ours"]);
  });

  it("takes our state without a code as the person's refusal, and trades nothing", async () => {
    const connecting = run();
    const opened = await connecting.opened;
    expect(await visit(backTo(opened, { state: opened.state }))).toEqual({ status: 200, text: expect.stringContaining(pages.refused) });
    await expect(connecting.result).rejects.toMatchObject({ kind: "cancelled", message: expect.stringContaining("chose not to connect") });
    expect(connecting.trades).toHaveLength(0);
  });

  it("ends on Cancel and when its time is up, and stops listening either way", async () => {
    const controller = new AbortController();
    const cancelled = run({ signal: controller.signal });
    const opened = await cancelled.opened;
    controller.abort();
    await expect(cancelled.result).rejects.toMatchObject({ kind: "cancelled", message: expect.stringContaining("cancelled") });
    await expect(visit(backTo(opened, { state: opened.state, code: "late" }))).rejects.toThrow();

    const timed = run({ timeoutMs: 50 });
    await timed.opened;
    await expect(timed.result).rejects.toMatchObject({ kind: "cancelled", message: expect.stringContaining("in time") });
  });

  it("says why the trade failed without the code, the verifier or a key", async () => {
    const connecting = run({ trade: () => new Response(JSON.stringify({ error: "Invalid code or code_verifier" }), { status: 403 }) });
    const opened = await connecting.opened;
    await visit(backTo(opened, { state: opened.state, code: "secret-code-value" }));
    const failure = await connecting.result.then(() => null, (error: unknown) => error);
    expect(failure).toBeInstanceOf(ModelError);
    expect((failure as ModelError).kind).toBe("auth");
    const said = String((failure as ModelError).message);
    expect(said).not.toContain("secret-code-value");
    expect(said).not.toContain(connecting.trades[0]!.body.code_verifier);
  });
});
