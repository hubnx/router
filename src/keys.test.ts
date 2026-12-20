// Where each route's key goes (keys.ts), and that every provider's real requests match it: the placement is the
// description hubnx Write's Rust side follows, so a route whose requests went elsewhere would send its key nowhere or
// somewhere it shouldn't. The addresses and header values below are the ones the providers sent before keys left the
// package (anthropic.test.ts, openai-responses.test.ts, openai-compatible.test.ts, the presets).
import { describe, expect, it, vi } from "vitest";
import { fetchAddingKey } from "./host.ts";
import { bearerPlacement, keyPlacement, type KeyPlacement } from "./keys.ts";
import { chatGPTPlanModels } from "./chatgpt-models.ts";
import { huggingFaceCatalog } from "./hugging-face.ts";
import { openAICompatibleProvider } from "./openai-compatible.ts";
import { paidCompatiblePreset } from "./openai-compatible-presets.ts";
import { credentialNeeded, modelRoutes, providerFor, type ModelRoute } from "./routes.ts";
import type { ModelProvider, ModelRequest } from "./types.ts";

const secretKey = crypto.randomUUID();

const request: ModelRequest = { model: "test-model", system: "", messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }], tools: [], maxOutputTokens: 100 };

async function eventsFrom(provider: ModelProvider) {
  const events = [];
  for await (const event of provider.stream(request)) events.push(event);
  return events;
}

/** Every request that reaches the network, with the headers as the network would see them. */
type Sent = { readonly url: string; readonly headers: Record<string, string>; readonly redirect: string | undefined };
function recordingFetch(sent: Sent[], response?: Response): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    sent.push({ url: String(input), headers: Object.fromEntries(new Headers(init?.headers)), redirect: init?.redirect });
    return response ?? new Response("{}", { status: 500 });
  }) as typeof fetch;
}

