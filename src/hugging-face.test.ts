import { describe, expect, it, vi } from "vitest";
import { huggingFaceCatalog, type HuggingFaceDecoder } from "./hugging-face.ts";

const baseUrl = "https://catalog.test/stand-in/v1";

// Entirely synthetic. Only this fixture defines the field names and the unit.
const first = {
  model: "sample/model:free", server: "one", unit: "USD per million tokens",
  rates: { input: 2, output: 6, cacheRead: 1, cacheWrite: 3 },
};
const second = { ...first, server: "two", rates: { input: 1, output: 3, cacheRead: 0.5, cacheWrite: 1 } };
const decode: HuggingFaceDecoder = (body) => {
  if (!Array.isArray(body)) return null;
  for (const row of body) {
    if (row?.unit !== first.unit || !row.rates || typeof row.model !== "string" || typeof row.server !== "string") return null;
  }
  return body.map((row) => ({ modelId: row.model, providerId: row.server, usdPerMillion: row.rates }));
};

const read = (body: unknown) => huggingFaceCatalog({ baseUrl, fetch: async () => Response.json(body), decode });

describe("Hugging Face provider rates", () => {
  it("makes one bounded GET and keeps both providers' per-million rates without a model-wide price or free tier", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    try {
      const send = vi.fn(async () => Response.json([first, second, first]));
      expect(await huggingFaceCatalog({ baseUrl, fetch: send, decode })).toStrictEqual([
        { modelId: first.model, providerId: "one", usdPerMillion: first.rates },
        { modelId: first.model, providerId: "two", usdPerMillion: second.rates },
      ]);
      expect(timeout).toHaveBeenCalledWith(8_000);
      expect(send).toHaveBeenCalledExactlyOnceWith(`${baseUrl}/models`, {
        method: "GET", redirect: "error", signal: timeout.mock.results[0]!.value,
      });
    } finally {
      timeout.mockRestore();
    }
  });

  it("keeps zero quotes provider-specific even for a name ending in :free", async () => {
    const rates = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
    expect(await read([{ ...first, rates }])).toStrictEqual([{ modelId: first.model, providerId: first.server, usdPerMillion: rates }]);
  });

  it("rejects a conflicting pair in either order, including a difference in cache rates alone", async () => {
    const conflicting = { ...first, rates: { ...first.rates, cacheWrite: 4 } };
    expect(await read([first, conflicting])).toBeNull();
    expect(await read([conflicting, first])).toBeNull();
    expect(await read([first, { ...first, model: "another" }])).toHaveLength(2);
  });

  it.each([
    { model: "" }, { server: "  " }, { server: 1 },
    { unit: undefined }, { unit: "USD per token" },
    { rates: undefined }, { rates: { input: 1 } },
    { rates: { ...first.rates, cacheRead: null } },
    { rates: { ...first.rates, input: "" } },
    { rates: { ...first.rates, output: -1 } },
  ])("rejects an incomplete or ambiguous quote %j", async (change) => {
    expect(await read([second, { ...first, ...change }])).toBeNull();
  });

  it("rejects nonfinite prices after decoding", async () => {
    for (const input of [Infinity, NaN]) {
      const invalid: HuggingFaceDecoder = () => [{ modelId: first.model, providerId: first.server, usdPerMillion: { ...first.rates, input } }];
      expect(await huggingFaceCatalog({ baseUrl, fetch: async () => Response.json([first]), decode: invalid })).toBeNull();
    }
  });

  it("distinguishes an empty catalog from an unreadable list, a failed request and invalid JSON", async () => {
    expect(await read([])).toEqual([]);
    expect(await read({})).toBeNull();
    for (const send of [
      async () => { throw new Error("offline"); },
      async () => Response.json([], { status: 503 }),
      async () => new Response("["),
    ]) expect(await huggingFaceCatalog({ baseUrl, fetch: send, decode })).toBeNull();
  });
});
