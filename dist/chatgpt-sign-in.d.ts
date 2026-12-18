/** ChatGPT's own page for a plan's usage: when it comes back, and raising it ("Manage usage" in OpenAI's guidelines). */
export declare const chatGptUsagePage = "https://chatgpt.com/settings/usage";
export type ChatGPTCredential = {
    /** The id OpenAI issued at this person's first sign-in (`oaiapp_…`), reused for every refresh and sign-in after. */
    readonly clientId: string;
    /** This computer's stable, opaque id, made once before the first sign-in (`newHostId`). */
    readonly hostId: string;
    /** The verified account, from the ID token. */
    readonly subject: string;
    readonly email: string | null;
    readonly accessToken: string;
    readonly refreshToken: string;
    readonly idToken: string;
    /** When the access token stops working, in milliseconds since 1970. */
    readonly expiresAt: number;
    readonly scopes: readonly string[];
};
export type SignInOptions = {
    readonly hostId: string;
    /** Shown to the person by OpenAI at registration: the app's real name. */
    readonly appName: string;
    /** The saved issued id when this person has signed in before on this computer. */
    readonly clientId?: string;
    /** Opens the system browser (the app) or prints the address (the headless command). */
    readonly openBrowser: (url: string) => Promise<void>;
    /** The first registration uses 1455, OpenAI's example; any free port works later. */
    readonly port?: number;
    readonly timeoutMs?: number;
    /** Ends a sign-in still waiting for the browser: the person chose something else (step 2's review, app 7). */
    readonly signal?: AbortSignal;
    readonly issuer?: string;
    readonly fetch?: typeof fetch;
};
/** A stable, opaque id for this computer, made once and kept with the person's settings. Never their email. */
export declare function newHostId(): string;
export declare function signInWithChatGPT(options: SignInOptions): Promise<ChatGPTCredential>;
/**
 * Keeps the access token fresh for the host's fetch, which asks for it on every request (host.ts). Refreshes run one at a
 * time: each refresh token works once, so two at once would sign the person out.
 */
export declare function chatGPTSession(initial: ChatGPTCredential, options: {
    readonly save: (credential: ChatGPTCredential) => Promise<void>;
    /**
     * For a sign-in other processes on this computer also use (the app and the headless command): a lock
     * across them, and a way to read the latest saved sign-in, so a refresh another process already did is
     * taken up instead of repeated with a used refresh token.
     */
    readonly shared?: {
        readonly lock: <T>(work: () => Promise<T>) => Promise<T>;
        readonly load: () => Promise<ChatGPTCredential | null>;
    };
    readonly issuer?: string;
    readonly fetch?: typeof fetch;
    readonly now?: () => number;
}): {
    current: () => ChatGPTCredential;
    accessToken(): Promise<string>;
};
/** Ends the sign-in at OpenAI. OpenAI answers success even for a token already invalid. */
export declare function signOutOfChatGPT(credential: ChatGPTCredential, options?: {
    readonly issuer?: string;
    readonly fetch?: typeof fetch;
}): Promise<void>;
