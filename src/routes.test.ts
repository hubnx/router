import { describe, expect, it } from "vitest";
import { credentialNeeded, freePlan, modelRoutes, providerFor, routePayer, searchesTheWeb, staysOnThisComputer } from "./routes.ts";

describe("routes", () => {
  it("says what each route needs and who pays", () => {
    expect([credentialNeeded("chatgpt"), routePayer("chatgpt")]).toEqual(["chatgpt_sign_in", "plan"]);
    expect([credentialNeeded("openai"), routePayer("openai")]).toEqual(["api_key", "per_call"]);
    expect([credentialNeeded("ollama"), routePayer("ollama")]).toEqual(["none", "this_computer"]);
  });

  it("never says what the AI reads stays here when it's one of Ollama's cloud models (step 5's review, E13)", () => {
    expect(staysOnThisComputer("ollama", "qwen3.5:4b")).toBe(true);
    expect(staysOnThisComputer("ollama", "kimi-k2:1t-cloud")).toBe(false);
    expect(staysOnThisComputer("ollama", "glm-4.6:cloud")).toBe(false);
    expect(staysOnThisComputer("openai", "gpt-5")).toBe(false);
  });

  // model-package.md › Routing on the device › Free models marked: only a plan with no card, whose use renews.
  it("names Groq's free plan, and no free plan where every call is charged or nothing is", () => {
    expect(freePlan("groq")).toEqual({ limitsPage: "https://console.groq.com/settings/limits" });
    for (const route of modelRoutes.filter((each) => each !== "groq")) expect(freePlan(route), route).toBeNull();
  });

  it("offers web search where the route has it, never on OpenRouter's free models, whose searches would be charged", () => {
    expect(searchesTheWeb("openrouter", "anthropic/claude-sonnet-5.5")).toBe(true);
    expect(searchesTheWeb("openrouter", "z-ai/glm-5.3:free")).toBe(false);
    expect(searchesTheWeb("anthropic", "claude-sonnet-5-5")).toBe(true);
    expect(searchesTheWeb("groq", "openai/gpt-oss-120b")).toBe(false);
    expect(providerFor("openrouter", fetch, { model: "z-ai/glm-5.3:free" }).webSearch).toBeUndefined();
    expect(providerFor("openrouter", fetch, { model: "anthropic/claude-sonnet-5.5" }).webSearch).toBe("capped");
  });

  it("builds a provider for every route from a fetch alone: the route holds no key", () => {
    for (const route of modelRoutes) expect(providerFor(route, fetch).displayName, route).not.toBe("");
  });
});
