// Connect OpenRouter's side on this computer (docs/decisions/model-package.md › Connect OpenRouter): the verifier, which
// never leaves this process, a listener on both loopback addresses for the browser's return, and the wait. Node only:
// it needs a port. The address it opens and the trade it makes are the main entry's and the host's (openrouter-connect.ts,
// openrouter-key-trade.ts). Sign in with ChatGPT keeps its own listener (chatgpt-sign-in.ts): OpenAI requires 127.0.0.1
// alone and registers a fixed port.

import { createHash, randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { readableAddress } from "./addresses.ts";
import { openRouterCallbackPath, openRouterConnectAddress, openRouterConnectMinutes } from "./openrouter-connect.ts";
import { tradeOpenRouterCode } from "./openrouter-key-trade.ts";
import { ModelError } from "./types.ts";

const provider = "Connect OpenRouter";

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
export async function connectOpenRouter(options: ConnectOpenRouterOptions): Promise<string> {
  const verifier = randomBytes(32).toString("base64url");
  const state = randomBytes(16).toString("base64url");
  const waiting = await waitForReturn(state, options.pages, options.timeoutMs ?? openRouterConnectMinutes * 60_000, options.signal);
  try {
    const address = openRouterConnectAddress({
      callbackUrl: `http://localhost:${waiting.port}${openRouterCallbackPath}`,
      codeChallenge: createHash("sha256").update(verifier).digest("base64url"),
      state,
      keyLabel: options.keyLabel,
    });
    // Canceled before the browser opened (a choice queued behind another, or Cancel during the listen): nothing opens,
    // and the wait's own cancellation is the answer (the key review, 2026-12-18).
    if (options.signal?.aborted) return await waiting.code;
    // Raced, not awaited first: an `openBrowser` that waits on the browser process must not keep the wait open past its
    // time. A failure to open still ends it.
    const opened = options.openBrowser(address);
    opened.catch(() => undefined);
    const code = await Promise.race([waiting.code, opened.then(() => waiting.code)]);
    return await tradeOpenRouterCode(code, verifier, { ...(options.fetch ? { fetch: options.fetch } : {}), ...(options.tradeUrl ? { url: options.tradeUrl } : {}), ...(options.signal ? { signal: options.signal } : {}) });
  } finally {
    waiting.close();
  }
}

/** The browser's return on this computer: the port, the code once it comes, and a way to stop listening. */
async function waitForReturn(state: string, pages: ConnectPages, timeoutMs: number, signal: AbortSignal | undefined): Promise<{ port: number; code: Promise<string>; close: () => void }> {
  let settle!: { resolve: (code: string) => void; reject: (error: Error) => void };
  const code = new Promise<string>((resolve, reject) => (settle = { resolve, reject }));
  // Marked handled here; the caller still receives the rejection. A timeout while the browser is still opening would
  // otherwise crash the process as an unhandled rejection.
  code.catch(() => undefined);
  const answer = (request: IncomingMessage, response: ServerResponse) => {
    const url = readableAddress(request.url);
    if (!url || url.pathname !== openRouterCallbackPath) {
      page(response, 404, pages.title, "");
      return;
    }
    if (url.searchParams.get("state") !== state) {
      // A refusal (OpenRouter doesn't send the state back with one), another attempt's return, or a stray request: never
      // the end of the wait, so nothing but the person's own return can end it. Cancel is in the app.
      page(response, 404, pages.title, pages.notConnected);
      return;
    }
    const given = url.searchParams.get("code");
    page(response, 200, pages.title, given ? pages.connected : pages.refused);
    if (given) settle.resolve(given);
    else settle.reject(new ModelError({ kind: "cancelled", provider, message: "You chose not to connect on OpenRouter" }));
  };
  const listening = await listenOnBothLoopbacks(answer);
  const timer = setTimeout(() => settle.reject(new ModelError({ kind: "cancelled", provider, message: "Connecting wasn't finished in time" })), timeoutMs);
  const cancel = () => settle.reject(new ModelError({ kind: "cancelled", provider, message: "Connecting was cancelled" }));
  if (signal?.aborted) cancel();
  signal?.addEventListener("abort", cancel, { once: true });
  return {
    port: listening.port,
    code,
    close: () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
      listening.close();
    },
  };
}

/**
 * One port on 127.0.0.1 and on ::1: a browser may try `localhost` as ::1 first, and a port another program holds there
 * would get the browser's return (the code is useless without the verifier, but connecting would fail), so another port is
 * tried then. A computer without IPv6 listens on 127.0.0.1 alone.
 */
async function listenOnBothLoopbacks(answer: (request: IncomingMessage, response: ServerResponse) => void): Promise<{ port: number; close: () => void }> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const first = await listen(createServer(answer), 0, "127.0.0.1");
    const port = (first.address() as AddressInfo).port;
    try {
      const second = await listen(createServer(answer), port, "::1");
      return { port, close: () => stop(first, second) };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EADDRINUSE") {
        stop(first);
        continue;
      }
      return { port, close: () => stop(first) };
    }
  }
  throw new ModelError({ kind: "network", provider, message: "Couldn't find a free port on this computer for the browser to come back to" });
}

function listen(server: Server, port: number, host: string): Promise<Server> {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, () => {
      server.off("error", reject);
      resolve(server);
    });
  });
}

function stop(...servers: Server[]): void {
  for (const server of servers) {
    server.close();
    server.closeAllConnections();
  }
}

function page(response: ServerResponse, status: number, title: string, words: string): void {
  response.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", connection: "close" });
  response.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title><body style="font:16px system-ui;margin:20vh auto;max-width:28rem;padding:0 1rem;text-align:center"><p>${escapeHtml(words)}</p>`);
}

function escapeHtml(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
