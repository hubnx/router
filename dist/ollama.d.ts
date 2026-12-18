import type { Place } from "./local-speed.ts";
import { type ModelProvider } from "./types.ts";
/** Null when Ollama isn't running (or isn't installed); otherwise the models it has. */
export declare function ollamaModels(options?: {
    readonly fetch?: typeof fetch;
}): Promise<readonly string[] | null>;
/**
 * Whether Ollama says a model reads pictures: its own `/api/show` lists what the model can do ("completion", "tools",
 * "vision"). Null when Ollama isn't running, doesn't know the model, or is too old to list capabilities.
 */
export declare function ollamaSeesPictures(model: string, options?: {
    readonly fetch?: typeof fetch;
}): Promise<boolean | null>;
/** Ollama's models with their size on disk; null when it isn't running. */
export declare function ollamaModelSizes(options?: {
    readonly fetch?: typeof fetch;
}): Promise<readonly {
    readonly name: string;
    readonly bytes: number;
}[] | null>;
/** Removes a model from Ollama ("Delete all of hubnx Agent's data", for the ones hubnx Agent downloaded); false if it couldn't. */
export declare function deleteOllamaModel(model: string, options?: {
    readonly fetch?: typeof fetch;
}): Promise<boolean>;
/** Downloads a model, reporting bytes as they come; throws in plain words when it can't. */
export declare function pullOllamaModel(model: string, onProgress: (completed: number, total: number) => void, options?: {
    readonly fetch?: typeof fetch;
    readonly signal?: AbortSignal;
}): Promise<void>;
/** The copy of a model hubnx Agent calls: the same files, with its context set ("surehand-qwen3.5-9b-64k"). */
export declare function contextModelName(model: string, contextTokens: number): string;
/**
 * The local route's provider, calling a copy of the chosen model with its context set: Ollama's OpenAI-compatible
 * address can't set one, and its own default (4K below 24 GB of video memory) cuts an agent's instructions and tools
 * short. The copy is made once per model before its first call (Ollama's create, which shares the model's files), and
 * again on a later call if making it failed, so Ollama started after hubnx Agent is still set right.
 */
export declare function withOllamaContext(inner: ModelProvider, options?: {
    readonly fetch?: typeof fetch;
}): ModelProvider;
/**
 * Where hubnx Agent's copy of a model sits now, by Ollama's list of loaded models (`/api/ps`: `size_vram` against
 * `size`): asked after a call, while it's still loaded. Only hubnx Agent's copy is looked for, never the person's own of
 * the same model, which may sit elsewhere (step 8's review, speed 10). Null when Ollama doesn't say.
 */
export declare function ollamaPlace(model: string, options?: {
    readonly fetch?: typeof fetch;
}): Promise<Place | null>;
