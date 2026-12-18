// OpenRouter's catalog (docs/decisions/v1-step2.md › 2d): its public list of models with each one's price, read
// without a key, for its tiers' estimates and "Any model". Each call's real cost comes from OpenRouter's own report
// (cost.ts), never from here. Its free models and the day's free allowance (docs/decisions/model-package.md › Routing on
// the device › Free models marked) are read here too, from OpenRouter's models and limits pages (read 2026-12-18).
import { openAICompatiblePresets } from "./openai-compatible-presets.ts";
import type { TokenPrices } from "./prices.ts";

const openRouterApi = openAICompatiblePresets.openrouter.baseUrl;

/**
 * One of OpenRouter's free models, by its id: `:free` names them (its models page). Its calls cost nothing, and its
 * server tools, which OpenRouter charges to credits a free account may not have, are never added to them.
 */
export const isFreeModelId = (model: string): boolean => model.endsWith(":free");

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

type WireModel = { id?: unknown; name?: unknown; pricing?: { prompt?: unknown; completion?: unknown; input_cache_read?: unknown; input_cache_write?: unknown }; supported_parameters?: unknown; architecture?: { input_modalities?: unknown } };

const perMillion = (value: unknown): number | null => {
  const each = typeof value === "string" ? Number(value) : typeof value === "number" ? value : Number.NaN;
  return Number.isFinite(each) && each >= 0 ? each * 1_000_000 : null;
};

