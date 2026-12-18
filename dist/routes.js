// Every route to a model hubnx Agent offers, and the provider for each. A route is a way of paying for a model
// (a service and its key, a ChatGPT plan, or a runner on this computer), so the same model can be reached by
// several routes at different prices. The settings screen, the price table and the live check read this list.
import { anthropicProvider } from "./anthropic.js";
import { openAICompatibleProvider } from "./openai-compatible.js";
import { openAICompatiblePresets } from "./openai-compatible-presets.js";
import { openAIResponsesProvider } from "./openai-responses.js";
import { withLmStudioContext } from "./lm-studio.js";
import { withOllamaContext } from "./ollama.js";
import { isFreeModelId } from "./openrouter.js";
const nativeRoutes = ["anthropic", "openai", "chatgpt"];
export const modelRoutes = [...nativeRoutes, ...Object.keys(openAICompatiblePresets)];
export function isModelRoute(name) {
    return modelRoutes.includes(name);
}
/** The route's name as the person reads it: "Anthropic", "your ChatGPT plan", "Ollama". */
export function routeName(route) {
    if (route === "anthropic")
        return "Anthropic";
    if (route === "openai")
        return "OpenAI";
    if (route === "chatgpt")
        return "your ChatGPT plan";
    return openAICompatiblePresets[route].displayName;
}
export function credentialNeeded(route) {
    if (route === "chatgpt")
        return "chatgpt_sign_in";
    if (route === "anthropic" || route === "openai")
        return "api_key";
    return openAICompatiblePresets[route].needsKey ? "api_key" : "none";
}
/** Who pays for a call on this route, which decides how the spending cap counts it (cost.ts). */
export function routePayer(route) {
    if (route === "chatgpt")
        return "plan";
    if (route === "anthropic" || route === "openai")
        return "per_call";
    return openAICompatiblePresets[route].runsOnThisComputer ? "this_computer" : "per_call";
}
/** A route's free plan with no card (Groq's), or null: a route that charges for every call, or runs here for nothing. */
export function freePlan(route) {
    if (route === "anthropic" || route === "openai" || route === "chatgpt")
        return null;
    const preset = openAICompatiblePresets[route];
    return preset.freePlan ?? null;
}
/**
 * Whether what the AI reads stays on this computer: a local route running a model of its own. Ollama also runs
 * models on its cloud, named "-cloud" (`kimi-k2:1t-cloud`, `glm-4.6:cloud`), and those are sent (step 5's review, E13).
 */
export function staysOnThisComputer(route, model) {
    return routePayer(route) === "this_computer" && !/(^|[-:])cloud$/i.test(model.trim());
}
/**
 * Whether the route's AI can search the web for this model: OpenRouter's search is paid, so never with a free model
 * (`isFreeModelId`); the instructions then say the person gives the links instead.
 */
export function searchesTheWeb(route, model) {
    if (route === "anthropic" || route === "openai" || route === "chatgpt")
        return true;
    const preset = openAICompatiblePresets[route];
    return preset.webSearch === true && !isFreeModelId(model);
}
/**
 * The route's provider, sending every request through `send`: the host's fetch, which adds the key (keys.ts, host.ts).
 * `model`, the one it mostly answers with: a free one on OpenRouter gets a provider without web search (`searchesTheWeb`).
 */
export function providerFor(route, send, options = {}) {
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
