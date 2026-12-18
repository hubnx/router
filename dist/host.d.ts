import type { KeyPlacement } from "./keys.ts";
export { tradeOpenRouterCode } from "./openrouter-key-trade.ts";
/**
 * A `fetch` that adds the key to a request for `placement.origin` and to no other. It refuses any other address,
 * naming the address and never the key, and refuses a request that already carries the header: only the host sets it.
 * `getKey` is asked on every request, so a ChatGPT access token renewed in between is the one sent. A redirect is never
 * followed, whatever the request asked: Node drops `authorization` on a redirect to another origin but keeps
 * `x-api-key`, so Anthropic's key would follow one (the key review, 2026-12-18).
 */
export declare function fetchAddingKey(placement: KeyPlacement, getKey: () => Promise<string>, baseFetch?: typeof fetch): typeof fetch;
