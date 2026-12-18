/** Where the browser comes back on this computer: a path of ours, so nothing else that knocks on the port is taken for it. */
export declare const openRouterCallbackPath = "/openrouter";
/** How long the browser has to come back: OpenRouter's code lasts ten minutes. */
export declare const openRouterConnectMinutes = 10;
/**
 * The trade of the browser's code for a key, as data: a host in another language (hubnx Write's Rust side) reads it from
 * here. The body is JSON with these three fields; `keyField` is the answer's field that holds the key.
 */
export declare const openRouterKeyTrade: {
    readonly url: "https://openrouter.ai/api/v1/auth/keys";
    readonly method: "POST";
    readonly fields: {
        readonly code: "code";
        readonly verifier: "code_verifier";
        readonly challengeMethod: "code_challenge_method";
    };
    readonly challengeMethod: "S256";
    readonly keyField: "key";
};
/**
 * The address the person's browser opens. `callbackUrl` is `http://localhost:<port>/openrouter` for an app on this
 * computer (OpenRouter takes a localhost callback on any port); `codeChallenge` the SHA-256 of the verifier, in base64url;
 * `state` comes back unchanged when the person agrees (and not when they refuse); `keyLabel` names the key on the
 * person's OpenRouter account, so they can find and revoke it there.
 */
export declare function openRouterConnectAddress(options: {
    readonly callbackUrl: string;
    readonly codeChallenge: string;
    readonly state: string;
    readonly keyLabel: string;
}): string;
