import type { TokenPrices } from "./prices.ts";
/**
 * One of OpenRouter's free models, by its id: `:free` names them (its models page). Its calls cost nothing, and its
 * server tools, which OpenRouter charges to credits a free account may not have, are never added to them.
 */
export declare const isFreeModelId: (model: string) => boolean;
export type CatalogModel = {
    readonly id: string;
    readonly name: string;
    readonly prices: TokenPrices;
    readonly tools: boolean;
    /** Whether it takes pictures as input; null when the catalog doesn't say. */
    readonly images: boolean | null;
    /** One of OpenRouter's free models: its id ends in `:free` and it's priced at nothing. Its hosts aren't checked here. */
    readonly free: boolean;
};
/** Null when OpenRouter can't be reached; models without a price or a name are left out. */
/** `base`, here and below: OpenRouter's API address, or a stand-in's in a check. */
export declare function openRouterCatalog(options?: {
    readonly fetch?: typeof fetch;
    readonly base?: string;
}): Promise<readonly CatalogModel[] | null>;
/**
 * Hosts whose terms bar using what they write in production, by OpenRouter's provider name or tag in lower case: a free
 * model served by one is never offered as free. NVIDIA's free models are trial-only: its API Trial Terms of Service,
 * §1.2, allow evaluation, not production use.
 */
export declare const trialOnlyHosts: Readonly<Record<string, string>>;
/** The terms that make a host trial-only, or null. A tag reads `nvidia` or `nvidia/fp8`; a name reads `Nvidia`. */
export declare function trialOnlyTerms(host: {
    readonly provider: string;
    readonly tag: string;
}): string | null;
export type FreeModel = CatalogModel & {
    readonly hosts: readonly {
        readonly provider: string;
        readonly tag: string;
    }[];
};
/**
 * OpenRouter's free models that call tools and may be used as the person likes: each one's hosts read from
 * `/models/<id>/endpoints`, and one served by a trial-only host, or whose hosts can't be read (an alias such as
 * `~z-ai/glm-latest:free` lists none), left out, since OpenRouter may send a call to any of them. In the order a person
 * would start from (`freeModelOrder`). Null when the catalog can't be read.
 */
export declare function openRouterFreeModels(options?: {
    readonly fetch?: typeof fetch;
    readonly base?: string;
    readonly catalog?: readonly CatalogModel[];
}): Promise<readonly FreeModel[] | null>;
/** The free models' allowance on the person's account today: requests made, allowed and left, and the limit a minute. */
export type FreeAllowance = {
    readonly usedToday: number;
    readonly perDay: number;
    readonly leftToday: number;
    readonly perMinute: number;
};
/**
 * Today's free-model allowance on the person's account, from `/api/v1/key`'s `free_model_daily_requests`: 50 a day, or
 * 1,000 once the account has bought $10 of credit, counted per UTC day; 20 a minute either way, which the answer
 * doesn't report (OpenRouter's limits page, 2026-12-18). `send` is the host's fetch, which adds the key. Null when it
 * can't be read.
 */
export declare function openRouterFreeAllowance(send: typeof fetch, options?: {
    readonly base?: string;
}): Promise<FreeAllowance | null>;
