// Where each route's key goes, as data (docs/decisions/model-package.md › Keys never reach the package's code). No key
// or token enters this package's code: a provider takes only a `fetch`, and the host's fetch adds the key described
// here, for this address and no other. `@hubnx/router/host` (host.ts) is the one function that does it in JavaScript;
// hubnx Write's Rust side reads the same three fields.

import { anthropicBase, openAIBase, originOf } from "./addresses.ts";
import { openAICompatiblePresets } from "./openai-compatible-presets.ts";
import { credentialNeeded, type ModelRoute } from "./routes.ts";

/** How the key is written into its header: `as_is` the key itself, `bearer` the word "Bearer", a space, then the key. */
export type KeyFormat = "as_is" | "bearer";

export type KeyPlacement = {
  /** Scheme, host and port (`https://api.anthropic.com`): the only address a request may have to get this key. */
  readonly origin: string;
  /** The request header that carries the key, in lower case. */
  readonly header: string;
  readonly format: KeyFormat;
};

/** A route, or a service the person adds under "Other" and gives an address. */
export type PlacedRoute = ModelRoute | "other";

export function bearerPlacement(baseUrl: string): KeyPlacement {
  return { origin: originOf(baseUrl), header: "authorization", format: "bearer" };
}

/**
 * Where the route's key goes, or null when the route needs none (Ollama, LM Studio).
 * `baseUrl` replaces the route's own address: a stand-in in a test, or the address of an "Other" service, which has no
 * address of its own. An "Other" service always gets a placement, even on this computer: a local proxy (LiteLLM, vLLM)
 * may want a key, and the host sends one only when the person gave one. Sign in with ChatGPT's access token goes where
 * OpenAI's key does.
 */
export function keyPlacement(route: PlacedRoute, options: { readonly baseUrl?: string } = {}): KeyPlacement | null {
  if (route === "other") {
    if (!options.baseUrl) throw new Error("A service added under Other needs its address");
    return bearerPlacement(options.baseUrl);
  }
  if (credentialNeeded(route) === "none") return null;
  if (route === "anthropic") return { origin: originOf(options.baseUrl ?? anthropicBase), header: "x-api-key", format: "as_is" };
  const base = options.baseUrl ?? (route === "openai" || route === "chatgpt" ? openAIBase : openAICompatiblePresets[route].baseUrl);
  return bearerPlacement(base);
}
