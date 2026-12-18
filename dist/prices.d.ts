import type { ModelRoute } from "./routes.ts";
export type TokenPrices = {
    /** Input neither read from nor written to the cache. */
    readonly input: number;
    /** Includes reasoning (thinking) tokens, which every provider bills as output. */
    readonly output: number;
    readonly cacheRead: number;
    /**
     * Input written to the cache. Equal to `input` where writing costs nothing extra (written tokens are still
     * billed as input, never free). Anthropic's is its 5-minute cache, OpenAI's its 30-minute one.
     */
    readonly cacheWrite: number;
};
export type ModelPrice = TokenPrices & {
    /** Higher rates for the whole call once its input passes this many tokens. */
    readonly longContext?: TokenPrices & {
        readonly aboveInputTokens: number;
    };
    /** First and last day (UTC, inclusive) the price holds, where the page dates it. */
    readonly from?: string;
    readonly until?: string;
    /** The pricing page the figures were read from. */
    readonly source: string;
    /** The date they were read, YYYY-MM-DD. */
    readonly checked: string;
};
type PriceList = Readonly<Record<string, readonly ModelPrice[]>>;
export declare const modelPrices: Partial<Record<ModelRoute, PriceList>>;
/**
 * What one web search costs apart from its tokens, on the routes that bill it so (v1-step2.md ›
 * 2c's research): $10 per 1,000 on both. OpenRouter's reported cost already holds
 * its searches; a ChatGPT plan's are in the plan.
 */
export declare const searchPrices: Partial<Record<ModelRoute, {
    readonly usdPerSearch: number;
    readonly source: string;
    readonly checked: string;
}>>;
/** A model's price on OpenRouter: what its maker charges, plus OpenRouter's fee on credits. */
export declare function onOpenRouter(maker: ModelPrice): ModelPrice;
/** The price that holds for this model on this route on this day, if any. */
export declare function priceOn(route: ModelRoute, model: string, day: string): ModelPrice | undefined;
export {};
