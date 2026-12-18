import { type Message, type ModelEvent, type ModelProvider, type ModelRequest } from "./types.ts";
export type OpenAIResponsesSettings = {
    readonly displayName: string;
    /** Who pays: an API key's account, or the person's ChatGPT plan. The plan's preview refuses some fields. */
    readonly payer: "api_key" | "chatgpt_plan";
    readonly baseUrl?: string;
    /**
     * The host's fetch, which adds the API key or the sign-in's access token as a bearer (keys.ts; it asks for the token on
     * each request, so a renewed one is used). The global fetch otherwise, as tests use.
     */
    readonly fetch?: typeof fetch;
};
export declare function openAIResponsesProvider(settings: OpenAIResponsesSettings): ModelProvider;
export declare function requestBody(payer: OpenAIResponsesSettings["payer"], request: ModelRequest): Record<string, unknown>;
/** Our messages as Responses input items, oldest first. Built the same way every turn, so earlier items never change. */
export declare function toWireInput(payer: OpenAIResponsesSettings["payer"], messages: readonly Message[]): unknown[];
/** Turns the streamed events into ModelEvents: text as it arrives, tool calls and the turn's record at the end. */
export declare function readResponseStream(provider: string, body: ReadableStream<Uint8Array>, signal?: AbortSignal): AsyncGenerator<ModelEvent>;
