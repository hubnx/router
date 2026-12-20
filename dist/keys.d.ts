import { type ModelRoute } from "./routes.ts";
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
export declare function bearerPlacement(baseUrl: string): KeyPlacement;
/**
 * Where the route's key goes, or null when the route needs none (Ollama, LM Studio).
 * `baseUrl` replaces the route's own address: a stand-in in a test, or the address of an "Other" service, which has no
 * address of its own. An "Other" service always gets a placement, even on this computer: a local proxy (LiteLLM, vLLM)
 * may want a key, and the host sends one only when the person gave one. Sign in with ChatGPT's access token goes where
 * OpenAI's key does.
 */
export declare function keyPlacement(route: PlacedRoute, options?: {
    readonly baseUrl?: string;
}): KeyPlacement | null;
