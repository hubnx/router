// Connect OpenRouter in one click (docs/decisions/model-package.md › Connect OpenRouter): OpenRouter's OAuth with PKCE. The
// person agrees on openrouter.ai, the browser comes back to this computer with a code, and the code and its verifier are
// traded for a key on the person's own account, so nobody copies a key. Written from OpenRouter's OAuth page
// (openrouter.ai/docs/guides/overview/auth/oauth, read 2026-12-18).
//
// This file holds what any app may use and holds no secret: the address the browser opens, and the trade described as
// data. The trade's answer is the key itself, so the trade is made only on the host's side (`@hubnx/router/host`, or a
// host's own code in another language reading `openRouterKeyTrade`), and the verifier, the listener and the wait are in
// `@hubnx/router/node`.

/** Where the browser comes back on this computer: a path of ours, so nothing else that knocks on the port is taken for it. */
export const openRouterCallbackPath = "/openrouter";

/** How long the browser has to come back: OpenRouter's code lasts ten minutes. */
export const openRouterConnectMinutes = 10;

/**
 * The trade of the browser's code for a key, as data: a host in another language (hubnx Write's Rust side) reads it from
 * here. The body is JSON with these three fields; `keyField` is the answer's field that holds the key.
 */
export const openRouterKeyTrade = {
  url: "https://openrouter.ai/api/v1/auth/keys",
  method: "POST",
  fields: { code: "code", verifier: "code_verifier", challengeMethod: "code_challenge_method" },
  challengeMethod: "S256",
  keyField: "key",
} as const;

/**
 * The address the person's browser opens. `callbackUrl` is `http://localhost:<port>/openrouter` for an app on this
 * computer (OpenRouter takes a localhost callback on any port); `codeChallenge` the SHA-256 of the verifier, in base64url;
 * `state` comes back unchanged when the person agrees (and not when they refuse); `keyLabel` names the key on the
 * person's OpenRouter account, so they can find and revoke it there.
 */
export function openRouterConnectAddress(options: { readonly callbackUrl: string; readonly codeChallenge: string; readonly state: string; readonly keyLabel: string }): string {
  const query = new URLSearchParams({
    callback_url: options.callbackUrl,
    code_challenge: options.codeChallenge,
    code_challenge_method: openRouterKeyTrade.challengeMethod,
    state: options.state,
    key_label: options.keyLabel,
  });
  return `https://openrouter.ai/auth?${query}`;
}
