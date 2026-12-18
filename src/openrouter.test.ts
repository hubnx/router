// OpenRouter's catalog, its free models and the day's free allowance (openrouter.ts), against stand-ins shaped as its
// answers were on 2026-12-18 (openrouter.ai/docs/api-reference/limits and its models' endpoints): a free model is offered
// only when every host is known and none is trial-only (NVIDIA's API Trial Terms).
import { describe, expect, it } from "vitest";
import { openRouterCatalog, openRouterFreeAllowance, openRouterFreeModels, trialOnlyTerms } from "./openrouter.ts";

const wire = (id: string, options: { price?: string; tools?: boolean } = {}) => ({
  id,
  name: id,
  pricing: { prompt: options.price ?? "0", completion: options.price ?? "0" },
  supported_parameters: options.tools === false ? ["temperature"] : ["tools", "tool_choice"],
  architecture: { input_modalities: ["text"] },
});

const catalog = [
  wire("liquid/lfm-3-1.7b:free"),
  wire("nvidia/nemotron-3.5-super-vl:free"),
  wire("google/gemma-4-31b-it:free"),
  wire("z-ai/glm-5.3:free"),
  wire("~z-ai/glm-latest:free"),
  wire("someone/no-tools:free", { tools: false }),
  wire("someone/unreadable:free"),
  wire("someone/mixed-hosts:free"),
  wire("anthropic/claude-sonnet-5.5", { price: "0.000003" }),
  wire("someone/paid-named-free:free", { price: "0.000001" }),
];

const hosts: Record<string, { provider_name: string; tag: string }[] | "unreadable"> = {
  "liquid/lfm-3-1.7b:free": [{ provider_name: "Liquid", tag: "liquid" }],
  "nvidia/nemotron-3.5-super-vl:free": [{ provider_name: "Nvidia", tag: "nvidia" }],
  "google/gemma-4-31b-it:free": [{ provider_name: "Google AI Studio", tag: "google-ai-studio" }],
  "z-ai/glm-5.3:free": [{ provider_name: "Decart", tag: "decart/fp4" }],
  "~z-ai/glm-latest:free": [],
  "someone/unreadable:free": "unreadable",
  "someone/mixed-hosts:free": [{ provider_name: "Chutes", tag: "chutes" }, { provider_name: "NVIDIA", tag: "nvidia/fp8" }],
};

const openRouter = (async (input: string | URL | Request) => {
  const url = new URL(String(input));
  if (url.pathname === "/api/v1/models") return Response.json({ data: catalog });
  const model = /^\/api\/v1\/models\/(.+)\/endpoints$/.exec(url.pathname)?.[1];
  const found = model === undefined ? undefined : hosts[decodeURIComponent(model)];
  if (found === undefined || found === "unreadable") return new Response("", { status: 404 });
  return Response.json({ data: { id: model, endpoints: found } });
}) as typeof fetch;

describe("OpenRouter's free models", () => {
  it("marks a model free only when its id ends in :free and it's priced at nothing", async () => {
    const read = (await openRouterCatalog({ fetch: openRouter }))!;
    const free = (id: string) => read.find((model) => model.id === id)!.free;
    expect(free("z-ai/glm-5.3:free")).toBe(true);
    expect(free("anthropic/claude-sonnet-5.5")).toBe(false);
    expect(free("someone/paid-named-free:free")).toBe(false);
  });

  it("offers those that call tools and whose every host is known and not trial-only, the larger makers first", async () => {
    const offered = (await openRouterFreeModels({ fetch: openRouter }))!;
    expect(offered.map((model) => model.id)).toEqual(["z-ai/glm-5.3:free", "google/gemma-4-31b-it:free", "liquid/lfm-3-1.7b:free"]);
    expect(offered[0]!.hosts).toEqual([{ provider: "Decart", tag: "decart/fp4" }]);
  });

  it("reads NVIDIA as trial-only by its tag or its name", () => {
    expect(trialOnlyTerms({ provider: "Nvidia", tag: "nvidia" })).toMatch(/NVIDIA's API Trial Terms/);
    expect(trialOnlyTerms({ provider: "Someone", tag: "nvidia/fp8" })).not.toBeNull();
    expect(trialOnlyTerms({ provider: "NVIDIA", tag: "" })).not.toBeNull();
    expect(trialOnlyTerms({ provider: "Decart", tag: "decart/fp4" })).toBeNull();
  });

  it("is null when the catalog can't be read", async () => {
    expect(await openRouterFreeModels({ fetch: (async () => new Response("", { status: 503 })) as typeof fetch })).toBeNull();
  });
});

describe("the day's free allowance", () => {
  it("reads today's free-model requests from /api/v1/key through the host's fetch", async () => {
    const asked: string[] = [];
    const send = (async (input: string | URL | Request, init?: RequestInit) => {
      asked.push(`${String(input)} ${init?.redirect}`);
      return Response.json({ data: { label: "hubnx Agent", is_free_tier: true, free_model_daily_requests: { used: 12, limit: 50, remaining: 38 } } });
    }) as typeof fetch;
    expect(await openRouterFreeAllowance(send)).toEqual({ usedToday: 12, perDay: 50, leftToday: 38, perMinute: 20 });
    expect(asked).toEqual(["https://openrouter.ai/api/v1/key error"]);
  });

  it("is null when it can't be read, or reads as something else", async () => {
    for (const answer of [new Response("", { status: 401 }), Response.json({ data: {} }), Response.json({ data: { free_model_daily_requests: { used: -1, limit: 50, remaining: 51 } } }), new Response("<html>")]) {
      expect(await openRouterFreeAllowance((async () => answer) as typeof fetch)).toBeNull();
    }
    expect(await openRouterFreeAllowance((async () => Promise.reject(new TypeError("offline"))) as typeof fetch)).toBeNull();
  });
});