/** What each keyed route sends today: its address, and the header holding the key with the value the key gives. */
const today: Record<string, { placement: KeyPlacement; url: string; header: string; value: string }> = {
  anthropic: { placement: { origin: "https://api.anthropic.com", header: "x-api-key", format: "as_is" }, url: "https://api.anthropic.com/v1/messages", header: "x-api-key", value: secretKey },
  openai: { placement: { origin: "https://api.openai.com", header: "authorization", format: "bearer" }, url: "https://api.openai.com/v1/responses", header: "authorization", value: `Bearer ${secretKey}` },
  chatgpt: { placement: { origin: "https://api.openai.com", header: "authorization", format: "bearer" }, url: "https://api.openai.com/v1/responses", header: "authorization", value: `Bearer ${secretKey}` },
  openrouter: { placement: { origin: "https://openrouter.ai", header: "authorization", format: "bearer" }, url: "https://openrouter.ai/api/v1/chat/completions", header: "authorization", value: `Bearer ${secretKey}` },
  xai: { placement: { origin: "https://api.x.ai", header: "authorization", format: "bearer" }, url: "https://api.x.ai/v1/chat/completions", header: "authorization", value: `Bearer ${secretKey}` },
  deepseek: { placement: { origin: "https://api.deepseek.com", header: "authorization", format: "bearer" }, url: "https://api.deepseek.com/v1/chat/completions", header: "authorization", value: `Bearer ${secretKey}` },
  mistral: { placement: { origin: "https://api.mistral.ai", header: "authorization", format: "bearer" }, url: "https://api.mistral.ai/v1/chat/completions", header: "authorization", value: `Bearer ${secretKey}` },
  groq: { placement: { origin: "https://api.groq.com", header: "authorization", format: "bearer" }, url: "https://api.groq.com/openai/v1/chat/completions", header: "authorization", value: `Bearer ${secretKey}` },
  google: { placement: { origin: "https://generativelanguage.googleapis.com", header: "authorization", format: "bearer" }, url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", header: "authorization", value: `Bearer ${secretKey}` },
  zai: { placement: { origin: "https://api.z.ai", header: "authorization", format: "bearer" }, url: "https://api.z.ai/api/paas/v4/chat/completions", header: "authorization", value: `Bearer ${secretKey}` },
  minimax: { placement: { origin: "https://api.minimax.io", header: "authorization", format: "bearer" }, url: "https://api.minimax.io/v1/chat/completions", header: "authorization", value: `Bearer ${secretKey}` },
  together: { placement: { origin: "https://api.together.ai", header: "authorization", format: "bearer" }, url: "https://api.together.ai/v1/chat/completions", header: "authorization", value: `Bearer ${secretKey}` },
};

describe("keyPlacement", () => {
  it("says, for each keyed route, the address, header and format its key takes", () => {
    for (const [route, expected] of Object.entries(today)) expect(keyPlacement(route as ModelRoute), route).toEqual(expected.placement);
  });

  it("is null for the routes that run on this computer and need no key, and for no other", () => {
    expect([keyPlacement("ollama"), keyPlacement("lmstudio")]).toEqual([null, null]);
    for (const route of modelRoutes) expect(keyPlacement(route) === null, route).toBe(credentialNeeded(route) === "none");
  });

  // A local proxy (LiteLLM, vLLM) may be set up with a key: dropping it there would break a setup that works today.
  it("gives a service added under Other the origin of its own address, on this computer too", () => {
    expect(keyPlacement("other", { baseUrl: "https://llm.example.test:8443/v1" })).toEqual({ origin: "https://llm.example.test:8443", header: "authorization", format: "bearer" });
    for (const local of ["http://127.0.0.1:8080/v1", "http://localhost:8080/v1", "http://[::1]:8080/v1"]) expect(keyPlacement("other", { baseUrl: local })?.origin, local).toBe(new URL(local).origin);
    expect(() => keyPlacement("other")).toThrow("needs its address");
    expect(() => keyPlacement("other", { baseUrl: "ftp://files.example.test/" })).toThrow();
  });

  it("follows an address that replaces the route's own, as a test's stand-in does", () => {
    expect(keyPlacement("openai", { baseUrl: "http://127.0.0.1:4170/v1" })).toEqual({ origin: "http://127.0.0.1:4170", header: "authorization", format: "bearer" });
    expect(keyPlacement("chatgpt", { baseUrl: "http://127.0.0.1:4170/v1" })?.origin).toBe("http://127.0.0.1:4170");
    expect(keyPlacement("anthropic", { baseUrl: "http://127.0.0.1:4170" })).toEqual({ origin: "http://127.0.0.1:4170", header: "x-api-key", format: "as_is" });
  });
});

describe("every provider's requests, through the host's fetch", () => {
  it.each(["moonshot", "alibaba", "cerebras", "fireworks", "huggingface"] as const)("%s keeps its base path and gets a bearer only at its own origin", async (service) => {
    const origin = `https://${service}.test:8443` as const;
    const preset = paidCompatiblePreset(service, `${origin}/stand-in/v1`);
    const placement = bearerPlacement(preset.baseUrl);
    expect(placement).toEqual({ origin, header: "authorization", format: "bearer" });

    const sent: Sent[] = [];
    const getKey = vi.fn(async () => secretKey);
    const chunk = { choices: [{ delta: { content: "ok" }, finish_reason: "stop" }], usage: { prompt_tokens: 2, completion_tokens: 1 } };
    const stream = `data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`;
    const response = new Response(stream, { headers: { "content-type": "text/event-stream" } });
    const send = fetchAddingKey(placement, getKey, recordingFetch(sent, response));
    const elsewhere = openAICompatibleProvider({ ...preset, baseUrl: "https://elsewhere.test/stand-in/v1", fetch: send });
    const failure = eventsFrom(elsewhere);
    await expect(failure).rejects.toMatchObject({ kind: "network", cause: { message: expect.stringContaining("Refusing to send the key") } });
    await expect(failure).rejects.not.toThrow(secretKey);
    expect(getKey).not.toHaveBeenCalled();
    expect(sent).toEqual([]);

    const provider = openAICompatibleProvider({ ...preset, fetch: send });
    const events = await eventsFrom(provider);
    expect(events).toMatchObject([{ type: "text", delta: "ok" }, { type: "done", stopReason: "finished" }]);
    expect(JSON.stringify(events)).not.toContain(secretKey);
    expect(getKey).toHaveBeenCalledOnce();
    expect(sent).toEqual([{
      url: `${origin}/stand-in/v1/chat/completions`,
      headers: { "content-type": "application/json", authorization: `Bearer ${secretKey}` },
      redirect: "error",
    }]);
  });

  it("reads the Hugging Face catalog only at the preset origin and keeps the key out of the result", async () => {
    const preset = paidCompatiblePreset("huggingface", "https://huggingface.test:8443/stand-in/v1");
    const sent: Sent[] = [];
    const getKey = vi.fn(async () => secretKey);
    const send = fetchAddingKey(bearerPlacement(preset.baseUrl), getKey, recordingFetch(sent, Response.json([])));
    const read = (baseUrl: string) => huggingFaceCatalog({ baseUrl, fetch: send, decode: (body) => Array.isArray(body) && !body.length ? [] : null });
    expect(await read("https://huggingface.test/stand-in/v1")).toBeNull();
    expect(getKey).not.toHaveBeenCalled();
    expect(sent).toEqual([]);

    expect(await read(preset.baseUrl)).toStrictEqual([]);
    expect(getKey).toHaveBeenCalledOnce();
    expect(sent).toEqual([{
      url: `${preset.baseUrl}/models`,
      headers: { authorization: `Bearer ${secretKey}` },
      redirect: "error",
    }]);
  });

  it("keeps a rejected key out of catalog and completion failures", async () => {
    const preset = paidCompatiblePreset("huggingface", "https://huggingface.test/v1");
    const sent: Sent[] = [];
    const send = fetchAddingKey(bearerPlacement(preset.baseUrl), async () => `${secretKey}\ninvalid`, recordingFetch(sent));
    expect(await huggingFaceCatalog({ ...preset, fetch: send, decode: () => [] })).toBeNull();
    const failure = eventsFrom(openAICompatibleProvider({ ...preset, fetch: send }));
    await expect(failure).rejects.toMatchObject({
      kind: "network",
      message: expect.not.stringContaining(secretKey),
      cause: { message: expect.not.stringContaining(secretKey) },
    });
    expect(sent).toEqual([]);
  });

  it.each(Object.keys(today))("%s sends today's request to today's address with today's header and value", async (route) => {
    const sent: Sent[] = [];
    const expected = today[route]!;
    const provider = providerFor(route as ModelRoute, fetchAddingKey(keyPlacement(route as ModelRoute)!, async () => secretKey, recordingFetch(sent)));
    await expect(eventsFrom(provider)).rejects.toMatchObject({ kind: "overloaded" });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.url).toBe(expected.url);
    expect(new URL(sent[0]!.url).origin).toBe(expected.placement.origin);
    expect(sent[0]!.headers[expected.header]).toBe(expected.value);
    // A redirect would carry the key to whatever host it names.
    expect(sent[0]!.redirect).toBe("error");
    // Exactly one header carries a key, and it is the placement's.
    expect(Object.keys(sent[0]!.headers).filter((name) => name === "authorization" || name === "x-api-key")).toEqual([expected.header]);
  });

  it.each(["ollama", "lmstudio"] as const)("%s's requests carry no key header at all", async (route) => {
    const sent: Sent[] = [];
    const provider = providerFor(route, recordingFetch(sent));
    await expect(eventsFrom(provider)).rejects.toThrow();
    expect(sent.length).toBeGreaterThan(0);
    for (const each of sent) expect(Object.keys(each.headers).filter((name) => name === "authorization" || name === "x-api-key"), each.url).toEqual([]);
  });

  it("reads a ChatGPT plan's models from OpenAI's own address, with the sign-in's token added by the host", async () => {
    const sent: Sent[] = [];
    const placement = keyPlacement("chatgpt")!;
    await chatGPTPlanModels({ fetch: fetchAddingKey(placement, async () => secretKey, recordingFetch(sent)) });
    expect(sent).toEqual([{ url: "https://api.openai.com/v1/models", headers: { authorization: `Bearer ${secretKey}` }, redirect: "error" }]);
  });
});
