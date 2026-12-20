import { type ServerSentEvent } from "./server-sent-events.ts";
import { type ModelErrorKind } from "./types.ts";
/** The host may add a key, so a model list must stay at the same address as completions. */
export declare function readModelList<T>(send: typeof fetch, baseUrl: string, decode: (body: unknown) => T | null): Promise<T | null>;
export type StreamingPost = {
    /** The provider's display name, put on every error. */
    readonly provider: string;
    readonly url: string;
    readonly headers: Readonly<Record<string, string>>;
    readonly body: Record<string, unknown>;
    readonly signal: AbortSignal | undefined;
    readonly fetch: typeof fetch;
    /** Reads a failed reply's body for a more exact kind than its status gives (OpenAI sends "out of credit" as a 429). */
    readonly errorKindFromBody?: (body: string) => ModelErrorKind | undefined;
};
/** Posts the request and returns the reply's body stream, or throws a ModelError the person can act on. */
export declare function postForStream(post: StreamingPost): Promise<ReadableStream<Uint8Array>>;
/** The provider's own word on when to try again: `retry-after-ms`, or `retry-after` in seconds or as a date. */
export declare function retryAfterMs(headers: Headers): number | null;
export declare function errorKindForStatus(status: number): ModelErrorKind;
/**
 * The reply's events, each with its data parsed as JSON. A stream that breaks off is a network error (or
 * canceled, if we stopped it); an event that isn't JSON is a malformed reply. Errors the caller throws
 * while handling an event pass through untouched.
 */
export declare function readJsonEvents(provider: string, body: ReadableStream<Uint8Array>, signal: AbortSignal | undefined, options?: {
    readonly endMarker?: string;
}): AsyncGenerator<{
    readonly event: ServerSentEvent["event"];
    readonly data: unknown;
}>;
