// The host's side of a key, for a host written in JavaScript (hubnx Agent's main process; a Tauri or browser host's own
// JavaScript). Never imported by the main entry (docs/decisions/model-package.md › Entries): code that holds a key and code
// that doesn't stay apart. It uses only `fetch`, `Headers`, `Request` and `URL`, so it runs wherever the main entry does.
// hubnx Write does the same in Rust from the same `KeyPlacement`.
import { originOf } from "./addresses.js";
import { KeyUnavailable } from "./key-unavailable.js";
// Connect OpenRouter's trade, whose answer is a key, belongs here too: the host's side (openrouter-key-trade.ts).
export { tradeOpenRouterCode } from "./openrouter-key-trade.js";
/**
 * A `fetch` that adds the key to a request for `placement.origin` and to no other. It refuses any other address,
 * naming the address and never the key, and refuses a request that already carries the header: only the host sets it.
 * `getKey` is asked on every request, so a ChatGPT access token renewed in between is the one sent. A redirect is never
 * followed, whatever the request asked: Node drops `authorization` on a redirect to another origin but keeps
 * `x-api-key`, so Anthropic's key would follow one (the key review, 2026-12-18).
 */
export function fetchAddingKey(placement, getKey, baseFetch = fetch) {
    const origin = originOf(placement.origin);
    return async (input, init) => {
        // The address is read once, and what was read is what's sent: a Request is copied (its own address, never a
        // subclass's `url` getter), anything else becomes a string once. An input that answers differently the second time
        // can't pass the check and then go elsewhere (the key review, 2026-12-18).
        let sent;
        try {
            sent = input instanceof Request ? new Request(input) : String(input);
        }
        catch {
            throw new Error(`Refusing to send the key for ${origin} to an address that can't be read`);
        }
        const target = requestOrigin(sent);
        if (target !== origin)
            throw new Error(`Refusing to send the key for ${origin} to ${target ?? "an address that can't be read"}`);
        const headers = new Headers(init?.headers ?? (sent instanceof Request ? sent.headers : undefined));
        if (headers.has(placement.header))
            throw new Error(`Refusing a request to ${origin} that already carries the ${placement.header} header: only the host adds it`);
        let key;
        try {
            key = await getKey();
        }
        catch (cause) {
            throw new KeyUnavailable(cause);
        }
        if (typeof key !== "string" || key === "")
            throw new Error(`There is no key to send to ${origin}`);
        try {
            headers.set(placement.header, placement.format === "bearer" ? `Bearer ${key}` : key);
        }
        catch {
            // The runtime's own message quotes the value, which is the key.
            throw new Error(`The key for ${origin} has a character a header can't hold`);
        }
        return baseFetch(sent, { ...init, headers, redirect: "error" });
    };
}
function requestOrigin(sent) {
    try {
        return new URL(sent instanceof Request ? sent.url : sent).origin;
    }
    catch {
        return null;
    }
}
