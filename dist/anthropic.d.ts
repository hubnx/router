import { type Message, type ModelEvent, type ModelProvider, type ModelRequest } from "./types.ts";
export type AnthropicSettings = {
    /** Anthropic's API unless a test or a compatible endpoint says otherwise. */
    readonly baseUrl?: string;
    /**
     * The host's fetch, which adds the key (keys.ts says where it goes): this provider holds none and sets no header for it.
     * The global fetch otherwise, as tests use.
     */
    readonly fetch?: typeof fetch;
};
export declare function anthropicProvider(settings: AnthropicSettings): ModelProvider;
export declare function requestBody(request: ModelRequest): Record<string, unknown>;
type WireMessage = {
    role: "user" | "assistant";
    content: unknown[];
};
/**
 * Our messages in the Messages API's shape. Results of one turn's tool calls go back in one user message:
 * split across several, Claude learns to stop making calls in parallel. Built the same way from the same
 * history every time, so earlier turns never change, which keeps reasoning blocks valid and the cache warm.
 */
export declare function toWireMessages(messages: readonly Message[]): WireMessage[];
/** Turns the streamed events into ModelEvents: text as it arrives, tool calls and the turn's record at the end. */
export declare function readMessageStream(provider: string, body: ReadableStream<Uint8Array>, signal?: AbortSignal): AsyncGenerator<ModelEvent>;
export {};