/** Null when OpenRouter can't be reached; models without a price or a name are left out. */
/** `base`, here and below: OpenRouter's API address, or a stand-in's in a check. */
export async function openRouterCatalog(options: { readonly fetch?: typeof fetch; readonly base?: string } = {}): Promise<readonly CatalogModel[] | null> {
  const send = options.fetch ?? fetch;
  try {
    const response = await send(`${options.base ?? openRouterApi}/models`, { redirect: "error", signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return null;
    const body = (await response.json()) as { data?: WireModel[] };
    return (body.data ?? []).flatMap((model) => {
      const input = perMillion(model.pricing?.prompt);
      const output = perMillion(model.pricing?.completion);
      if (typeof model.id !== "string" || typeof model.name !== "string" || input === null || output === null) return [];
      // A cache price the catalog doesn't give is the plain input price: the estimate may run high, never low.
      const prices: TokenPrices = { input, output, cacheRead: perMillion(model.pricing?.input_cache_read) ?? input, cacheWrite: perMillion(model.pricing?.input_cache_write) ?? input };
      return [{ id: model.id, name: model.name, prices, tools: Array.isArray(model.supported_parameters) && model.supported_parameters.includes("tools"), images: Array.isArray(model.architecture?.input_modalities) ? model.architecture.input_modalities.includes("image") : null, free: isFreeModelId(model.id) && input === 0 && output === 0 }];
    });
  } catch {
    return null;
  }
}

/**
 * Hosts whose terms bar using what they write in production, by OpenRouter's provider name or tag in lower case: a free
 * model served by one is never offered as free. NVIDIA's free models are trial-only: its API Trial Terms of Service,
 * §1.2, allow evaluation, not production use.
 */
export const trialOnlyHosts: Readonly<Record<string, string>> = { nvidia: "NVIDIA's API Trial Terms of Service, §1.2" };

/** The terms that make a host trial-only, or null. A tag reads `nvidia` or `nvidia/fp8`; a name reads `Nvidia`. */
export function trialOnlyTerms(host: { readonly provider: string; readonly tag: string }): string | null {
  const named = (value: string) => trialOnlyHosts[value.toLowerCase().split("/")[0] ?? ""] ?? null;
  return named(host.tag) ?? named(host.provider);
}

export type FreeModel = CatalogModel & { readonly hosts: readonly { readonly provider: string; readonly tag: string }[] };

/**
 * OpenRouter's free models that call tools and may be used as the person likes: each one's hosts read from
 * `/models/<id>/endpoints`, and one served by a trial-only host, or whose hosts can't be read (an alias such as
 * `~z-ai/glm-latest:free` lists none), left out, since OpenRouter may send a call to any of them. In the order a person
 * would start from (`freeModelOrder`). Null when the catalog can't be read.
 */
export async function openRouterFreeModels(options: { readonly fetch?: typeof fetch; readonly base?: string; readonly catalog?: readonly CatalogModel[] } = {}): Promise<readonly FreeModel[] | null> {
  const send = options.fetch ?? fetch;
  const base = options.base ?? openRouterApi;
  const catalog = options.catalog ?? (await openRouterCatalog({ fetch: send, base }));
  if (catalog === null) return null;
  const checked = await Promise.all(
    catalog
      .filter((model) => model.free && model.tools)
      .map(async (model): Promise<FreeModel | null> => {
        const hosts = await openRouterHosts(model.id, send, base);
        if (hosts === null || hosts.length === 0 || hosts.some((host) => trialOnlyTerms(host) !== null)) return null;
        return { ...model, hosts };
      }),
  );
  return checked.filter((model) => model !== null).sort((a, b) => freeModelOrder(a) - freeModelOrder(b));
}

// Which free model a person starts from: the large makers' open models first, in this order, then the rest in the
// catalog's order. A judgment from what each maker publishes, not a measurement here: the first live check of each
// (`checkedLive` for presets) is what proves one.
const strongerMakers = ["z-ai/", "qwen/", "deepseek/", "google/gemma", "openai/", "mistralai/"];
function freeModelOrder(model: CatalogModel): number {
  const rank = strongerMakers.findIndex((maker) => model.id.startsWith(maker));
  return rank === -1 ? strongerMakers.length : rank;
}

/** A model's hosts on OpenRouter, or null when they can't be read. */
async function openRouterHosts(model: string, send: typeof fetch, base: string): Promise<FreeModel["hosts"] | null> {
  try {
    const response = await send(`${base}/models/${model}/endpoints`, { redirect: "error", signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return null;
    const body = (await response.json()) as { data?: { endpoints?: { provider_name?: unknown; tag?: unknown }[] } };
    const endpoints = body.data?.endpoints;
    if (!Array.isArray(endpoints)) return null;
    return endpoints.map((endpoint) => ({ provider: typeof endpoint.provider_name === "string" ? endpoint.provider_name : "", tag: typeof endpoint.tag === "string" ? endpoint.tag : "" }));
  } catch {
    return null;
  }
}

/** The free models' allowance on the person's account today: requests made, allowed and left, and the limit a minute. */
export type FreeAllowance = { readonly usedToday: number; readonly perDay: number; readonly leftToday: number; readonly perMinute: number };

/**
 * Today's free-model allowance on the person's account, from `/api/v1/key`'s `free_model_daily_requests`: 50 a day, or
 * 1,000 once the account has bought $10 of credit, counted per UTC day; 20 a minute either way, which the answer
 * doesn't report (OpenRouter's limits page, 2026-12-18). `send` is the host's fetch, which adds the key. Null when it
 * can't be read.
 */
export async function openRouterFreeAllowance(send: typeof fetch, options: { readonly base?: string } = {}): Promise<FreeAllowance | null> {
  try {
    const response = await send(`${options.base ?? openRouterApi}/key`, { redirect: "error", signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return null;
    const body = (await response.json()) as { data?: { free_model_daily_requests?: { used?: unknown; limit?: unknown; remaining?: unknown } } };
    const daily = body.data?.free_model_daily_requests;
    const count = (value: unknown) => (typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null);
    const used = count(daily?.used);
    const limit = count(daily?.limit);
    const remaining = count(daily?.remaining);
    if (used === null || limit === null || remaining === null) return null;
    return { usedToday: used, perDay: limit, leftToday: remaining, perMinute: 20 };
  } catch {
    return null;
  }
}
