import { type ModelEvent, type ModelProvider, type ModelRequest } from "./types.ts";
export type OpenAICompatibleSettings = {
    readonly displayName: string;
    /** Up to and including the version, such as `https://api.openai.com/v1`. */
    readonly baseUrl: string;
    readonly extraHeaders?: Readonly<Record<string, string>>;
    /** Asks OpenRouter to report each call's cost in its usage, which the spending cap then counts exactly. */
    readonly requestCostInUsage?: boolean;
    /** OpenRouter's own web search server tool, capped by the request's `max_tool_calls` (docs/decisions/v1-step2.md › 2c). */
    readonly webSearch?: boolean;
    /**
     * A runner on this computer, whose small models can leave their answer in their thinking (Qwen 3.5 on Ollama): the
     * thinking is then the reply. Never elsewhere, where thinking is the model's own, not the person's (models 8).
     */
    readonly answerFromThinking?: boolean;
    /** The host's fetch, which adds the key where the service needs one (keys.ts); the global fetch otherwise, as tests use. */
    readonly fetch?: typeof fetch;
};
export declare function openAICompatibleProvider(settings: OpenAICompatibleSettings): ModelProvider;
export declare function requestBody(settings: OpenAICompatibleSettings, request: ModelRequest): Record<string, unknown>;
/** Turns the streamed chunks into ModelEvents: text as it arrives, each tool call once it's complete. */
export declare function readCompletionStream(provider: string, body: ReadableStream<Uint8Array>, signal?: AbortSignal, options?: {
    readonly answerFromThinking?: boolean;
}): AsyncGenerator<ModelEvent>;
