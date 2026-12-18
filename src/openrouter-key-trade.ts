// The one request whose answer is a key (docs/decisions/model-package.md › Connect OpenRouter): OpenRouter's code and
// its verifier traded for a key on the person's own account. It belongs to the host's side, with `fetchAddingKey`
// (host.ts re-exports it, and the Node entry's `connectOpenRouter` calls it); the main entry never reaches it
// (keys-stay-out.test.ts). Free of Node, so a browser host can run it as it is.

import { openRouterKeyTrade } from "./openrouter-connect.ts";
import { ModelError } from "./types.ts";

const provider = "Connect OpenRouter";
const tradeTimeoutMs = 20_000;

/**
 * The key OpenRouter makes for this connection. Refuses a redirect and stops after 20 seconds; no error quotes the code,
 * the verifier or the key. `url` is a stand-in's address in tests.
 */
export async function tradeOpenRouterCode(code: string, verifier: string, options: { readonly fetch?: typeof fetch; readonly url?: string; readonly signal?: AbortSignal } = {}): Promise<string> {
  const send = options.fetch ?? fetch;
  const { fields } = openRouterKeyTrade;
  let response: Response;
  try {
    response = await send(options.url ?? openRouterKeyTrade.url, {
      method: openRouterKeyTrade.method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ [fields.code]: code, [fields.verifier]: verifier, [fields.challengeMethod]: openRouterKeyTrade.challengeMethod }),
      // A redirect would carry the code and the verifier, and its answer the key, to whatever host it names.
      redirect: "error",
      signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(tradeTimeoutMs)]) : AbortSignal.timeout(tradeTimeoutMs),
    });
  } catch (cause) {
    if (options.signal?.aborted) throw new ModelError({ kind: "cancelled", provider, message: "Cancelled", cause });
    throw new ModelError({ kind: "network", provider, message: "Couldn't reach OpenRouter to finish connecting", cause });
  }
  // 403: the code expired (after ten minutes) or doesn't match its verifier; either way, connecting again is the way on.
  if (!response.ok) throw new ModelError({ kind: response.status === 403 ? "auth" : response.status >= 500 ? "overloaded" : "bad_request", provider, status: response.status, message: `OpenRouter didn't finish connecting (HTTP ${response.status}). Try connecting again` });
  let answer: unknown;
  try {
    answer = await response.json();
  } catch (cause) {
    throw new ModelError({ kind: "malformed_response", provider, message: "OpenRouter's answer couldn't be read", cause });
  }
  const key = typeof answer === "object" && answer !== null ? (answer as Record<string, unknown>)[openRouterKeyTrade.keyField] : undefined;
  // Checked as a header will need it, without quoting it: a header can't hold a space or a line break.
  if (typeof key !== "string" || key === "" || key.length > 500 || /[\s\u0000-\u001f\u007f]/.test(key)) throw new ModelError({ kind: "malformed_response", provider, message: "OpenRouter's answer held no key" });
  return key;
}
