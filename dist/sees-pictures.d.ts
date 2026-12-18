import type { ModelRoute } from "./routes.ts";
import { ModelError, type Message } from "./types.ts";
/** `unknown`: the service doesn't say, so the picture is tried (and a refusal is then told as `cannotSeePicturesWords`). */
export type PictureSight = "yes" | "no" | "unknown";
/** Said whenever an AI can't read a picture, whether it was found out before the call or the call was refused. */
export declare const cannotSeePicturesWords = "This AI can't see pictures. Choose one that can in Settings, or describe it.";
/**
 * Per route, from what each service itself says. ChatGPT, OpenAI and Anthropic read pictures on every model they offer
 * to us (OpenAI's GPT-6 and later too); OpenRouter's catalog, Ollama's `/api/show` and LM Studio's model list say it per
 * model; any other service isn't asked about, only tried.
 */
export declare function seesPictures(route: ModelRoute, model: string, options?: {
    readonly fetch?: typeof fetch;
}): Promise<PictureSight>;
/**
 * Whether a failed call was the picture's doing: the service called the request wrong, and the request's newest message
 * (the person's, which opened the call) carried a picture. A service that was only tried can answer this way.
 */
export declare function pictureRefusal(error: ModelError, messages: readonly Message[]): boolean;
