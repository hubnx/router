/** What the browser's tab says once it's back, in the app's own words and language. */
export type ConnectPages = {
    /** The tab's title: the app's name. */
    readonly title: string;
    readonly connected: string;
    /** The person chose not to allow it on openrouter.ai. */
    readonly refused: string;
    /**
     * Our path without our state: what a refusal looks like when OpenRouter leaves the state off (its page says it does),
     * or another attempt's return. It ends nothing, so it says where to go on: back to the app, to try again or cancel.
     */
    readonly notConnected: string;
};
export type ConnectOpenRouterOptions = {
    /** Opens the person's own browser at the address (the app), or prints it (a command). */
    readonly openBrowser: (url: string) => Promise<void>;
    /** The key's name on the person's OpenRouter account, where they can see and revoke it: the app's name. */
    readonly keyLabel: string;
    readonly pages: ConnectPages;
    /** Ends the wait: the person pressed Cancel or chose something else. A second press is a new call; the host ends the first. */
    readonly signal?: AbortSignal;
    /** Ten minutes unless a test says otherwise: OpenRouter's code lasts that long. */
    readonly timeoutMs?: number;
    readonly fetch?: typeof fetch;
    /** A stand-in's trade address, in tests. */
    readonly tradeUrl?: string;
};
/**
 * Connects the person's OpenRouter account and returns the key OpenRouter made for this app, for the host to keep. The
 * listener is up before the browser opens; only our path with our state ends the wait: with a code it connects, without
 * one it's the person's refusal. Anything else gets a 404 and the wait goes on. No error quotes the code, the verifier
 * or the key.
 */
export declare function connectOpenRouter(options: ConnectOpenRouterOptions): Promise<string>;
