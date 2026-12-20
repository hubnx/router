import type { TokenPrices } from "./prices.ts";
/** A quote for this pair alone. Until a request can pin the provider, the model stays unpriced for routing. */
export type HuggingFaceRate = {
    readonly modelId: string;
    readonly providerId: string;
    readonly usdPerMillion: TokenPrices;
};
/** The decoder must establish the units and convert them, returning null for an unknown format or ambiguous price. */
export type HuggingFaceDecoder = (body: unknown) => readonly HuggingFaceRate[] | null;
/** Use the same versioned base and host fetch as completions. Only a valid empty catalog returns an empty list. */
export declare function huggingFaceCatalog(options: {
    readonly baseUrl: string;
    readonly fetch: typeof fetch;
    readonly decode: HuggingFaceDecoder;
}): Promise<readonly HuggingFaceRate[] | null>;
