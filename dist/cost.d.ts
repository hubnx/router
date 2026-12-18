import { type ModelPrice, type TokenPrices } from "./prices.ts";
import { type ModelRoute } from "./routes.ts";
import type { Usage } from "./types.ts";
export type CallCost = {
    readonly kind: "priced";
    readonly usd: number;
    /** `price_table_at_most`: the reply didn't say how much it wrote to the cache, so every write was assumed. */
    readonly basis: "reported_by_provider" | "price_table" | "price_table_at_most";
} | {
    readonly kind: "free";
} | {
    readonly kind: "included_in_plan";
} | {
    readonly kind: "unpriced";
};
export declare function callCost(route: ModelRoute, model: string, usage: Usage, at: Date): CallCost;
export declare function costFromPrice(price: ModelPrice, usage: Usage): number;
/**
 * What a reminder costs on this model, for "A reminder: about 2¢" (v1-step2.md › 2d): an estimate the receipts
 * correct, never a promise. Null where the model has no price; `price` is a catalog's own, for a model chosen from
 * OpenRouter's list.
 */
export declare function reminderCostUsd(route: ModelRoute, model: string, at: Date, price?: TokenPrices): number | null;
