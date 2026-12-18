/** Anthropic's Messages API, without a path. */
export declare const anthropicBase = "https://api.anthropic.com";
/** OpenAI's API up to its version, for both ways of paying it: a key, and Sign in with ChatGPT's access token. */
export declare const openAIBase = "https://api.openai.com/v1";
/** An address's origin, the way a request's own address is read, so the two compare equal. Only http and https have one. */
export declare function originOf(address: string): string;
/**
 * A request's address on a listener on this computer, or null when it can't be read. `new URL("//", base)` throws (it
 * reads as an address with no host), and a throw inside a server's handler ends the whole process: any page or program
 * on this computer could send one while a sign-in waits.
 */
export declare function readableAddress(path: string | undefined): URL | null;
