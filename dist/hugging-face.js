import { readModelList } from "./http.js";
/** Use the same versioned base and host fetch as completions. Only a valid empty catalog returns an empty list. */
export function huggingFaceCatalog(options) {
    return readModelList(options.fetch, options.baseUrl, (body) => {
        const rows = options.decode(body);
        return rows === null ? null : providerRates(rows);
    });
}
function providerRates(rows) {
    const rates = new Map();
    const fields = ["input", "output", "cacheRead", "cacheWrite"];
    for (const row of rows) {
        const modelId = row.modelId.trim();
        const providerId = row.providerId.trim();
        if (!modelId || !providerId)
            return null;
        // A conflicting quote makes the price unknowable, whichever row came first.
        const pair = JSON.stringify([modelId, providerId]);
        const previous = rates.get(pair)?.usdPerMillion;
        for (const field of fields) {
            const rate = row.usdPerMillion[field];
            if (!Number.isFinite(rate) || rate < 0 || (previous && previous[field] !== rate))
                return null;
        }
        const { input, output, cacheRead, cacheWrite } = row.usdPerMillion;
        rates.set(pair, { modelId, providerId, usdPerMillion: { input, output, cacheRead, cacheWrite } });
    }
    return [...rates.values()];
}
