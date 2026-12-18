import { type ModelProvider } from "./types.ts";
/**
 * An AI LM Studio has. `toolUse`: whether it was trained to call tools, which hubnx Agent needs to do anything; null when
 * an older LM Studio doesn't say. `vision`: whether it reads pictures, null likewise. `loadedContext`: the context it's
 * loaded with now, null when it isn't loaded (or not said).
 */
export type LmStudioModel = {
    readonly model: string;
    readonly name: string;
    readonly toolUse: boolean | null;
    readonly vision: boolean | null;
    readonly loadedContext: number | null;
};
/**
 * Null when LM Studio's server isn't running (or refuses: its API token is on); otherwise the AIs hubnx Agent can run
 * there: language models only (never an embedding model), and none whose largest context is under what hubnx Agent sets.
 */
export declare function lmStudioModels(options?: {
    readonly fetch?: typeof fetch;
}): Promise<readonly LmStudioModel[] | null>;
/**
 * The AIs hubnx Agent offers from LM Studio's: those that can use tools, or whose older LM Studio doesn't say, loaded
 * ones first (no wait for them); and how many it left out because they can't use tools, so the chooser can say why it
 * offers none.
 */
export declare function usableLmStudioModels(models: readonly LmStudioModel[]): {
    readonly usable: readonly LmStudioModel[];
    readonly withoutTools: number;
};
/**
 * The LM Studio route's provider, with the chosen AI loaded at the context hubnx Agent sets (as Ollama's copy is,
 * ollama.ts): LM Studio loads a model on its first call with its own default, often 4,096 tokens, which can't hold
 * hubnx Agent's instructions and tools. Before a model's first call: loaded with enough already, nothing is done; not
 * loaded, it's loaded with hubnx Agent's context; loaded with less, it's left as the person loaded it (it may be in use
 * in LM Studio's own chat) and they're told how to fix it. An LM Studio without the native API is called as it is.
 */
export declare function withLmStudioContext(inner: ModelProvider, options?: {
    readonly fetch?: typeof fetch;
}): ModelProvider;
/** Said when the person loaded the AI with too little room; the fix is theirs, in LM Studio. */
export declare function lmStudioContextTooSmall(name: string, loaded: number, needed: number): string;
