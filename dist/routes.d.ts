import { type OpenAICompatiblePresetName } from "./openai-compatible-presets.ts";
import type { ModelProvider } from "./types.ts";
/** A route with a provider of its own; every other route is an OpenAI-compatible preset. */
type NativeRoute = "anthropic" | "openai" | "chatgpt";
export type ModelRoute = NativeRoute | OpenAICompatiblePresetName;
export declare const modelRoutes: readonly ModelRoute[];
export declare function isModelRoute(name: string): name is ModelRoute;
/** The route's name as the person reads it: "Anthropic", "your ChatGPT plan", "Ollama". */
export declare function routeName(route: ModelRoute): string;
/**
 * What a route needs from the person before it can call a model: nothing, a key, or a ChatGPT sign-in. The key itself
 * never comes here: the host asks for it by this name, keeps it, and adds it to requests (keys.ts).
 */
export type CredentialKind = "none" | "api_key" | "chatgpt_sign_in";
export declare function credentialNeeded(route: ModelRoute): CredentialKind;
/** Who pays for a call on this route, which decides how the spending cap counts it (cost.ts). */
export declare function routePayer(route: ModelRoute): "per_call" | "plan" | "this_computer";
/** A route's free plan with no card (Groq's), or null: a route that charges for every call, or runs here for nothing. */
export declare function freePlan(route: ModelRoute): {
    readonly limitsPage: string;
} | null;
/**
 * Whether what the AI reads stays on this computer: a local route running a model of its own. Ollama also runs
 * models on its cloud, named "-cloud" (`kimi-k2:1t-cloud`, `glm-4.6:cloud`), and those are sent (step 5's review, E13).
 */
export declare function staysOnThisComputer(route: ModelRoute, model: string): boolean;
/**
 * Whether the route's AI can search the web for this model: OpenRouter's search is paid, so never with a free model
 * (`isFreeModelId`); the instructions then say the person gives the links instead.
 */
export declare function searchesTheWeb(route: ModelRoute, model: string): boolean;
/**
 * The route's provider, sending every request through `send`: the host's fetch, which adds the key (keys.ts, host.ts).
 * `model`, the one it mostly answers with: a free one on OpenRouter gets a provider without web search (`searchesTheWeb`).
 */
export declare function providerFor(route: ModelRoute, send: typeof fetch, options?: {
    readonly model?: string;
}): ModelProvider;
export {};
