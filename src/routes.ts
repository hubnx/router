// Every route to a model hubnx Agent offers, and the provider for each. A route is a way of paying for a model
// (a service and its key, a ChatGPT plan, or a runner on this computer), so the same model can be reached by
// several routes at different prices. The settings screen, the price table and the live check read this list.

import { anthropicProvider } from "./anthropic.ts";
import { openAICompatibleProvider } from "./openai-compatible.ts";
import { openAICompatiblePresets, type OpenAICompatiblePreset, type OpenAICompatiblePresetName } from "./openai-compatible-presets.ts";
import { openAIResponsesProvider } from "./openai-responses.ts";
import { withLmStudioContext } from "./lm-studio.ts";
import { withOllamaContext } from "./ollama.ts";
import { isFreeModelId } from "./openrouter.ts";
import type { ModelProvider } from "./types.ts";

/** A route with a provider of its own; every other route is an OpenAI-compatible preset. */
type NativeRoute = "anthropic" | "openai" | "chatgpt";
export type ModelRoute = NativeRoute | OpenAICompatiblePresetName;

const nativeRoutes: readonly NativeRoute[] = ["anthropic", "openai", "chatgpt"];
export const modelRoutes: readonly ModelRoute[] = [...nativeRoutes, ...(Object.keys(openAICompatiblePresets) as OpenAICompatiblePresetName[])];

export function isModelRoute(name: string): name is ModelRoute {
  return (modelRoutes as readonly string[]).includes(name);
}

/** The route's name as the person reads it: "Anthropic", "your ChatGPT plan", "Ollama". */
export function routeName(route: ModelRoute): string {
  if (route === "anthropic") return "Anthropic";
  if (route === "openai") return "OpenAI";
  if (route === "chatgpt") return "your ChatGPT plan";
  return openAICompatiblePresets[route].displayName;
}

/**
 * What a route needs from the person before it can call a model: nothing, a key, or a ChatGPT sign-in. The key itself
 * never comes here: the host asks for it by this name, keeps it, and adds it to requests (keys.ts).
 */
export type CredentialKind = "none" | "api_key" | "chatgpt_sign_in";

export function credentialNeeded(route: ModelRoute): CredentialKind {
  if (route === "chatgpt") return "chatgpt_sign_in";
  if (route === "anthropic" || route === "openai") return "api_key";
  return openAICompatiblePresets[route].needsKey ? "api_key" : "none";
}

/** Who pays for a call on this route, which decides how the spending cap counts it (cost.ts). */
export function routePayer(route: ModelRoute): "per_call" | "plan" | "this_computer" {
  if (route === "chatgpt") return "plan";
  if (route === "anthropic" || route === "openai") return "per_call";
  return openAICompatiblePresets[route].runsOnThisComputer ? "this_computer" : "per_call";
}

/** A route's free plan with no card (Groq's), or null: a route that charges for every call, or runs here for nothing. */
export function freePlan(route: ModelRoute): { readonly limitsPage: string } | null {
  if (route === "anthropic" || route === "openai" || route === "chatgpt") return null;
  const preset: OpenAICompatiblePreset = openAICompatiblePresets[route];
  return preset.freePlan ?? null;
}

/**
 * Whether what the AI reads stays on this computer: a local route running a model of its own. Ollama also runs
 * models on its cloud, named "-cloud" (`kimi-k2:1t-cloud`, `glm-4.6:cloud`), and those are sent (step 5's review, E13).
 */
export function staysOnThisComputer(route: ModelRoute, model: string): boolean {
  return routePayer(route) === "this_computer" && !/(^|[-:])cloud$/i.test(model.trim());
}

/**
 * Whether the route's AI can search the web for this model: OpenRouter's search is paid, so never with a free model
 * (`isFreeModelId`); the instructions then say the person gives the links instead.
 */
export function searchesTheWeb(route: ModelRoute, model: string): boolean {
  if (route === "anthropic" || route === "openai" || route === "chatgpt") return true;
  const preset: OpenAICompatiblePreset = openAICompatiblePresets[route];
  return preset.webSearch === true && !isFreeModelId(model);
}

/**
 * The route's provider, sending every request through `send`: the host's fetch, which adds the key (keys.ts, host.ts).
 * `model`, the one it mostly answers with: a free one on OpenRouter gets a provider without web search (`searchesTheWeb`).
 */
export function providerFor(route: ModelRoute, send: typeof fetch, options: { readonly model?: string } = {}): ModelProvider {
  switch (route) {
    case "anthropic":
      return anthropicProvider({ fetch: send });
    case "openai":
      return openAIResponsesProvider({ displayName: "OpenAI", payer: "api_key", fetch: send });
    case "chatgpt":
      return openAIResponsesProvider({ displayName: "ChatGPT plan", payer: "chatgpt_plan", fetch: send });
    case "ollama":
      return withOllamaContext(openAICompatibleProvider({ ...openAICompatiblePresets.ollama, fetch: send }), { fetch: send });
    case "lmstudio":
      return withLmStudioContext(openAICompatibleProvider({ ...openAICompatiblePresets.lmstudio, fetch: send }), { fetch: send });
    default:
      return openAICompatibleProvider({ ...openAICompatiblePresets[route], ...(options.model !== undefined && !searchesTheWeb(route, options.model) ? { webSearch: false } : {}), fetch: send });
  }
}
