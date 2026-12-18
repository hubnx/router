// Where each company's own API answers: written here once, read by the providers (which call these addresses) and by
// keys.ts (which says where a key may be sent). A leaf module: it imports nothing.

/** Anthropic's Messages API, without a path. */
export const anthropicBase = "https://api.anthropic.com";

/** OpenAI's API up to its version, for both ways of paying it: a key, and Sign in with ChatGPT's access token. */
export const openAIBase = "https://api.openai.com/v1";

/** An address's origin, the way a request's own address is read, so the two compare equal. Only http and https have one. */
export function originOf(address: string): string {
  const url = new URL(address);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error(`${url.protocol} isn't an address a model service answers on`);
  return url.origin;
}

/**
 * A request's address on a listener on this computer, or null when it can't be read. `new URL("//", base)` throws (it
 * reads as an address with no host), and a throw inside a server's handler ends the whole process: any page or program
 * on this computer could send one while a sign-in waits.
 */
export function readableAddress(path: string | undefined): URL | null {
  try {
    return new URL(path ?? "/", "http://127.0.0.1");
  } catch {
    return null;
  }
}
