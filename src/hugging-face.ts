import { readModelList } from "./http.ts";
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
export function huggingFaceCatalog(options: {
  readonly baseUrl: string;
  readonly fetch: typeof fetch;
  readonly decode: HuggingFaceDecoder;
}): Promise<readonly HuggingFaceRate[] | null> {
  return readModelList(options.fetch, options.baseUrl, (body) => {
    const rows = options.decode(body);
    return rows === null ? null : providerRates(rows);
  });
}

function providerRates(rows: readonly HuggingFaceRate[]): readonly HuggingFaceRate[] | null {
  const rates = new Map<string, HuggingFaceRate>();
  const fields = ["input", "output", "cacheRead", "cacheWrite"] as const;
  for (const row of rows) {
    const modelId = row.modelId.trim();
    const providerId = row.providerId.trim();
    if (!modelId || !providerId) return null;

    // A conflicting quote makes the price unknowable, whichever row came first.
    const pair = JSON.stringify([modelId, providerId]);
    const previous = rates.get(pair)?.usdPerMillion;
    for (const field of fields) {
      const rate = row.usdPerMillion[field];
      if (!Number.isFinite(rate) || rate < 0 || (previous && previous[field] !== rate)) return null;
    }
    const { input, output, cacheRead, cacheWrite } = row.usdPerMillion;
    rates.set(pair, { modelId, providerId, usdPerMillion: { input, output, cacheRead, cacheWrite } });
  }
  return [...rates.values()];
}
