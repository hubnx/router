/**
 * The key OpenRouter makes for this connection. Refuses a redirect and stops after 20 seconds; no error quotes the code,
 * the verifier or the key. `url` is a stand-in's address in tests.
 */
export declare function tradeOpenRouterCode(code: string, verifier: string, options?: {
    readonly fetch?: typeof fetch;
    readonly url?: string;
    readonly signal?: AbortSignal;
}): Promise<string>;
